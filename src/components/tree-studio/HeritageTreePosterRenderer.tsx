import React, { forwardRef, useId, useMemo } from 'react';
import {
  AxialScrollLayout,
  CanopyPosterLayout,
  HERITAGE_POSTER_TEMPLATES,
  ModernGridLayout,
  PosterDocumentMetadata,
  PosterTemplateId,
  PosterTreeNode,
  TaperedBranchEdge,
  computeHeritagePosterLayout,
  formatNodeYears,
  wrapArabicTextLines,
} from './treePosterLayoutEngine';
import {
  DecorativeBotanicalLeaf,
  HeritageEditorialBox,
  HeritagePosterSvgDefs,
  JuthoriVerificationStrip,
  OfficialCircularSeal,
  PointedLeafNode,
  RoyalDiwaniCrownArch,
  ShamsaMedallion,
  TeardropCartouche,
} from './heritageSvgOrnaments';

export { HERITAGE_POSTER_TEMPLATES };
export type { PosterDocumentMetadata, PosterTemplateId, PosterTreeNode };

export interface HeritageTreePosterRendererProps {
  template: PosterTemplateId;
  root: PosterTreeNode;
  rootAncestorsChain?: string[];
  metadata: PosterDocumentMetadata;
  /** Optional explicit ref prop in addition to standard React forwardRef */
  svgRef?: React.Ref<SVGSVGElement>;
  className?: string;
  showGenerationYears?: boolean;
  showTitles?: boolean;
  showDeceasedMarkers?: boolean;
  /** Preview-only multi-sheet tiling overlay (auto-stripped during file export) */
  tilingOverlay?: { cols: number; rows: number } | null;
}

const DEFAULT_QURAN_VERSE =
  '﴿يَا أَيُّهَا النَّاسُ إِنَّا خَلَقْنَاكُم مِّن ذَكَرٍ وَأُنثَىٰ وَجَعَلْنَاكُمْ شُعُوبًا وَقَبَائِلَ لِتَعَارَفُوا ۚ إِنَّ أَكْرَمَكُمْ عِندَ اللَّهِ أَتْقَاكُمْ﴾';

const DEFAULT_HADITH =
  'قال ﷺ: «تعلّموا من أنسابكم ما تصلون به أرحامكم، فإن صلة الرحم محبة في الأهل، مثراة في المال، منسأة في الأثر»';

const DEFAULT_BISMILLAH = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ';

const MODERN_GENERATION_PALETTE = [
  { band: '#2E5239', border: '#2E5239', badgeBg: '#E7F2EB', badgeText: '#21402B' },
  { band: '#9A6B2F', border: '#B48441', badgeBg: '#F9F0DF', badgeText: '#754D19' },
  { band: '#D97757', border: '#C76848', badgeBg: '#FDEEE8', badgeText: '#993E21' },
  { band: '#1E4D6B', border: '#2A6387', badgeBg: '#E7F1F7', badgeText: '#163B52' },
  { band: '#6B4C7A', border: '#7F5C91', badgeBg: '#F3ECF6', badgeText: '#4F345C' },
  { band: '#4D6B4A', border: '#5D7D59', badgeBg: '#ECF3EB', badgeText: '#324B30' },
];

function mergeRefs<T>(
  refA?: React.Ref<T>,
  refB?: React.Ref<T>
): React.RefCallback<T> {
  return (instance: T | null) => {
    for (const ref of [refA, refB]) {
      if (!ref) continue;
      if (typeof ref === 'function') {
        ref(instance);
      } else {
        (ref as React.MutableRefObject<T | null>).current = instance;
      }
    }
  };
}

function resolveMetadata(
  meta: PosterDocumentMetadata,
  root: PosterTreeNode,
  ancestors: string[]
) {
  const cleanAncestors = ancestors.map((a) => a.trim()).filter(Boolean);
  const fullLineageBar =
    cleanAncestors.length > 0
      ? [root.name, ...cleanAncestors].join(' بن ')
      : `ذرية ${root.name}`;

  return {
    posterTitle: meta.posterTitle?.trim() || `مشجرة أسرة ${root.name}`,
    subtitle: meta.subtitle?.trim() || `تفرعات وذرية ${root.name}`,
    tribeOrHouseName:
      meta.tribeOrHouseName?.trim() ||
      cleanAncestors[cleanAncestors.length - 1] ||
      root.name,
    bismillah: meta.bismillah?.trim() || DEFAULT_BISMILLAH,
    quranVerse: meta.quranVerse?.trim() || DEFAULT_QURAN_VERSE,
    hadithText: meta.hadithText?.trim() || DEFAULT_HADITH,
    homelands: meta.homelands?.trim() || 'الجزيرة العربية والوطن العربي',
    historicalIntro:
      meta.historicalIntro?.trim() ||
      `تُوثّق هذه المشجرة المباركة تفرعات ${root.name} وأعقابهم الكرام، صلةً للرحم وحفظاً للأنساب وتخليداً لذكر الأجداد للأجيال القادمة.`,
    sourcesAndNotes:
      meta.sourcesAndNotes?.trim() ||
      'اعتمدت هذه النسخة على الوثائق الأسرية المحققة، ومراجعة كبار الأسرة، وقاعدة بيانات منصة جذوري للأنساب.',
    preparedBy: meta.preparedBy?.trim() || 'لجنة الجمع والتوثيق الأسري',
    reviewedBy: meta.reviewedBy?.trim() || '',
    approverRole: meta.approverRole?.trim() || 'عميد الأسرة',
    approvedBy: meta.approvedBy?.trim() || 'عميد الأسرة ولجنة الأنساب',
    approvedFullLabel:
      meta.approverRole?.trim() &&
      meta.approvedBy?.trim() &&
      !meta.approvedBy.trim().includes(meta.approverRole.trim())
        ? `${meta.approverRole.trim()}: ${meta.approvedBy.trim()}`
        : meta.approvedBy?.trim() || 'عميد الأسرة ولجنة الأنساب',
    editionNumber: meta.editionNumber?.trim() || 'الإصدار التوثيقي الأول',
    hijriDate: meta.hijriDate?.trim() || '١٤٤٧ هـ',
    gregorianDate: meta.gregorianDate?.trim() || '٢٠٢٦ م',
    verificationCode: meta.verificationCode?.trim() || 'JUTHORI-CERT-2026',
    sealTitle: meta.sealTitle?.trim() || `لجنة أنساب ${root.name}`,
    customSealDataUrl: meta.customSealDataUrl || null,
    fullLineageBar,
    cleanAncestors,
    showFooterWatermark: meta.showFooterWatermark !== false,
  };
}

/**
 * Shared Organic Wooden Trunk + Root Flares + Bark Grain renderer for Canopy templates
 */
const OrganicWoodenTrunk: React.FC<{
  layout: CanopyPosterLayout;
  idPrefix: string;
  useGoldenTint?: boolean;
}> = ({ layout, idPrefix, useGoldenTint = false }) => {
  const fill = `url(#${idPrefix}_woodTrunk)`;
  return (
    <g>
      {layout.trunkRootFlaresD.map((d, i) => (
        <path
          key={i}
          d={d}
          fill={fill}
          stroke={useGoldenTint ? '#C59536' : '#2C1608'}
          strokeWidth={useGoldenTint ? 2 : 1.5}
        />
      ))}
      <path
        d={layout.trunkOutlinePathD}
        fill={fill}
        stroke={useGoldenTint ? '#D4A543' : '#2A1407'}
        strokeWidth={useGoldenTint ? 2.6 : 2}
        filter={`url(#${idPrefix}_softShadow)`}
      />
      {layout.barkGrainPathsD.map((d, i) => (
        <path
          key={i}
          d={d}
          fill="none"
          stroke={useGoldenTint ? '#E9C878' : '#8A5A32'}
          strokeOpacity={useGoldenTint ? 0.34 : 0.38}
          strokeWidth={2.2}
          strokeLinecap="round"
        />
      ))}
    </g>
  );
};

/**
 * Shared Tapered Organic Branches renderer (supports dark bark or tribal golden boughs)
 */
const OrganicBranchesLayer: React.FC<{
  edges: TaperedBranchEdge[];
  idPrefix: string;
  tribalGoldMajorBoughs?: boolean;
}> = ({ edges, idPrefix, tribalGoldMajorBoughs = false }) => {
  return (
    <g>
      {edges.map((edge) => {
        const isGoldenBough = tribalGoldMajorBoughs && edge.isMajorBranch;
        return (
          <g key={edge.id}>
            <path
              d={edge.taperedPathD}
              fill={
                isGoldenBough
                  ? `url(#${idPrefix}_tribalGoldBranch)`
                  : `url(#${idPrefix}_woodBranch)`
              }
              stroke={isGoldenBough ? '#6F480D' : '#2C1609'}
              strokeWidth={isGoldenBough ? 1.5 : 0.8}
              strokeLinejoin="round"
            />
            <path
              d={edge.highlightPathD}
              fill="none"
              stroke={isGoldenBough ? '#FFF1B8' : '#A97748'}
              strokeOpacity={isGoldenBough ? 0.5 : 0.25}
              strokeWidth={Math.max(1, edge.endThickness * 0.22)}
              strokeLinecap="round"
            />
          </g>
        );
      })}
    </g>
  );
};

/**
 * Corner Arabesque Flourish helper for Framed Posters
 */
const FrameCornerFlourish: React.FC<{
  x: number;
  y: number;
  rotateDeg: number;
  size: number;
  color: string;
}> = ({ x, y, rotateDeg, size, color }) => (
  <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${rotateDeg})`}>
    <path
      d={`M 0 0 L ${size} 0 C ${size * 0.65} ${size * 0.14}, ${size * 0.14} ${size * 0.65}, 0 ${size} Z`}
      fill={color}
      fillOpacity="0.22"
      stroke={color}
      strokeWidth="2"
    />
    <path
      d={`M ${size * 0.16} ${size * 0.16} Q ${size * 0.45} ${size * 0.18}, ${size * 0.52} ${size * 0.42} Q ${size * 0.28} ${size * 0.44}, ${size * 0.16} ${size * 0.16} Z`}
      fill={color}
    />
    <circle cx={size * 0.16} cy={size * 0.16} r={size * 0.08} fill="#FFF5D4" stroke={color} strokeWidth="1.2" />
  </g>
);

export const HeritageTreePosterRenderer = forwardRef<
  SVGSVGElement,
  HeritageTreePosterRendererProps
>(function HeritageTreePosterRenderer(
  {
    template,
    root,
    rootAncestorsChain = [],
    metadata,
    svgRef,
    className,
    showGenerationYears = true,
    showTitles = true,
    showDeceasedMarkers = true,
    tilingOverlay = null,
  },
  forwardedRef
) {
  const rawReactId = useId();
  const idPrefix = useMemo(
    () => `jp_${rawReactId.replace(/[^a-zA-Z0-9_]/g, '')}`,
    [rawReactId]
  );

  const resolvedMeta = useMemo(
    () => resolveMetadata(metadata, root, rootAncestorsChain),
    [metadata, root, rootAncestorsChain]
  );

  const layout = useMemo(
    () => computeHeritagePosterLayout(template, root, resolvedMeta.cleanAncestors),
    [template, root, resolvedMeta.cleanAncestors]
  );

  const combinedRef = useMemo(
    () => mergeRefs(forwardedRef, svgRef),
    [forwardedRef, svgRef]
  );

  const scale = layout.width / 1800;

  // ============================================================================
  // TEMPLATE 1: diwani_gold — «الديواني المذهّب الملكي»
  // ============================================================================
  const renderDiwaniGold = (cLayout: CanopyPosterLayout) => {
    const { width, height, margin, canopyCenterX } = cLayout;
    const cx = canopyCenterX;
    const majorBranches = cLayout.nodes.filter((n) => n.isMajorBranch);
    const twinLeft = majorBranches[1] || null;
    const twinRight = majorBranches[0] || null;

    const sideBoxW = Math.round(width * 0.34);
    const sideBoxH = Math.round(212 * scale);
    const subCardH = Math.round(88 * scale);
    const boxY = cLayout.footerTopY - 26 * scale;
    const rightBoxX = width - margin - 24 * scale - sideBoxW;
    const leftBoxX = margin + 24 * scale;

    return (
      <>
        {/* Ivory background + subtle geometric pattern */}
        <rect width={width} height={height} fill={`url(#${idPrefix}_ivoryCanvas)`} />
        <rect width={width} height={height} fill={`url(#${idPrefix}_islamicStarPattern)`} />

        {/* Subtle royal gold double frame */}
        <rect
          x={margin * 0.55}
          y={margin * 0.55}
          width={width - margin * 1.1}
          height={height - margin * 1.1}
          rx={18 * scale}
          fill="none"
          stroke={`url(#${idPrefix}_goldRoyal)`}
          strokeWidth={5 * scale}
        />
        <rect
          x={margin * 0.78}
          y={margin * 0.78}
          width={width - margin * 1.56}
          height={height - margin * 1.56}
          rx={12 * scale}
          fill="none"
          stroke="#C79B3B"
          strokeWidth={1.6 * scale}
        />

        {/* Arched Gilded Vegetal Top Crown with Quranic Verse */}
        <RoyalDiwaniCrownArch
          width={width}
          topY={margin * 1.05}
          scale={scale}
          idPrefix={idPrefix}
          quranVerse={resolvedMeta.quranVerse}
        />

        {/* Grand Arabic Poster Title & Subtitle */}
        <text
          x={cx}
          y={margin * 1.05 + 216 * scale}
          textAnchor="middle"
          fill="#22170A"
          fontSize={cLayout.adaptiveFont.titleSize}
          fontWeight="700"
          className="jp-serif jp-rtl"
        >
          {resolvedMeta.posterTitle}
        </text>
        <text
          x={cx}
          y={margin * 1.05 + 260 * scale}
          textAnchor="middle"
          fill="#8E621A"
          fontSize={cLayout.adaptiveFont.subtitleSize}
          fontWeight="700"
          className="jp-naskh jp-rtl"
        >
          {resolvedMeta.subtitle}
        </text>

        {/* Curved Hadith Arc directly above the tree canopy dome */}
        <text
          fill="#5B3F12"
          fontSize={Math.round(22 * scale)}
          fontWeight="700"
          className="jp-serif jp-rtl"
        >
          <textPath
            href={`#${idPrefix}_hadithArc`}
            startOffset="50%"
            textAnchor="middle"
          >
            {resolvedMeta.hadithText}
          </textPath>
        </text>

        {/* Organic Wooden Trunk + Tapered Branches */}
        <OrganicWoodenTrunk layout={cLayout} idPrefix={idPrefix} />
        <OrganicBranchesLayer edges={cLayout.edges} idPrefix={idPrefix} />

        {/* Vertical Ancestors Column on Trunk in Alternating Gold & Deep Ink Plaques */}
        {cLayout.trunkAncestorSlots.map((slot, idx) => {
          const isGoldPlaque = idx % 2 === 0;
          const plaqueW = Math.min(slot.maxWidth * 1.05, 134 * scale);
          const plaqueH = Math.max(24 * scale, slot.fontSize * 1.48);
          return (
            <g key={slot.index}>
              <rect
                x={slot.x - plaqueW / 2}
                y={slot.y - plaqueH / 2}
                width={plaqueW}
                height={plaqueH}
                rx={plaqueH / 2}
                fill={isGoldPlaque ? `url(#${idPrefix}_goldSoft)` : '#1F1B16'}
                stroke={isGoldPlaque ? '#6F4B10' : '#DFB252'}
                strokeWidth={1.5 * scale}
              />
              <text
                x={slot.x}
                y={slot.y + slot.fontSize * 0.34}
                textAnchor="middle"
                fill={isGoldPlaque ? '#1C1408' : '#F8E3A0'}
                fontSize={slot.fontSize}
                fontWeight="700"
                className="jp-naskh jp-rtl"
              >
                {slot.name}
              </text>
            </g>
          );
        })}

        {/* Canopy Nodes: Yellow-Gold Middle Fathers & Dark Emerald (#1F6F5C) Pointed Terminal Leaves */}
        {cLayout.nodes
          .filter((n) => !n.isRoot)
          .map((item) => {
            const years = showGenerationYears ? formatNodeYears(item.node) : '';
            if (item.isLeaf) {
              return (
                <PointedLeafNode
                  key={item.id}
                  x={item.x}
                  y={item.y}
                  length={item.leafLength}
                  width={item.leafWidth}
                  rotationDeg={item.leafRotationDeg}
                  fillUrl={`url(#${idPrefix}_emeraldLeaf)`}
                  strokeColor="#D5AE56"
                  textColor="#FAF6EC"
                  name={item.node.name}
                  subtitle={years}
                  fontSize={item.fontSize}
                />
              );
            }

            // Middle parent node: golden-yellow oval/circle medallion
            return (
              <g key={item.id} filter={`url(#${idPrefix}_softShadow)`}>
                <ellipse
                  cx={item.x}
                  cy={item.y}
                  rx={item.nodeRadius * 1.18}
                  ry={item.nodeRadius * 0.78}
                  fill={`url(#${idPrefix}_yellowParent)`}
                  stroke="#7D5413"
                  strokeWidth={1.8 * scale}
                />
                <ellipse
                  cx={item.x}
                  cy={item.y}
                  rx={item.nodeRadius * 1.04}
                  ry={item.nodeRadius * 0.64}
                  fill="none"
                  stroke="#FFF6CE"
                  strokeWidth={0.9 * scale}
                />
                <text
                  x={item.x}
                  y={item.y + (years ? -item.fontSize * 0.08 : item.fontSize * 0.32)}
                  textAnchor="middle"
                  fill="#1C1408"
                  fontSize={item.fontSize}
                  fontWeight="700"
                  className="jp-naskh jp-rtl"
                >
                  {item.node.name}
                </text>
                {years && (
                  <text
                    x={item.x}
                    y={item.y + item.fontSize * 0.8}
                    textAnchor="middle"
                    fill="#54380C"
                    fontSize={Math.max(9, Math.round(item.fontSize * 0.58))}
                    fontWeight="600"
                    className="jp-sans jp-rtl"
                  >
                    {years}
                  </text>
                )}
              </g>
            );
          })}

        {/* Twin Ornate Golden Medallions at Crown of Trunk for Top Major Branches + Root Crest */}
        {twinRight && twinLeft ? (
          <g>
            <ShamsaMedallion
              cx={cx + 76 * scale}
              cy={cLayout.trunkTopY - 12 * scale}
              radius={50 * scale}
              idPrefix={idPrefix}
              variant="gold"
              titleLines={[twinRight.node.name]}
              subtitle="الشعبة الأولى"
              fontSize={Math.round(22 * scale)}
            />
            <ShamsaMedallion
              cx={cx - 76 * scale}
              cy={cLayout.trunkTopY - 12 * scale}
              radius={50 * scale}
              idPrefix={idPrefix}
              variant="gold"
              titleLines={[twinLeft.node.name]}
              subtitle="الشعبة الثانية"
              fontSize={Math.round(22 * scale)}
            />
            <ShamsaMedallion
              cx={cx}
              cy={cLayout.trunkTopY + 34 * scale}
              radius={56 * scale}
              idPrefix={idPrefix}
              variant="emerald"
              titleLines={[root.name]}
              subtitle="الجد الجامع"
              fontSize={Math.round(25 * scale)}
            />
          </g>
        ) : (
          <ShamsaMedallion
            cx={cx}
            cy={cLayout.trunkTopY + 10 * scale}
            radius={68 * scale}
            idPrefix={idPrefix}
            variant="gold"
            titleLines={[root.name]}
            subtitle="الجد الجامع"
            fontSize={cLayout.adaptiveFont.rootMedallionSize}
          />
        )}

        {/* Bottom Right & Left Bronze-Parchment Documentary Panels */}
        <HeritageEditorialBox
          x={rightBoxX}
          y={boxY}
          width={sideBoxW}
          height={sideBoxH}
          title="مقدمة ونبذة تاريخية"
          body={resolvedMeta.historicalIntro}
          fill={`url(#${idPrefix}_bronzeParchment)`}
          borderColor="#8C601D"
          headerBg="#7B5016"
          headerTextColor="#FAF2DC"
          bodyTextColor="#241709"
          fontSize={cLayout.adaptiveFont.bodyBoxSize}
          maxLines={5}
        />
        <HeritageEditorialBox
          x={leftBoxX}
          y={boxY}
          width={sideBoxW}
          height={sideBoxH}
          title="هوامش ومصادر الشجرة"
          body={resolvedMeta.sourcesAndNotes}
          fill={`url(#${idPrefix}_bronzeParchment)`}
          borderColor="#8C601D"
          headerBg="#7B5016"
          headerTextColor="#FAF2DC"
          bodyTextColor="#241709"
          fontSize={cLayout.adaptiveFont.bodyBoxSize}
          maxLines={5}
        />

        {/* Lower Cards: Preparation & Review (Right) + Edition & Hijri Date (Left) */}
        <HeritageEditorialBox
          x={rightBoxX}
          y={boxY + sideBoxH + 16 * scale}
          width={sideBoxW}
          height={subCardH}
          title="إعداد ومراجعة"
          body={`${resolvedMeta.preparedBy} — إشراف: ${resolvedMeta.approvedBy}`}
          fill="#FAF4E6"
          borderColor="#B38433"
          headerBg="#1F6F5C"
          headerTextColor="#FAF6EC"
          bodyTextColor="#24180B"
          fontSize={Math.round(cLayout.adaptiveFont.bodyBoxSize * 0.92)}
          maxLines={2}
        />
        <HeritageEditorialBox
          x={leftBoxX}
          y={boxY + sideBoxH + 16 * scale}
          width={sideBoxW}
          height={subCardH}
          title="رقم الإصدار والتاريخ الهجري"
          body={`${resolvedMeta.editionNumber} · ${resolvedMeta.hijriDate} (${resolvedMeta.gregorianDate})`}
          fill="#FAF4E6"
          borderColor="#B38433"
          headerBg="#1F6F5C"
          headerTextColor="#FAF6EC"
          bodyTextColor="#24180B"
          fontSize={Math.round(cLayout.adaptiveFont.bodyBoxSize * 0.92)}
          maxLines={2}
        />

        {/* Upper Lineage Ribbon Bar at Base of Trunk */}
        <g>
          <rect
            x={margin + 24 * scale}
            y={height - margin - 66 * scale}
            width={width - (margin + 24 * scale) * 2}
            height={52 * scale}
            rx={10 * scale}
            fill="#1F6F5C"
            stroke={`url(#${idPrefix}_goldRoyal)`}
            strokeWidth={2.4 * scale}
          />
          <text
            x={cx}
            y={height - margin - 32 * scale}
            textAnchor="middle"
            fill="#FAF2DA"
            fontSize={Math.round(21 * scale)}
            fontWeight="700"
            className="jp-serif jp-rtl"
          >
            {`عمود النسب الأعلى: ${resolvedMeta.fullLineageBar}`}
          </text>
        </g>
      </>
    );
  };

  // ============================================================================
  // TEMPLATE 2: classic_emerald — «الأصالة الكلاسيكي الأخضر»
  // ============================================================================
  const renderClassicEmerald = (cLayout: CanopyPosterLayout) => {
    const { width, height, margin, canopyCenterX } = cLayout;
    const cx = canopyCenterX;
    const boxW = Math.round(width * 0.33);
    const boxH = Math.round(220 * scale);
    const boxY = cLayout.footerTopY + 12 * scale;

    return (
      <>
        {/* Warm Cream Canvas + Soft Islamic Star-Rosette Lattice */}
        <rect width={width} height={height} fill="#FBF6EC" />
        <rect width={width} height={height} fill={`url(#${idPrefix}_islamicStarPattern)`} />

        {/* Classic Emerald & Gold Perimeter Frame */}
        <rect
          x={margin * 0.6}
          y={margin * 0.6}
          width={width - margin * 1.2}
          height={height - margin * 1.2}
          rx={14 * scale}
          fill="none"
          stroke="#217A3C"
          strokeWidth={4 * scale}
        />
        <rect
          x={margin * 0.82}
          y={margin * 0.82}
          width={width - margin * 1.64}
          height={height - margin * 1.64}
          rx={10 * scale}
          fill="none"
          stroke="#C69738"
          strokeWidth={1.6 * scale}
        />

        {/* Bismillah + Bold Majestic Black Title */}
        <text
          x={cx}
          y={margin * 1.65}
          textAnchor="middle"
          fill="#217A3C"
          fontSize={Math.round(32 * scale)}
          fontWeight="700"
          className="jp-serif jp-rtl"
        >
          {resolvedMeta.bismillah}
        </text>
        <text
          x={cx}
          y={margin * 1.65 + 88 * scale}
          textAnchor="middle"
          fill="#141311"
          fontSize={Math.round(cLayout.adaptiveFont.titleSize * 1.1)}
          fontWeight="800"
          className="jp-serif jp-rtl"
        >
          {resolvedMeta.posterTitle}
        </text>
        <line
          x1={cx - 260 * scale}
          y1={margin * 1.65 + 112 * scale}
          x2={cx + 260 * scale}
          y2={margin * 1.65 + 112 * scale}
          stroke="#C69738"
          strokeWidth={2.2 * scale}
        />
        <text
          x={cx}
          y={margin * 1.65 + 146 * scale}
          textAnchor="middle"
          fill="#4A3B23"
          fontSize={cLayout.adaptiveFont.subtitleSize}
          fontWeight="600"
          className="jp-naskh jp-rtl"
        >
          {resolvedMeta.subtitle}
        </text>

        {/* Soft decorative foliage bed behind branches */}
        <g opacity="0.28">
          {cLayout.decorativeLeaves.slice(0, 64).map((lf, i) => (
            <DecorativeBotanicalLeaf
              key={i}
              x={lf.x}
              y={lf.y}
              rotationDeg={lf.rotationDeg}
              scale={lf.scale * 0.86}
              fill={lf.shadeIndex === 0 ? '#2E8E49' : lf.shadeIndex === 1 ? '#217A3C' : '#40A65E'}
            />
          ))}
        </g>

        {/* Grooved Wooden Trunk + Dark Branches */}
        <OrganicWoodenTrunk layout={cLayout} idPrefix={idPrefix} />
        <OrganicBranchesLayer edges={cLayout.edges} idPrefix={idPrefix} />

        {/* Ancestors Inscribed in Gold along the Wooden Trunk */}
        {cLayout.trunkAncestorSlots.map((slot) => (
          <g key={slot.index}>
            <text
              x={slot.x}
              y={slot.y + slot.fontSize * 0.34}
              textAnchor="middle"
              fill="#F7DD8B"
              stroke="#2C1608"
              strokeWidth={0.8 * scale}
              fontSize={slot.fontSize * 1.05}
              fontWeight="700"
              className="jp-serif jp-rtl"
            >
              {slot.name}
            </text>
          </g>
        ))}

        {/* Yellow Nodes for Fathers + Lush Green (#217A3C) Growth-Angled Leaves for Children */}
        {cLayout.nodes
          .filter((n) => !n.isRoot)
          .map((item) => {
            const years = showGenerationYears ? formatNodeYears(item.node) : '';
            if (item.isLeaf) {
              return (
                <PointedLeafNode
                  key={item.id}
                  x={item.x}
                  y={item.y}
                  length={item.leafLength}
                  width={item.leafWidth}
                  rotationDeg={item.leafRotationDeg}
                  fillUrl={`url(#${idPrefix}_classicLeaf)`}
                  strokeColor="#124722"
                  textColor="#FFFFFF"
                  name={item.node.name}
                  subtitle={years}
                  fontSize={item.fontSize}
                />
              );
            }

            return (
              <g key={item.id} filter={`url(#${idPrefix}_softShadow)`}>
                <circle
                  cx={item.x}
                  cy={item.y}
                  r={item.nodeRadius * 0.94}
                  fill={`url(#${idPrefix}_yellowParent)`}
                  stroke="#7D5413"
                  strokeWidth={2 * scale}
                />
                <text
                  x={item.x}
                  y={item.y + (years ? -item.fontSize * 0.08 : item.fontSize * 0.32)}
                  textAnchor="middle"
                  fill="#1C1508"
                  fontSize={item.fontSize}
                  fontWeight="700"
                  className="jp-naskh jp-rtl"
                >
                  {item.node.name}
                </text>
                {years && (
                  <text
                    x={item.x}
                    y={item.y + item.fontSize * 0.8}
                    textAnchor="middle"
                    fill="#5C3D0E"
                    fontSize={Math.max(9, Math.round(item.fontSize * 0.56))}
                    fontWeight="600"
                    className="jp-sans jp-rtl"
                  >
                    {years}
                  </text>
                )}
              </g>
            );
          })}

        {/* Grand Circular Gilded Medallion for the Unifying Patriarch at Top of Trunk */}
        <ShamsaMedallion
          cx={cx}
          cy={cLayout.trunkTopY + 26 * scale}
          radius={78 * scale}
          idPrefix={idPrefix}
          variant="gold"
          titleLines={[root.name]}
          subtitle="الجد الجامع للأسرة"
          fontSize={cLayout.adaptiveFont.rootMedallionSize}
        />

        {/* Bottom Right Documentary Corner + Bottom Left Edition Card */}
        <HeritageEditorialBox
          x={width - margin - 24 * scale - boxW}
          y={boxY}
          width={boxW}
          height={boxH}
          title="توثيق ونبذة الأسرة"
          body={`${resolvedMeta.historicalIntro} المواطن: ${resolvedMeta.homelands}.`}
          fill="#FAF5E9"
          borderColor="#217A3C"
          headerBg="#217A3C"
          headerTextColor="#FAF6EC"
          bodyTextColor="#1F1D18"
          fontSize={cLayout.adaptiveFont.bodyBoxSize}
          maxLines={5}
        />
        <HeritageEditorialBox
          x={margin + 24 * scale}
          y={boxY}
          width={boxW}
          height={boxH}
          title="بطاقة الإصدار والاعتماد"
          body={`${resolvedMeta.editionNumber} · التاريخ: ${resolvedMeta.hijriDate} (${resolvedMeta.gregorianDate}) · إعداد: ${resolvedMeta.preparedBy} · اعتماد: ${resolvedMeta.approvedBy}`}
          fill="#FAF5E9"
          borderColor="#C69738"
          headerBg="#9E7121"
          headerTextColor="#FAF6EC"
          bodyTextColor="#1F1D18"
          fontSize={cLayout.adaptiveFont.bodyBoxSize}
          maxLines={5}
        />

        {resolvedMeta.showFooterWatermark && (
          <JuthoriVerificationStrip
            x={margin + 24 * scale}
            y={height - margin - 48 * scale}
            width={width - (margin + 24 * scale) * 2}
            height={42 * scale}
            bgFill="#EFE6D3"
            textColor="#2C2418"
            borderColor="#C69738"
            verificationCode={resolvedMeta.verificationCode}
            editionLabel={resolvedMeta.editionNumber}
            dateLabel={resolvedMeta.hijriDate}
            totalNodes={cLayout.stats.totalNodes}
            fontSize={Math.round(15 * scale)}
          />
        )}
      </>
    );
  };

  // ============================================================================
  // TEMPLATE 3: tribal_grand — «دوحة القبائل والعشائر الكبرى»
  // ============================================================================
  const renderTribalGrand = (cLayout: CanopyPosterLayout) => {
    const { width, height, margin, canopyCenterX } = cLayout;
    const cx = canopyCenterX;
    const shamsaR = Math.round(112 * scale);
    const boxW = Math.round(width * 0.34);
    const boxH = Math.round(256 * scale);
    const boxY = cLayout.footerTopY - 22 * scale;
    const majorBoughEdges = cLayout.edges.filter((e) => e.isMajorBranch);

    return (
      <>
        {/* Warm Regal Sand-Ivory Canvas */}
        <rect width={width} height={height} fill={`url(#${idPrefix}_ivoryCanvas)`} />
        <rect width={width} height={height} fill={`url(#${idPrefix}_islamicStarPattern)`} opacity="0.65" />

        {/* Full Ornate Gilded Braided Border */}
        <rect
          x={margin * 0.45}
          y={margin * 0.45}
          width={width - margin * 0.9}
          height={height - margin * 0.9}
          fill="none"
          stroke={`url(#${idPrefix}_braidedGold)`}
          strokeWidth={18 * scale}
        />
        <rect
          x={margin * 0.76}
          y={margin * 0.76}
          width={width - margin * 1.52}
          height={height - margin * 1.52}
          fill="none"
          stroke="#7E5513"
          strokeWidth={2 * scale}
        />
        <FrameCornerFlourish x={margin * 0.76} y={margin * 0.76} rotateDeg={0} size={86 * scale} color="#B8872B" />
        <FrameCornerFlourish x={width - margin * 0.76} y={margin * 0.76} rotateDeg={90} size={86 * scale} color="#B8872B" />
        <FrameCornerFlourish x={width - margin * 0.76} y={height - margin * 0.76} rotateDeg={180} size={86 * scale} color="#B8872B" />
        <FrameCornerFlourish x={margin * 0.76} y={height - margin * 0.76} rotateDeg={270} size={86 * scale} color="#B8872B" />

        {/* Two Top Corner Golden Shamsas: Quran Verse (Right) & Hadith (Left) */}
        <ShamsaMedallion
          cx={width - margin - shamsaR - 24 * scale}
          cy={margin + shamsaR + 24 * scale}
          radius={shamsaR}
          idPrefix={idPrefix}
          variant="gold"
          titleLines={wrapArabicTextLines(resolvedMeta.quranVerse, 20, 4)}
          fontSize={Math.round(16 * scale)}
        />
        <ShamsaMedallion
          cx={margin + shamsaR + 24 * scale}
          cy={margin + shamsaR + 24 * scale}
          radius={shamsaR}
          idPrefix={idPrefix}
          variant="gold"
          titleLines={wrapArabicTextLines(resolvedMeta.hadithText, 20, 4)}
          fontSize={Math.round(16 * scale)}
        />

        {/* Top Center Royal Bismillah & Tribe Emblem Banner */}
        <text
          x={cx}
          y={margin + 72 * scale}
          textAnchor="middle"
          fill="#7D5211"
          fontSize={Math.round(30 * scale)}
          fontWeight="700"
          className="jp-serif jp-rtl"
        >
          {resolvedMeta.bismillah}
        </text>
        <text
          x={cx}
          y={margin + 148 * scale}
          textAnchor="middle"
          fill="#1F1912"
          fontSize={Math.round(cLayout.adaptiveFont.titleSize * 0.96)}
          fontWeight="800"
          className="jp-serif jp-rtl"
        >
          {resolvedMeta.posterTitle}
        </text>

        {/* Paths for Curved Clan Names directly along Major Golden Boughs */}
        <defs>
          {majorBoughEdges.map((edge) => (
            <path
              key={`tp_${edge.id}`}
              id={`${idPrefix}_bough_${edge.id}`}
              d={edge.readableTextPathD}
              fill="none"
            />
          ))}
        </defs>

        {/* Wide Majestic Trunk + Thick Golden Major Clan Boughs + Regular Branches */}
        <OrganicWoodenTrunk layout={cLayout} idPrefix={idPrefix} useGoldenTint />
        <OrganicBranchesLayer
          edges={cLayout.edges}
          idPrefix={idPrefix}
          tribalGoldMajorBoughs
        />

        {/* SIGNATURE VISUAL FEATURE: Clan & Branch Names Curved along Thick Golden Boughs */}
        {majorBoughEdges.map((edge) => (
          <text
            key={`lbl_${edge.id}`}
            fill="#1D1204"
            stroke="#FDF4CC"
            strokeWidth={0.6 * scale}
            paintOrder="stroke"
            fontSize={Math.max(15, Math.round(23 * scale))}
            fontWeight="800"
            dy={Math.round(6 * scale)}
            className="jp-serif jp-rtl"
          >
            <textPath
              href={`#${idPrefix}_bough_${edge.id}`}
              startOffset="52%"
              textAnchor="middle"
            >
              {edge.childName}
            </textPath>
          </text>
        ))}

        {/* Ancestors Lineage at Base of Wide Trunk */}
        {cLayout.trunkAncestorSlots.map((slot) => (
          <text
            key={slot.index}
            x={slot.x}
            y={slot.y + slot.fontSize * 0.32}
            textAnchor="middle"
            fill="#FCE8A6"
            fontSize={slot.fontSize}
            fontWeight="700"
            className="jp-serif jp-rtl"
          >
            {slot.name}
          </text>
        ))}

        {/* Central Ornate Tribal Shield / Crest in Heart of Trunk */}
        <g filter={`url(#${idPrefix}_softShadow)`}>
          <path
            d={[
              `M ${(cx - 76 * scale).toFixed(1)} ${(cLayout.trunkTopY + 12 * scale).toFixed(1)}`,
              `H ${(cx + 76 * scale).toFixed(1)}`,
              `V ${(cLayout.trunkTopY + 86 * scale).toFixed(1)}`,
              `C ${(cx + 76 * scale).toFixed(1)} ${(cLayout.trunkTopY + 132 * scale).toFixed(1)}, ${cx.toFixed(1)} ${(cLayout.trunkTopY + 152 * scale).toFixed(1)}, ${cx.toFixed(1)} ${(cLayout.trunkTopY + 158 * scale).toFixed(1)}`,
              `C ${cx.toFixed(1)} ${(cLayout.trunkTopY + 152 * scale).toFixed(1)}, ${(cx - 76 * scale).toFixed(1)} ${(cLayout.trunkTopY + 132 * scale).toFixed(1)}, ${(cx - 76 * scale).toFixed(1)} ${(cLayout.trunkTopY + 86 * scale).toFixed(1)}`,
              'Z',
            ].join(' ')}
            fill={`url(#${idPrefix}_goldRoyal)`}
            stroke="#4F3009"
            strokeWidth={2.5 * scale}
          />
          <path
            d={[
              `M ${(cx - 64 * scale).toFixed(1)} ${(cLayout.trunkTopY + 24 * scale).toFixed(1)}`,
              `H ${(cx + 64 * scale).toFixed(1)}`,
              `V ${(cLayout.trunkTopY + 84 * scale).toFixed(1)}`,
              `C ${(cx + 64 * scale).toFixed(1)} ${(cLayout.trunkTopY + 118 * scale).toFixed(1)}, ${cx.toFixed(1)} ${(cLayout.trunkTopY + 136 * scale).toFixed(1)}, ${cx.toFixed(1)} ${(cLayout.trunkTopY + 142 * scale).toFixed(1)}`,
              `C ${cx.toFixed(1)} ${(cLayout.trunkTopY + 136 * scale).toFixed(1)}, ${(cx - 64 * scale).toFixed(1)} ${(cLayout.trunkTopY + 118 * scale).toFixed(1)}, ${(cx - 64 * scale).toFixed(1)} ${(cLayout.trunkTopY + 84 * scale).toFixed(1)}`,
              'Z',
            ].join(' ')}
            fill="#1D5B3B"
            stroke="#FCE8A8"
            strokeWidth={1.6 * scale}
          />
          <text
            x={cx}
            y={cLayout.trunkTopY + 62 * scale}
            textAnchor="middle"
            fill="#F9E59E"
            fontSize={Math.round(16 * scale)}
            fontWeight="700"
            className="jp-sans jp-rtl"
          >
            دوحة وبيت
          </text>
          <text
            x={cx}
            y={cLayout.trunkTopY + 102 * scale}
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize={Math.round(28 * scale)}
            fontWeight="800"
            className="jp-serif jp-rtl"
          >
            {resolvedMeta.tribeOrHouseName}
          </text>
        </g>

        {/* Sub-branches & Harmonious Green Leaves */}
        {cLayout.nodes
          .filter((n) => !n.isRoot)
          .map((item) => {
            const years = showGenerationYears ? formatNodeYears(item.node) : '';
            if (item.isMajorBranch && !item.isLeaf) {
              // Major branch badge subtly marks the node junction while its name curves along the golden bough
              return (
                <g key={item.id}>
                  <circle
                    cx={item.x}
                    cy={item.y}
                    r={item.nodeRadius * 0.44}
                    fill={`url(#${idPrefix}_goldSoft)`}
                    stroke="#6F480D"
                    strokeWidth={1.8 * scale}
                  />
                  <circle cx={item.x} cy={item.y} r={item.nodeRadius * 0.16} fill="#1F6B43" />
                </g>
              );
            }
            if (item.isLeaf) {
              return (
                <PointedLeafNode
                  key={item.id}
                  x={item.x}
                  y={item.y}
                  length={item.leafLength}
                  width={item.leafWidth}
                  rotationDeg={item.leafRotationDeg}
                  fillUrl={`url(#${idPrefix}_classicLeaf)`}
                  strokeColor="#D5AE56"
                  textColor="#FFFFFF"
                  name={item.node.name}
                  subtitle={years}
                  fontSize={item.fontSize}
                />
              );
            }
            return (
              <g key={item.id}>
                <rect
                  x={item.x - item.nodeRadius * 1.24}
                  y={item.y - item.nodeRadius * 0.56}
                  width={item.nodeRadius * 2.48}
                  height={item.nodeRadius * 1.12}
                  rx={item.nodeRadius * 0.56}
                  fill="#FAF2DB"
                  stroke="#B8872B"
                  strokeWidth={1.8 * scale}
                />
                <text
                  x={item.x}
                  y={item.y + item.fontSize * 0.33}
                  textAnchor="middle"
                  fill="#231707"
                  fontSize={item.fontSize}
                  fontWeight="700"
                  className="jp-naskh jp-rtl"
                >
                  {item.node.name}
                </text>
              </g>
            );
          })}

        {/* Bottom Right: Grand Title, Intro & Edition */}
        <HeritageEditorialBox
          x={width - margin - 26 * scale - boxW}
          y={boxY}
          width={boxW}
          height={boxH}
          title={`${resolvedMeta.posterTitle} · ${resolvedMeta.editionNumber}`}
          body={`${resolvedMeta.historicalIntro} (${resolvedMeta.hijriDate} / ${resolvedMeta.gregorianDate})`}
          fill="#FAF4E6"
          borderColor="#B8872B"
          headerBg="#7C5313"
          headerTextColor="#FAF2DC"
          bodyTextColor="#241709"
          fontSize={cLayout.adaptiveFont.bodyBoxSize}
          maxLines={6}
        />

        {/* Bottom Left: Committee & Reviewers + Official Circular Tribal Seal */}
        <HeritageEditorialBox
          x={margin + 26 * scale}
          y={boxY}
          width={boxW}
          height={boxH}
          title="لجنة الأنساب والمراجعة والاعتماد"
          body={`إعداد: ${resolvedMeta.preparedBy}${resolvedMeta.reviewedBy ? ` · مراجعة: ${resolvedMeta.reviewedBy}` : ''}. اعتماد (${resolvedMeta.approvedFullLabel}). ${resolvedMeta.sourcesAndNotes}`}
          fill="#FAF4E6"
          borderColor="#B8872B"
          headerBg="#1D5B3B"
          headerTextColor="#FAF6EC"
          bodyTextColor="#241709"
          fontSize={cLayout.adaptiveFont.bodyBoxSize}
          maxLines={4}
        />
        <OfficialCircularSeal
          cx={margin + 26 * scale + 78 * scale}
          cy={boxY + boxH - 64 * scale}
          radius={56 * scale}
          idPrefix={idPrefix}
          sealTitle={resolvedMeta.sealTitle}
          customSealDataUrl={resolvedMeta.customSealDataUrl}
        />

        {/* Bottom Golden Digital Verification Ribbon */}
        <JuthoriVerificationStrip
          x={margin + 20 * scale}
          y={height - margin - 52 * scale}
          width={width - (margin + 20 * scale) * 2}
          height={44 * scale}
          bgFill={`url(#${idPrefix}_goldSoft)`}
          textColor="#241706"
          borderColor="#7D5412"
          verificationCode={resolvedMeta.verificationCode}
          editionLabel={resolvedMeta.editionNumber}
          dateLabel={resolvedMeta.hijriDate}
          totalNodes={cLayout.stats.totalNodes}
          fontSize={Math.round(16 * scale)}
        />
      </>
    );
  };

  // ============================================================================
  // TEMPLATE 4: najdi_documentary — «التوثيقي النجدي المعتمد»
  // ============================================================================
  const renderNajdiDocumentary = (cLayout: CanopyPosterLayout) => {
    const { width, height, margin, canopyCenterX } = cLayout;
    const cx = canopyCenterX;
    const frameW = Math.round(30 * scale);
    const sideW = Math.round(width * 0.345);
    const boxY = cLayout.footerTopY - 30 * scale;
    const cardH = Math.round(134 * scale);
    const cardGap = Math.round(14 * scale);
    const halfLeftW = (sideW - cardGap) / 2;
    const leftBaseX = margin + 26 * scale;
    const rightBaseX = width - margin - 26 * scale - sideW;

    return (
      <>
        {/* Heritage Najdi Parchment Background */}
        <rect width={width} height={height} fill="#F7EFE1" />
        <rect width={width} height={height} fill={`url(#${idPrefix}_parchmentWeave)`} />

        {/* Wide Heritage Bronze Frame with Authentic Najdi Sadu Pattern */}
        <rect
          x={frameW * 0.6}
          y={frameW * 0.6}
          width={width - frameW * 1.2}
          height={height - frameW * 1.2}
          fill="none"
          stroke={`url(#${idPrefix}_saduPattern)`}
          strokeWidth={frameW}
        />
        <rect
          x={frameW * 1.2}
          y={frameW * 1.2}
          width={width - frameW * 2.4}
          height={height - frameW * 2.4}
          fill="none"
          stroke="#8C5E2A"
          strokeWidth={3 * scale}
        />

        {/* Flanking Quran Verse & Hadith Shamsas */}
        <ShamsaMedallion
          cx={width - margin - 126 * scale}
          cy={margin + 124 * scale}
          radius={96 * scale}
          idPrefix={idPrefix}
          variant="bronze"
          titleLines={wrapArabicTextLines(resolvedMeta.quranVerse, 18, 4)}
          fontSize={Math.round(15 * scale)}
        />
        <ShamsaMedallion
          cx={margin + 126 * scale}
          cy={margin + 124 * scale}
          radius={96 * scale}
          idPrefix={idPrefix}
          variant="bronze"
          titleLines={wrapArabicTextLines(resolvedMeta.hadithText, 18, 4)}
          fontSize={Math.round(15 * scale)}
        />

        {/* Top Center: Bismillah Shamsa -> Title -> Lineage Subtitle -> Family Homelands */}
        <ShamsaMedallion
          cx={cx}
          cy={margin + 66 * scale}
          radius={56 * scale}
          idPrefix={idPrefix}
          variant="gold"
          titleLines={['بسم الله', 'الرحمن الرحيم']}
          fontSize={Math.round(17 * scale)}
        />
        <text
          x={cx}
          y={margin + 186 * scale}
          textAnchor="middle"
          fill="#26180B"
          fontSize={Math.round(cLayout.adaptiveFont.titleSize * 0.96)}
          fontWeight="800"
          className="jp-serif jp-rtl"
        >
          {resolvedMeta.posterTitle}
        </text>
        <text
          x={cx}
          y={margin + 228 * scale}
          textAnchor="middle"
          fill="#784C1C"
          fontSize={Math.round(cLayout.adaptiveFont.subtitleSize * 0.96)}
          fontWeight="700"
          className="jp-naskh jp-rtl"
        >
          {resolvedMeta.subtitle}
        </text>
        {/* Homelands & Towns Documentary Ribbon */}
        <rect
          x={cx - 290 * scale}
          y={margin + 244 * scale}
          width={580 * scale}
          height={42 * scale}
          rx={21 * scale}
          fill="#EADAC0"
          stroke="#8C5E2A"
          strokeWidth={1.6 * scale}
        />
        <text
          x={cx}
          y={margin + 271 * scale}
          textAnchor="middle"
          fill="#3E250E"
          fontSize={Math.round(20 * scale)}
          fontWeight="700"
          className="jp-sans jp-rtl"
        >
          {`حواضر ومواطن الأسرة: ${resolvedMeta.homelands}`}
        </text>

        {/* Wooden Trunk + Branches */}
        <OrganicWoodenTrunk layout={cLayout} idPrefix={idPrefix} />
        <OrganicBranchesLayer edges={cLayout.edges} idPrefix={idPrefix} />

        {/* Early Ancestors Inscribed in Gilded Cream along Wide Trunk */}
        {cLayout.trunkAncestorSlots.map((slot) => (
          <text
            key={slot.index}
            x={slot.x}
            y={slot.y + slot.fontSize * 0.34}
            textAnchor="middle"
            fill="#FAF0D7"
            fontSize={slot.fontSize * 1.04}
            fontWeight="700"
            className="jp-serif jp-rtl"
          >
            {slot.name}
          </text>
        ))}

        {/* Canopy Specialty: Fathers in Cream Medallions with Double Gold Border (+ Deceased Star) & Green Leaves for Final Generation */}
        {cLayout.nodes
          .filter((n) => !n.isRoot)
          .map((item) => {
            const years = showGenerationYears ? formatNodeYears(item.node) : '';
            const deceasedStar =
              showDeceasedMarkers && item.node.isDeceased
                ? item.node.hasOffspring === false
                  ? '✧'
                  : '✦'
                : '';

            if (item.isLeaf) {
              return (
                <PointedLeafNode
                  key={item.id}
                  x={item.x}
                  y={item.y}
                  length={item.leafLength}
                  width={item.leafWidth}
                  rotationDeg={item.leafRotationDeg}
                  fillUrl={`url(#${idPrefix}_najdiLeaf)`}
                  strokeColor="#D5AE56"
                  textColor="#FAF6EC"
                  name={`${item.node.name}${deceasedStar ? ` ${deceasedStar}` : ''}`}
                  subtitle={years}
                  fontSize={item.fontSize}
                />
              );
            }

            return (
              <g key={item.id} filter={`url(#${idPrefix}_softShadow)`}>
                <circle
                  cx={item.x}
                  cy={item.y}
                  r={item.nodeRadius}
                  fill="#FAF2DF"
                  stroke="#B6852C"
                  strokeWidth={2.5 * scale}
                />
                <circle
                  cx={item.x}
                  cy={item.y}
                  r={item.nodeRadius * 0.87}
                  fill="none"
                  stroke="#8C5E2A"
                  strokeWidth={1.1 * scale}
                />
                {deceasedStar && (
                  <text
                    x={item.x}
                    y={item.y - item.nodeRadius * 0.45}
                    textAnchor="middle"
                    fill="#9E3B25"
                    fontSize={Math.max(10, Math.round(item.fontSize * 0.65))}
                  >
                    {deceasedStar}
                  </text>
                )}
                <text
                  x={item.x}
                  y={item.y + (years ? 2 : item.fontSize * 0.32)}
                  textAnchor="middle"
                  fill="#23160A"
                  fontSize={item.fontSize}
                  fontWeight="700"
                  className="jp-naskh jp-rtl"
                >
                  {item.node.name}
                </text>
                {years && (
                  <text
                    x={item.x}
                    y={item.y + item.fontSize * 0.86}
                    textAnchor="middle"
                    fill="#6E4718"
                    fontSize={Math.max(9, Math.round(item.fontSize * 0.56))}
                    fontWeight="600"
                    className="jp-sans jp-rtl"
                  >
                    {years}
                  </text>
                )}
              </g>
            );
          })}

        {/* Root Patriarch Medallion */}
        <ShamsaMedallion
          cx={cx}
          cy={cLayout.trunkTopY + 18 * scale}
          radius={70 * scale}
          idPrefix={idPrefix}
          variant="cream"
          titleLines={[root.name]}
          subtitle="الجد المؤسس"
          fontSize={cLayout.adaptiveFont.rootMedallionSize}
        />

        {/* Encyclopedic Bottom Right: Lineage & Branches Overview */}
        <HeritageEditorialBox
          x={rightBaseX}
          y={boxY}
          width={sideW}
          height={cardH * 2 + cardGap}
          title="نسب الأسرة وتفرعاتها"
          body={`${resolvedMeta.historicalIntro} مفتاح الرموز التوثيقية: (✦) متوفى له عقب، (✧) متوفى بلا عقب.`}
          fill="#FAF4E8"
          borderColor="#8C5E2A"
          headerBg="#6F4521"
          headerTextColor="#FAF2DC"
          bodyTextColor="#23160A"
          fontSize={cLayout.adaptiveFont.bodyBoxSize}
          maxLines={7}
        />

        {/* Encyclopedic Bottom Left: 2x2 Framed Accreditation & Reference Grid */}
        <HeritageEditorialBox
          x={leftBaseX + halfLeftW + cardGap}
          y={boxY}
          width={halfLeftW}
          height={cardH}
          title="بيانات الإصدار والتاريخ"
          body={`${resolvedMeta.editionNumber} · ${resolvedMeta.hijriDate} (${resolvedMeta.gregorianDate})`}
          fill="#FAF4E8"
          borderColor="#8C5E2A"
          headerBg="#8C5E2A"
          headerTextColor="#FAF4E8"
          bodyTextColor="#23160A"
          fontSize={Math.round(cLayout.adaptiveFont.bodyBoxSize * 0.86)}
          maxLines={3}
        />
        <HeritageEditorialBox
          x={leftBaseX}
          y={boxY}
          width={halfLeftW}
          height={cardH}
          title="الموافقة والاعتماد"
          body={`عميد الأسرة: ${resolvedMeta.approvedBy}`}
          fill="#FAF4E8"
          borderColor="#8C5E2A"
          headerBg="#266A3E"
          headerTextColor="#FAF4E8"
          bodyTextColor="#23160A"
          fontSize={Math.round(cLayout.adaptiveFont.bodyBoxSize * 0.86)}
          maxLines={3}
        />
        <HeritageEditorialBox
          x={leftBaseX + halfLeftW + cardGap}
          y={boxY + cardH + cardGap}
          width={halfLeftW}
          height={cardH}
          title="المصادر المعتمدة"
          body={resolvedMeta.sourcesAndNotes}
          fill="#FAF4E8"
          borderColor="#8C5E2A"
          headerBg="#6F4521"
          headerTextColor="#FAF4E8"
          bodyTextColor="#23160A"
          fontSize={Math.round(cLayout.adaptiveFont.bodyBoxSize * 0.84)}
          maxLines={3}
        />
        <HeritageEditorialBox
          x={leftBaseX}
          y={boxY + cardH + cardGap}
          width={halfLeftW}
          height={cardH}
          title="فريق الجمع والإعداد"
          body={resolvedMeta.preparedBy}
          fill="#FAF4E8"
          borderColor="#8C5E2A"
          headerBg="#6F4521"
          headerTextColor="#FAF4E8"
          bodyTextColor="#23160A"
          fontSize={Math.round(cLayout.adaptiveFont.bodyBoxSize * 0.86)}
          maxLines={3}
        />

        {/* Continuous Wide Base Band for Full Upper Lineage Chain */}
        <rect
          x={leftBaseX}
          y={height - margin - 62 * scale}
          width={width - leftBaseX * 2}
          height={52 * scale}
          rx={8 * scale}
          fill="#6F4521"
          stroke="#E5C073"
          strokeWidth={2.2 * scale}
        />
        <text
          x={cx}
          y={height - margin - 29 * scale}
          textAnchor="middle"
          fill="#FAF0D7"
          fontSize={Math.round(21 * scale)}
          fontWeight="700"
          className="jp-serif jp-rtl"
        >
          {`عمود النسب الأعلى المتصل: ${resolvedMeta.fullLineageBar}`}
        </text>
      </>
    );
  };

  // ============================================================================
  // TEMPLATE 5: fruitful_medallions — «الدوحة المثمرة المشرقة»
  // ============================================================================
  const renderFruitfulMedallions = (cLayout: CanopyPosterLayout) => {
    const { width, height, margin, canopyCenterX } = cLayout;
    const cx = canopyCenterX;
    const boxW = Math.round(width * 0.34);
    const boxH = Math.round(186 * scale);
    const boxY = cLayout.footerTopY + 34 * scale;

    return (
      <>
        {/* Luminous Bright Ivory Geometric Canvas */}
        <rect width={width} height={height} fill="#FDFBF5" />
        <rect width={width} height={height} fill={`url(#${idPrefix}_brightGeoPattern)`} />

        {/* Double-Line Geometric Gold Frame */}
        <rect
          x={margin * 0.55}
          y={margin * 0.55}
          width={width - margin * 1.1}
          height={height - margin * 1.1}
          rx={16 * scale}
          fill="none"
          stroke={`url(#${idPrefix}_goldRoyal)`}
          strokeWidth={6 * scale}
        />
        <rect
          x={margin * 0.82}
          y={margin * 0.82}
          width={width - margin * 1.64}
          height={height - margin * 1.64}
          rx={12 * scale}
          fill="none"
          stroke="#D4A62D"
          strokeWidth={2 * scale}
        />

        {/* Top Quran Verse & Hadith Shamsas + Luminous Title */}
        <ShamsaMedallion
          cx={width - margin - 120 * scale}
          cy={margin + 116 * scale}
          radius={94 * scale}
          idPrefix={idPrefix}
          variant="gold"
          titleLines={wrapArabicTextLines(resolvedMeta.quranVerse, 18, 4)}
          fontSize={Math.round(15 * scale)}
        />
        <ShamsaMedallion
          cx={margin + 120 * scale}
          cy={margin + 116 * scale}
          radius={94 * scale}
          idPrefix={idPrefix}
          variant="gold"
          titleLines={wrapArabicTextLines(resolvedMeta.hadithText, 18, 4)}
          fontSize={Math.round(15 * scale)}
        />

        <text
          x={cx}
          y={margin + 78 * scale}
          textAnchor="middle"
          fill="#287D44"
          fontSize={Math.round(30 * scale)}
          fontWeight="700"
          className="jp-serif jp-rtl"
        >
          {resolvedMeta.bismillah}
        </text>
        <text
          x={cx}
          y={margin + 160 * scale}
          textAnchor="middle"
          fill="#1B1914"
          fontSize={Math.round(cLayout.adaptiveFont.titleSize * 1.04)}
          fontWeight="800"
          className="jp-serif jp-rtl"
        >
          {resolvedMeta.posterTitle}
        </text>
        <text
          x={cx}
          y={margin + 206 * scale}
          textAnchor="middle"
          fill="#966A17"
          fontSize={cLayout.adaptiveFont.subtitleSize}
          fontWeight="700"
          className="jp-naskh jp-rtl"
        >
          {resolvedMeta.subtitle}
        </text>

        {/* Lush Natural Green Foliage Canopy Behind Golden Fruit Medallions */}
        <g>
          {cLayout.decorativeLeaves.map((lf, i) => (
            <DecorativeBotanicalLeaf
              key={i}
              x={lf.x}
              y={lf.y}
              rotationDeg={lf.rotationDeg}
              scale={lf.scale * 1.12}
              fill={
                lf.shadeIndex === 0
                  ? '#287D44'
                  : lf.shadeIndex === 1
                    ? '#359B56'
                    : '#1F6335'
              }
            />
          ))}
        </g>

        {/* Wooden Trunk + Branches */}
        <OrganicWoodenTrunk layout={cLayout} idPrefix={idPrefix} />
        <OrganicBranchesLayer edges={cLayout.edges} idPrefix={idPrefix} />

        {/* Every Individual Inside a Bright Golden Fruit / Medallion (#F6DF6B with Gold Rim) */}
        {cLayout.nodes
          .filter((n) => !n.isRoot)
          .map((item) => {
            const years = showGenerationYears ? formatNodeYears(item.node) : '';
            const r = item.isLeaf
              ? Math.max(item.nodeRadius * 1.12, item.fontSize * 1.65)
              : item.nodeRadius * 1.08;
            return (
              <g key={item.id} filter={`url(#${idPrefix}_softShadow)`}>
                {/* Small decorative green leaf sprig behind each golden fruit */}
                <path
                  d={`M ${(item.x - r * 0.4).toFixed(1)} ${(item.y - r * 0.92).toFixed(1)} Q ${item.x.toFixed(1)} ${(item.y - r * 1.48).toFixed(1)}, ${(item.x + r * 0.45).toFixed(1)} ${(item.y - r * 0.92).toFixed(1)} Z`}
                  fill="#287D44"
                  stroke="#154D27"
                  strokeWidth="1"
                />
                <circle
                  cx={item.x}
                  cy={item.y}
                  r={r}
                  fill={`url(#${idPrefix}_fruitGold)`}
                  stroke="#B5831C"
                  strokeWidth={2.2 * scale}
                />
                <circle
                  cx={item.x}
                  cy={item.y}
                  r={r * 0.87}
                  fill="none"
                  stroke="#FFFBE0"
                  strokeWidth={1.1 * scale}
                />
                <text
                  x={item.x}
                  y={item.y + (years ? -item.fontSize * 0.08 : item.fontSize * 0.32)}
                  textAnchor="middle"
                  fill="#1C1407"
                  fontSize={item.fontSize}
                  fontWeight="800"
                  className="jp-naskh jp-rtl"
                >
                  {item.node.name}
                </text>
                {years && (
                  <text
                    x={item.x}
                    y={item.y + item.fontSize * 0.82}
                    textAnchor="middle"
                    fill="#63420C"
                    fontSize={Math.max(9, Math.round(item.fontSize * 0.56))}
                    fontWeight="700"
                    className="jp-sans jp-rtl"
                  >
                    {years}
                  </text>
                )}
              </g>
            );
          })}

        {/* Two Large Vertical Cascading Royal Circular Medallions on the Trunk */}
        <ShamsaMedallion
          cx={cx}
          cy={cLayout.trunkTopY + 54 * scale}
          radius={78 * scale}
          idPrefix={idPrefix}
          variant="gold"
          titleLines={[root.name]}
          subtitle="الجد المؤسس"
          fontSize={cLayout.adaptiveFont.rootMedallionSize}
        />
        <ShamsaMedallion
          cx={cx}
          cy={cLayout.trunkTopY + 236 * scale}
          radius={68 * scale}
          idPrefix={idPrefix}
          variant="emerald"
          titleLines={[resolvedMeta.tribeOrHouseName]}
          subtitle="الجذر والقبيلة الكبرى"
          fontSize={Math.round(cLayout.adaptiveFont.rootMedallionSize * 0.86)}
        />

        {/* Bright Documentary Footnotes */}
        <HeritageEditorialBox
          x={width - margin - 26 * scale - boxW}
          y={boxY}
          width={boxW}
          height={boxH}
          title="نبذة الأسرة وحواضرها"
          body={`${resolvedMeta.historicalIntro} الحواضر: ${resolvedMeta.homelands}.`}
          fill="#FAF6EA"
          borderColor="#D4A62D"
          headerBg="#287D44"
          headerTextColor="#FFFFFF"
          bodyTextColor="#1F1A10"
          fontSize={cLayout.adaptiveFont.bodyBoxSize}
          maxLines={4}
        />
        <HeritageEditorialBox
          x={margin + 26 * scale}
          y={boxY}
          width={boxW}
          height={boxH}
          title="الإصدار والتوثيق"
          body={`${resolvedMeta.editionNumber} · ${resolvedMeta.hijriDate} · إعداد: ${resolvedMeta.preparedBy} · اعتماد: ${resolvedMeta.approvedBy}`}
          fill="#FAF6EA"
          borderColor="#D4A62D"
          headerBg="#B88720"
          headerTextColor="#FFFFFF"
          bodyTextColor="#1F1A10"
          fontSize={cLayout.adaptiveFont.bodyBoxSize}
          maxLines={4}
        />

        {resolvedMeta.showFooterWatermark && (
          <JuthoriVerificationStrip
            x={margin + 26 * scale}
            y={height - margin - 46 * scale}
            width={width - (margin + 26 * scale) * 2}
            height={40 * scale}
            bgFill="#FAF0C8"
            textColor="#2A1D06"
            borderColor="#C49328"
            verificationCode={resolvedMeta.verificationCode}
            editionLabel={resolvedMeta.editionNumber}
            dateLabel={resolvedMeta.hijriDate}
            totalNodes={cLayout.stats.totalNodes}
            fontSize={Math.round(15 * scale)}
          />
        )}
      </>
    );
  };

  // ============================================================================
  // TEMPLATE 6: ottoman_scroll — «طومار المخطوطة السلطانية والهاشمية»
  // ============================================================================
  const renderOttomanScroll = (sLayout: AxialScrollLayout) => {
    const { width, height, margin, spineX } = sLayout;
    const plumBorderW = 34;

    return (
      <>
        {/* Aged Archival Parchment (#EFE3CC) */}
        <rect width={width} height={height} fill={`url(#${idPrefix}_ottomanParchment)`} />
        <rect width={width} height={height} fill={`url(#${idPrefix}_parchmentWeave)`} />

        {/* Calm Royal Plum / Burgundy Manuscript Outer Margin (#9C7A97) */}
        <rect
          x={18}
          y={18}
          width={width - 36}
          height={height - 36}
          fill="none"
          stroke={`url(#${idPrefix}_plumMargin)`}
          strokeWidth={plumBorderW}
        />

        {/* Braided Gold Guilloche Inner Border */}
        <rect
          x={18 + plumBorderW * 0.7}
          y={18 + plumBorderW * 0.7}
          width={width - (18 + plumBorderW * 0.7) * 2}
          height={height - (18 + plumBorderW * 0.7) * 2}
          fill="none"
          stroke={`url(#${idPrefix}_braidedGold)`}
          strokeWidth={16}
        />
        <rect
          x={margin}
          y={margin}
          width={width - margin * 2}
          height={height - margin * 2}
          fill="none"
          stroke="#6A4816"
          strokeWidth={2}
        />

        {/* Royal Illuminated Ottoman Header Unwan (عنوان المخطوطة السلطانية) */}
        <g>
          <path
            d={`M ${spineX - 420} 152 Q ${spineX - 240} 98, ${spineX} 92 Q ${spineX + 240} 98, ${spineX + 420} 152 L ${spineX + 380} 214 H ${spineX - 380} Z`}
            fill={`url(#${idPrefix}_lapisShamsa)`}
            stroke={`url(#${idPrefix}_goldRoyal)`}
            strokeWidth="4"
          />
          <text
            x={spineX}
            y={156}
            textAnchor="middle"
            fill="#F9E59E"
            fontSize="28"
            fontWeight="700"
            className="jp-serif jp-rtl"
          >
            {resolvedMeta.bismillah}
          </text>
          <text
            x={spineX}
            y={198}
            textAnchor="middle"
            fill="#FAF2DC"
            fontSize="20"
            fontWeight="600"
            className="jp-naskh jp-rtl"
          >
            {wrapArabicTextLines(resolvedMeta.quranVerse, 68, 1)[0]}
          </text>
          <text
            x={spineX}
            y={284}
            textAnchor="middle"
            fill="#25180A"
            fontSize={sLayout.adaptiveFont.titleSize}
            fontWeight="800"
            className="jp-serif jp-rtl"
          >
            {resolvedMeta.posterTitle}
          </text>
          <text
            x={spineX}
            y={332}
            textAnchor="middle"
            fill="#6E4A16"
            fontSize={sLayout.adaptiveFont.subtitleSize}
            fontWeight="700"
            className="jp-naskh jp-rtl"
          >
            {`${resolvedMeta.subtitle}  ·  ${resolvedMeta.homelands}`}
          </text>
          <line
            x1={spineX - 340}
            y1={356}
            x2={spineX + 340}
            y2={356}
            stroke="#B4842B"
            strokeWidth="2.5"
          />
        </g>

        {/* Central Gilded Vertical Lineage Spine */}
        <line
          x1={spineX}
          y1={sLayout.spineStartY}
          x2={spineX}
          y2={sLayout.spineEndY}
          stroke={`url(#${idPrefix}_goldVertical)`}
          strokeWidth="12"
          strokeLinecap="round"
        />
        <line
          x1={spineX}
          y1={sLayout.spineStartY}
          x2={spineX}
          y2={sLayout.spineEndY}
          stroke="#5C3B0C"
          strokeWidth="2"
          strokeDasharray="10 6"
        />

        {/* Manuscript Ink Connectors & Ornamental Knots */}
        <g>
          {sLayout.edges.map((edge) => (
            <g key={edge.id}>
              <path
                d={edge.pathD}
                fill="none"
                stroke={edge.isSpineEdge ? '#B8872A' : '#4A3520'}
                strokeWidth={edge.strokeWidth}
                strokeLinecap="round"
              />
              {!edge.isSpineEdge && (
                <circle
                  cx={(edge.fromX + edge.toX) / 2}
                  cy={(edge.fromY + edge.toY) / 2}
                  r="3.2"
                  fill="#C49334"
                  stroke="#4A3520"
                  strokeWidth="1"
                />
              )}
            </g>
          ))}
        </g>

        {/* Flanking Teardrop Calligraphic Cartouches (طرر إجاصية مخطوطة) */}
        {sLayout.nodes.map((item) =>
          item.cartouche ? (
            <g key={`cart_${item.id}`}>
              <line
                x1={item.x}
                y1={item.y}
                x2={item.cartouche.x}
                y2={item.cartouche.y}
                stroke="#B4852D"
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
              <TeardropCartouche
                x={item.cartouche.x}
                y={item.cartouche.y}
                width={item.cartouche.width}
                height={item.cartouche.height}
                side={item.cartouche.side}
                text={item.cartouche.text}
                idPrefix={idPrefix}
              />
            </g>
          ) : null
        )}

        {/* Shamsa Spine Medallions & Calligraphic Descendant Circles */}
        {sLayout.nodes.map((item) => {
          if (item.isSpineAncestor || item.isRoot || item.isMajorSpine) {
            return (
              <ShamsaMedallion
                key={item.id}
                cx={item.x}
                cy={item.y}
                radius={item.radius}
                idPrefix={idPrefix}
                variant={
                  item.colorVariant === 'parchment' ? 'gold' : item.colorVariant
                }
                titleLines={[item.name]}
                subtitle={
                  showGenerationYears && item.yearsLabel
                    ? item.yearsLabel
                    : item.isRoot
                      ? 'العمود الجامع'
                      : undefined
                }
                fontSize={item.fontSize}
              />
            );
          }

          return (
            <g key={item.id} filter={`url(#${idPrefix}_softShadow)`}>
              <circle
                cx={item.x}
                cy={item.y}
                r={item.radius}
                fill={
                  item.colorVariant === 'gold'
                    ? `url(#${idPrefix}_goldSoft)`
                    : '#FAF2DF'
                }
                stroke="#8D611B"
                strokeWidth="2.2"
              />
              <circle
                cx={item.x}
                cy={item.y}
                r={item.radius * 0.85}
                fill="none"
                stroke="#9C7A97"
                strokeWidth="1"
              />
              <text
                x={item.x}
                y={item.y + (showGenerationYears && item.yearsLabel ? -2 : 5)}
                textAnchor="middle"
                fill="#24160A"
                fontSize={item.fontSize}
                fontWeight="700"
                className="jp-naskh jp-rtl"
              >
                {item.name}
              </text>
              {showGenerationYears && item.yearsLabel && (
                <text
                  x={item.x}
                  y={item.y + item.fontSize * 0.85}
                  textAnchor="middle"
                  fill="#6E4A1A"
                  fontSize={Math.max(9, Math.round(item.fontSize * 0.62))}
                  fontWeight="600"
                  className="jp-sans jp-rtl"
                >
                  {item.yearsLabel}
                </text>
              )}
            </g>
          );
        })}

        {/* Manuscript Colophon (حرد المتن التوثيقي) */}
        <HeritageEditorialBox
          x={width - margin - 24 - (width - margin * 2 - 72) / 2}
          y={sLayout.footerTopY}
          width={(width - margin * 2 - 72) / 2}
          height={186}
          title="حرد المتن ومقدمة الطومار"
          body={resolvedMeta.historicalIntro}
          fill="#F6EBD4"
          borderColor="#9C7A97"
          headerBg="#1E4D8C"
          headerTextColor="#FAF2DC"
          bodyTextColor="#241709"
          fontSize={sLayout.adaptiveFont.bodyBoxSize}
          maxLines={4}
        />
        <HeritageEditorialBox
          x={margin + 24}
          y={sLayout.footerTopY}
          width={(width - margin * 2 - 72) / 2}
          height={186}
          title="التصديق والمراجع والمخطوط"
          body={`${resolvedMeta.sourcesAndNotes} — إعداد: ${resolvedMeta.preparedBy} · اعتماد: ${resolvedMeta.approvedBy} (${resolvedMeta.hijriDate})`}
          fill="#F6EBD4"
          borderColor="#9C7A97"
          headerBg="#7B5C77"
          headerTextColor="#FAF2DC"
          bodyTextColor="#241709"
          fontSize={sLayout.adaptiveFont.bodyBoxSize}
          maxLines={4}
        />

        <JuthoriVerificationStrip
          x={margin + 24}
          y={height - margin - 52}
          width={width - (margin + 24) * 2}
          height={44}
          bgFill="#1E4D8C"
          textColor="#FAF2DC"
          borderColor="#D8AC4C"
          verificationCode={resolvedMeta.verificationCode}
          editionLabel={resolvedMeta.editionNumber}
          dateLabel={resolvedMeta.hijriDate}
          totalNodes={sLayout.stats.totalNodes}
          fontSize={16}
        />
      </>
    );
  };

  // ============================================================================
  // TEMPLATE 7: modern_platform — «المنظور الهيكلي الحديث لمنصة جذوري»
  // ============================================================================
  const renderModernPlatform = (gLayout: ModernGridLayout) => {
    const { width, height, margin } = gLayout;
    const cx = width / 2;
    const footerBoxW = Math.min(620, (width - margin * 2 - 80) / 2);

    return (
      <>
        {/* Clean Warm Juthori Heritage Ivory Paper */}
        <rect width={width} height={height} fill="#FAF7F2" />

        {/* Crisp Institutional Print Border */}
        <rect
          x={margin * 0.5}
          y={margin * 0.5}
          width={width - margin}
          height={height - margin}
          rx={22}
          fill="none"
          stroke="#D8C7B2"
          strokeWidth={3}
        />
        <rect
          x={margin * 0.65}
          y={margin * 0.65}
          width={width - margin * 1.3}
          height={height - margin * 1.3}
          rx={16}
          fill="none"
          stroke="#2E5239"
          strokeWidth={1.5}
          strokeOpacity="0.45"
        />

        {/* Formal Header Banner */}
        <rect
          x={margin}
          y={margin}
          width={width - margin * 2}
          height={gLayout.headerBottomY - margin}
          rx={18}
          fill="#F5F1E8"
          stroke="#D8C7B2"
          strokeWidth={1.8}
        />
        <rect
          x={margin}
          y={margin}
          width={width - margin * 2}
          height={10}
          rx={5}
          fill="#2E5239"
        />
        <text
          x={cx}
          y={margin + 54}
          textAnchor="middle"
          fill="#2E5239"
          fontSize={24}
          fontWeight="700"
          className="jp-serif jp-rtl"
        >
          {resolvedMeta.bismillah}
        </text>
        <text
          x={cx}
          y={margin + 124}
          textAnchor="middle"
          fill="#1F1F1C"
          fontSize={gLayout.adaptiveFont.titleSize}
          fontWeight="800"
          className="jp-sans jp-rtl"
        >
          {resolvedMeta.posterTitle}
        </text>
        <text
          x={cx}
          y={margin + 168}
          textAnchor="middle"
          fill="#6B5A45"
          fontSize={gLayout.adaptiveFont.subtitleSize}
          fontWeight="600"
          className="jp-sans jp-rtl"
        >
          {`${resolvedMeta.subtitle}  ·  المواطن: ${resolvedMeta.homelands}  ·  ${resolvedMeta.editionNumber}`}
        </text>

        {/* Upper Ancestors Lineage Bar (if present) */}
        {resolvedMeta.cleanAncestors.length > 0 && (
          <g>
            <rect
              x={margin}
              y={gLayout.ancestorsStripY}
              width={width - margin * 2}
              height={62}
              rx={12}
              fill="#EDF5F0"
              stroke="#2E5239"
              strokeOpacity="0.35"
              strokeWidth={1.5}
            />
            <text
              x={cx}
              y={gLayout.ancestorsStripY + 39}
              textAnchor="middle"
              fill="#21402B"
              fontSize={21}
              fontWeight="700"
              className="jp-naskh jp-rtl"
            >
              {`سلسلة الأجداد العليا: ${resolvedMeta.fullLineageBar}`}
            </text>
          </g>
        )}

        {/* Orthogonal Rounded Tree Connectors */}
        <g>
          {gLayout.edges.map((edge) => {
            const genStyle =
              MODERN_GENERATION_PALETTE[
                edge.generationIndex % MODERN_GENERATION_PALETTE.length
              ];
            return (
              <path
                key={edge.id}
                d={edge.pathD}
                fill="none"
                stroke={genStyle.border}
                strokeOpacity="0.65"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          })}
        </g>

        {/* Structured Platform Member Cards with Generation Colors & Verification Badges */}
        {gLayout.nodes.map((item) => {
          const palette =
            MODERN_GENERATION_PALETTE[
              item.generationIndex % MODERN_GENERATION_PALETTE.length
            ];
          const cardX = item.x - item.width / 2;
          const cardY = item.y;
          const years = showGenerationYears ? formatNodeYears(item.node) : '';
          const deceasedMark =
            showDeceasedMarkers && item.node.isDeceased ? 'رحمه الله' : '';
          const subLine = [item.node.title, years, deceasedMark]
            .filter(Boolean)
            .join(' · ');

          return (
            <g key={item.id} filter={`url(#${idPrefix}_softShadow)`}>
              <rect
                x={cardX}
                y={cardY}
                width={item.width}
                height={item.height}
                rx={12}
                fill="#FFFFFF"
                stroke={palette.border}
                strokeWidth={item.isRoot ? 2.8 : 1.6}
              />
              {/* Generation Accent Top Bar */}
              <path
                d={`M ${cardX + 12} ${cardY} H ${cardX + item.width - 12} Q ${cardX + item.width} ${cardY} ${cardX + item.width} ${cardY + 12} V ${cardY + 11} H ${cardX} V ${cardY + 12} Q ${cardX} ${cardY} ${cardX + 12} ${cardY} Z`}
                fill={palette.band}
              />
              {/* Generation Tag Micro-Label */}
              <text
                x={cardX + item.width - 12}
                y={cardY + 28}
                textAnchor="end"
                fill={palette.badgeText}
                fontSize={Math.max(10, Math.round(item.fontSize * 0.56))}
                fontWeight="700"
                className="jp-sans jp-rtl"
              >
                {item.isRoot
                  ? 'الجد الجامع'
                  : `الجيل ${item.generationIndex + 1}`}
              </text>
              {/* Verified Dot / Seal Indicator */}
              {item.node.badge && (
                <text
                  x={cardX + 12}
                  y={cardY + 28}
                  textAnchor="start"
                  fill="#9A6B2F"
                  fontSize={Math.max(10, Math.round(item.fontSize * 0.54))}
                  fontWeight="700"
                  className="jp-sans jp-rtl"
                >
                  {`✓ ${item.node.badge}`}
                </text>
              )}
              {/* Individual Name */}
              <text
                x={item.x}
                y={cardY + item.height * (subLine ? 0.61 : 0.68)}
                textAnchor="middle"
                fill="#1F1F1C"
                fontSize={item.fontSize}
                fontWeight="800"
                className="jp-sans jp-rtl"
              >
                {item.node.name}
              </text>
              {/* Title / Years */}
              {subLine && (
                <text
                  x={item.x}
                  y={cardY + item.height * 0.86}
                  textAnchor="middle"
                  fill="#6E6458"
                  fontSize={Math.max(10, Math.round(item.fontSize * 0.6))}
                  fontWeight="600"
                  className="jp-sans jp-rtl"
                >
                  {subLine.length > 26 ? `${subLine.slice(0, 25)}…` : subLine}
                </text>
              )}
            </g>
          );
        })}

        {/* Bottom Accreditation Box & Platform Imprint */}
        <HeritageEditorialBox
          x={width - margin - footerBoxW}
          y={gLayout.footerTopY}
          width={footerBoxW}
          height={156}
          title="ملخص التوثيق والمرجعية"
          body={`${resolvedMeta.historicalIntro} المصادر: ${resolvedMeta.sourcesAndNotes}`}
          fill="#FFFFFF"
          borderColor="#D8C7B2"
          headerBg="#2E5239"
          headerTextColor="#FAF7F2"
          bodyTextColor="#1F1F1C"
          fontSize={gLayout.adaptiveFont.bodyBoxSize}
          maxLines={3}
        />
        <HeritageEditorialBox
          x={margin}
          y={gLayout.footerTopY}
          width={footerBoxW}
          height={156}
          title="صندوق الاعتماد والإصدار الرسمي"
          body={`إعداد: ${resolvedMeta.preparedBy} · اعتماد: ${resolvedMeta.approvedBy} · الإصدار: ${resolvedMeta.editionNumber} (${resolvedMeta.hijriDate} / ${resolvedMeta.gregorianDate})`}
          fill="#FFFFFF"
          borderColor="#D8C7B2"
          headerBg="#9A6B2F"
          headerTextColor="#FAF7F2"
          bodyTextColor="#1F1F1C"
          fontSize={gLayout.adaptiveFont.bodyBoxSize}
          maxLines={3}
        />

        <JuthoriVerificationStrip
          x={margin}
          y={height - margin - 50}
          width={width - margin * 2}
          height={44}
          bgFill="#2E5239"
          textColor="#FAF7F2"
          borderColor="#9A6B2F"
          verificationCode={resolvedMeta.verificationCode}
          editionLabel={resolvedMeta.editionNumber}
          dateLabel={resolvedMeta.hijriDate}
          totalNodes={gLayout.stats.totalNodes}
          fontSize={16}
        />
      </>
    );
  };

  return (
    <svg
      ref={combinedRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      width="100%"
      height="100%"
      role="img"
      aria-label={resolvedMeta.posterTitle}
      className={className}
      data-poster-template={template}
      data-poster-nodes={layout.stats.totalNodes}
    >
      <HeritagePosterSvgDefs
        idPrefix={idPrefix}
        hadithArcPathD={
          layout.mode === 'canopy' ? layout.hadithArcPathD : undefined
        }
      />

      {layout.mode === 'canopy' &&
        template === 'diwani_gold' &&
        renderDiwaniGold(layout)}
      {layout.mode === 'canopy' &&
        template === 'classic_emerald' &&
        renderClassicEmerald(layout)}
      {layout.mode === 'canopy' &&
        template === 'tribal_grand' &&
        renderTribalGrand(layout)}
      {layout.mode === 'canopy' &&
        template === 'najdi_documentary' &&
        renderNajdiDocumentary(layout)}
      {layout.mode === 'canopy' &&
        template === 'fruitful_medallions' &&
        renderFruitfulMedallions(layout)}
      {layout.mode === 'axial_scroll' && renderOttomanScroll(layout)}
      {layout.mode === 'modern_grid' && renderModernPlatform(layout)}

      {/* Render Custom Uploaded Family Seal across non-tribal templates when user uploads an emblem */}
      {resolvedMeta.customSealDataUrl && template !== 'tribal_grand' && (
        <OfficialCircularSeal
          cx={layout.margin + 96 * scale}
          cy={layout.height - layout.margin - 142 * scale}
          radius={58 * scale}
          idPrefix={idPrefix}
          sealTitle={resolvedMeta.sealTitle}
          customSealDataUrl={resolvedMeta.customSealDataUrl}
        />
      )}

      {/* Keep showTitles wired cleanly as a live data attribute for accessibility / diagnostics */}
      <metadata>{`titles:${showTitles ? 'on' : 'off'}`}</metadata>

      {/* Preview-Only Multi-Sheet Tiling Cut-Line & Coordinate Overlay (Stripped on Export) */}
      {tilingOverlay && (tilingOverlay.cols > 1 || tilingOverlay.rows > 1) && (
        <g data-preview-overlay="true" pointerEvents="none">
          {Array.from({ length: tilingOverlay.cols - 1 }).map((_, idx) => {
            const x = ((idx + 1) * layout.width) / tilingOverlay.cols;
            return (
              <line
                key={`vcut_${idx}`}
                x1={x}
                y1={0}
                x2={x}
                y2={layout.height}
                stroke="#D97757"
                strokeWidth={Math.max(3, 5 * scale)}
                strokeDasharray={`${18 * scale} ${12 * scale}`}
              />
            );
          })}
          {Array.from({ length: tilingOverlay.rows - 1 }).map((_, idx) => {
            const y = ((idx + 1) * layout.height) / tilingOverlay.rows;
            return (
              <line
                key={`hcut_${idx}`}
                x1={0}
                y1={y}
                x2={layout.width}
                y2={y}
                stroke="#D97757"
                strokeWidth={Math.max(3, 5 * scale)}
                strokeDasharray={`${18 * scale} ${12 * scale}`}
              />
            );
          })}
          {Array.from({ length: tilingOverlay.rows }).map((_, r) =>
            Array.from({ length: tilingOverlay.cols }).map((__, c) => {
              const cellW = layout.width / tilingOverlay.cols;
              const cellH = layout.height / tilingOverlay.rows;
              const badgeX = c * cellW + cellW / 2;
              const badgeY = r * cellH + cellH / 2;
              const rowLetter = 'ABCDEFGHIJ'[r] || String(r + 1);
              const label = `${rowLetter}${c + 1}`;
              const bw = 98 * scale;
              const bh = 54 * scale;
              return (
                <g key={`tile_badge_${r}_${c}`}>
                  <rect
                    x={badgeX - bw / 2}
                    y={badgeY - bh / 2}
                    width={bw}
                    height={bh}
                    rx={14 * scale}
                    fill="#FAF7F2"
                    fillOpacity="0.92"
                    stroke="#D97757"
                    strokeWidth={3 * scale}
                  />
                  <text
                    x={badgeX}
                    y={badgeY + 11 * scale}
                    textAnchor="middle"
                    fill="#B34726"
                    fontSize={Math.round(30 * scale)}
                    fontWeight="800"
                    fontFamily="'IBM Plex Mono', monospace"
                  >
                    {label}
                  </text>
                </g>
              );
            })
          )}
        </g>
      )}
    </svg>
  );
});

export default HeritageTreePosterRenderer;
