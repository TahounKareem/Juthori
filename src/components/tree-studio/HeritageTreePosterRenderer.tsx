import React, { forwardRef, useId, useMemo } from 'react';
import {
  AxialScrollLayout,
  CanopyPosterLayout,
  HERITAGE_POSTER_TEMPLATES,
  ModernGridLayout,
  PosterDocumentMetadata,
  PosterTemplateId,
  PosterTreeNode,
  PosterTreeStats,
  PosterTrunkStation,
  TaperedBranchEdge,
  computeHeritagePosterLayout,
  formatNodeYears,
  wrapArabicTextLines,
} from './treePosterLayoutEngine';
import {
  BoundedHeritageBox,
  CenteredPearLineageCartouche,
  CenteredSultanicTurra,
  HeritagePosterSvgDefs,
  JuthoriVerificationStrip,
  OfficialCircularSeal,
  PointedLeafNode,
  RoyalContinuousNasabFrieze,
  RoyalDiwaniCrownArch,
  RoyalSultanicNasabCartouche,
  ShamsaMedallion,
  SmartBoundedCenterText,
  SubtleArabesqueCrestHalo,
  TeardropCartouche,
  VerifiedLineageGapBadge,
  fitArabicFontSize,
} from './heritageSvgOrnaments';

export { HERITAGE_POSTER_TEMPLATES };
export type { PosterDocumentMetadata, PosterTemplateId, PosterTreeNode, PosterTrunkStation };

export interface HeritageTreePosterRendererProps {
  template: PosterTemplateId;
  root: PosterTreeNode;
  rootAncestorsChain?: string[];
  /** Authorized trunk stations (MAX 5, zero locked names), ordered closest-to-family -> oldest root */
  trunkStations?: PosterTrunkStation[];
  /** Authorized upper structural cards for Template 7 (`modern_platform`), ordered oldest/top -> closest/bottom */
  modernUpperStationsTopDown?: PosterTrunkStation[];
  /** Continuous archival Nasab narrative for the Royal Frieze / Ottoman top cartouche */
  royalNasabFriezeText?: string | null;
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
  ancestors: string[],
  stats?: PosterTreeStats
) {
  const cleanAncestors = ancestors.map((a) => a.trim()).filter(Boolean);
  const fullLineageBar =
    meta.safeLineageRibbonText?.trim() ||
    (cleanAncestors.length > 0
      ? [root.name, ...cleanAncestors].join(' بن ')
      : `ذرية ${root.name}`);

  const totalMembers = stats?.totalNodes ?? 1;
  const generationsCount = (stats?.maxDepth ?? 0) + 1;
  const genWord =
    generationsCount === 1
      ? 'جيل'
      : generationsCount === 2
        ? 'جيلين'
        : generationsCount <= 10
          ? 'أجيال'
          : 'جيلاً';
  const resolvedPosterTitle = meta.posterTitle?.trim() || `مشجرة أسرة ${root.name}`;
  const homelands = meta.homelands?.trim() || 'الجزيرة العربية والوطن العربي';
  const editionNumber = meta.editionNumber?.trim() || 'الإصدار التوثيقي الأول';
  const hijriDate = meta.hijriDate?.trim() || '١٤٤٧ هـ';
  const gregorianDate = meta.gregorianDate?.trim() || '٢٠٢٦ م';
  const verificationCode = meta.verificationCode?.trim() || 'JUTHORI-CERT-2026';

  const hasCustomIntro = Boolean(meta.historicalIntro?.trim());
  const hasCustomSources = Boolean(meta.sourcesAndNotes?.trim());

  const autoIntro = `مشجرة توثيقية لـ ${resolvedPosterTitle} — توثق السلسلة النسبية المسجلة (${totalMembers} فرداً عبر ${generationsCount} ${genWord}) والمحفوظة رقمياً عبر منصة جذوري للأنساب في ${homelands}.`;
  const autoSources = `مشجرة موثقة رقمياً عبر منصة جذوري للأنساب — ${editionNumber} بتاريخ ${hijriDate} (${gregorianDate}) — رمز التحقق: ${verificationCode}.`;

  const approvedFullLabel =
    meta.approverRole?.trim() &&
    meta.approvedBy?.trim() &&
    !meta.approvedBy.trim().includes(meta.approverRole.trim())
      ? `${meta.approverRole.trim()}: ${meta.approvedBy.trim()}`
      : meta.approvedBy?.trim() || 'عميد الأسرة ولجنة الأنساب';

  return {
    posterTitle: resolvedPosterTitle,
    subtitle: meta.subtitle?.trim() || `تفرعات وذرية ${root.name}`,
    tribeOrHouseName:
      meta.tribeOrHouseName?.trim() ||
      cleanAncestors[cleanAncestors.length - 1] ||
      root.name,
    bismillah: meta.bismillah?.trim() || DEFAULT_BISMILLAH,
    quranVerse: meta.quranVerse?.trim() || DEFAULT_QURAN_VERSE,
    hadithText: meta.hadithText?.trim() || DEFAULT_HADITH,
    homelands,
    hasCustomIntro,
    hasCustomSources,
    historicalIntro: hasCustomIntro ? meta.historicalIntro!.trim() : autoIntro,
    sourcesAndNotes: hasCustomSources ? meta.sourcesAndNotes!.trim() : autoSources,
    preparedBy: meta.preparedBy?.trim() || 'لجنة الجمع والتوثيق الأسري',
    reviewedBy: meta.reviewedBy?.trim() || 'لجنة التدقيق والمراجعة — منصة جذوري',
    approverRole: meta.approverRole?.trim() || 'عميد الأسرة',
    approvedBy: meta.approvedBy?.trim() || 'عميد الأسرة ولجنة الأنساب',
    approvedFullLabel,
    editionNumber,
    hijriDate,
    gregorianDate,
    verificationCode,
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
          strokeOpacity={useGoldenTint ? 0.34 : 0.42}
          strokeWidth={2.4}
          strokeLinecap="round"
        />
      ))}
    </g>
  );
};

/**
 * Shared Sculpted Tapered Wooden Limbs renderer (filled tapered Bezier ribbons with warm bark texture)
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
              strokeWidth={isGoldenBough ? 1.6 : 0.9}
              strokeLinejoin="round"
            />
            <path
              d={edge.highlightPathD}
              fill="none"
              stroke={isGoldenBough ? '#FFF1B8' : '#B58352'}
              strokeOpacity={isGoldenBough ? 0.52 : 0.3}
              strokeWidth={Math.max(1.2, edge.startThickness * 0.12)}
              strokeLinecap="round"
            />
            {edge.startThickness > 16 && (
              <path
                d={edge.barkRidgePathD}
                fill="none"
                stroke={isGoldenBough ? '#6E470C' : '#251206'}
                strokeOpacity="0.28"
                strokeWidth={Math.max(1, edge.startThickness * 0.08)}
                strokeLinecap="round"
              />
            )}
          </g>
        );
      })}
    </g>
  );
};

/**
 * Shared Authorized Trunk Stations Renderer (MAX 5 dignified root milestones + verified-gap badges)
 * Guarantees every authorized root station (`سمالوس`, `الغيار`, `يوسف الهمداني`, etc.) and any
 * folded locked gap (`⋯ اتصال نسبي موثق ⋯`) renders cleanly & legibly across ALL 5 Canopy templates!
 */
const TrunkStationsLayer: React.FC<{
  layout: CanopyPosterLayout;
  template: PosterTemplateId;
  idPrefix: string;
  scale: number;
}> = ({ layout, template, idPrefix, scale }) => {
  if (layout.trunkAncestorSlots.length === 0) return null;

  return (
    <g>
      {layout.trunkAncestorSlots.map((slot, idx) => {
        if (slot.kind === 'verified_gap') {
          const gapW = Math.min(Math.max(slot.maxWidth * 1.06, 178 * scale), 218 * scale);
          const gapH = Math.max(30 * scale, slot.fontSize * 1.72);
          return (
            <VerifiedLineageGapBadge
              key={slot.id}
              cx={slot.x}
              cy={slot.y}
              width={gapW}
              height={gapH}
              text={slot.name}
              fill={template === 'fruitful_medallions' ? '#FFFCEB' : '#FAF2DF'}
              borderColor={template === 'classic_emerald' ? '#217A3C' : '#C59B43'}
              textColor="#5D3A0D"
              fontSize={Math.max(12, Math.round(slot.fontSize * 0.88))}
            />
          );
        }

        const plaqueW = Math.min(Math.max(slot.maxWidth * 1.12, 148 * scale), 206 * scale);
        const plaqueH = Math.max(32 * scale, slot.fontSize * 1.78);
        const fitted = fitArabicFontSize(
          slot.name,
          slot.fontSize,
          plaqueW - 22 * scale,
          11,
          0.54
        );

        let fill = '#2A1708';
        let stroke = '#DFB252';
        let textColor = '#FCE8A6';
        let innerStroke: string | null = null;

        if (template === 'diwani_gold') {
          const isGold = idx % 2 === 0;
          fill = isGold ? `url(#${idPrefix}_goldSoft)` : '#1F1B16';
          stroke = isGold ? '#6F4B10' : '#DFB252';
          textColor = isGold ? '#1C1408' : '#F8E3A0';
        } else if (template === 'classic_emerald') {
          const isTribe = slot.tier === 'tribe';
          fill = isTribe ? '#1A5E30' : '#2E1A0B';
          stroke = '#E2B756';
          textColor = isTribe ? '#FFFFFF' : '#F9E39D';
        } else if (template === 'tribal_grand') {
          fill = slot.tier === 'tribe' ? '#1D5B3B' : '#321D0B';
          stroke = '#DFB252';
          textColor = '#FDF2CE';
        } else if (template === 'najdi_documentary') {
          fill = slot.tier === 'tribe' ? '#266A3E' : '#4E2E14';
          stroke = '#E5C073';
          textColor = '#FAF0D7';
        } else if (template === 'fruitful_medallions') {
          const isTribe = slot.tier === 'tribe';
          fill = isTribe ? `url(#${idPrefix}_fruitGold)` : '#1E6B3A';
          stroke = isTribe ? '#9E6E14' : '#F6DF6B';
          textColor = isTribe ? '#1E1406' : '#FFFBE6';
          innerStroke = isTribe ? '#FFFBE0' : '#D4A62D';
        }

        const innerW = Math.max(40, plaqueW - 16 * scale);

        return (
          <g key={slot.id} filter={`url(#${idPrefix}_softShadow)`}>
            <rect
              x={slot.x - plaqueW / 2}
              y={slot.y - plaqueH / 2}
              width={plaqueW}
              height={plaqueH}
              rx={plaqueH / 2}
              fill={fill}
              stroke={stroke}
              strokeWidth={1.9 * scale}
            />
            {innerStroke && (
              <rect
                x={slot.x - plaqueW / 2 + 3.2 * scale}
                y={slot.y - plaqueH / 2 + 3.2 * scale}
                width={plaqueW - 6.4 * scale}
                height={plaqueH - 6.4 * scale}
                rx={(plaqueH - 6.4 * scale) / 2}
                fill="none"
                stroke={innerStroke}
                strokeWidth={0.9 * scale}
                strokeOpacity="0.7"
              />
            )}
            <svg
              x={slot.x - innerW / 2}
              y={slot.y - plaqueH / 2}
              width={innerW}
              height={plaqueH}
              overflow="hidden"
            >
              <text
                x={innerW / 2}
                y={plaqueH / 2}
                direction="rtl"
                unicodeBidi="embed"
                textAnchor="middle"
                dominantBaseline="central"
                fill={textColor}
                fontSize={fitted}
                fontWeight="800"
                className="jp-serif jp-rtl"
              >
                {slot.name}
              </text>
            </svg>
          </g>
        );
      })}
    </g>
  );
};

/**
 * Ornate Family / House Crest Shield placed on the center/base of the wooden trunk for sparse/linear trees
 * so the family surname (آل ...) anchors the trunk proudly beneath the Crown Medallion.
 */
const OrnateTrunkHouseShield: React.FC<{
  cx: number;
  topY: number;
  scale: number;
  idPrefix: string;
  houseName: string;
  label?: string;
  fillPrimary?: string;
  accentText?: string;
}> = ({
  cx,
  topY,
  scale,
  idPrefix,
  houseName,
  label = 'دوحة وبيت',
  fillPrimary = '#1F6F5C',
  accentText = '#F9E59E',
}) => {
  const displayHouse = houseName.startsWith('آل ') || houseName.startsWith('أسرة ') || houseName.startsWith('عائلة ')
    ? houseName
    : `آل ${houseName}`;
  const shieldW = 148 * scale;
  const shieldH = 114 * scale;
  const hw = shieldW / 2;
  const fittedHouse = fitArabicFontSize(displayHouse, Math.round(24 * scale), shieldW - 28 * scale, 12, 0.56);

  return (
    <g filter={`url(#${idPrefix}_softShadow)`}>
      <path
        d={[
          `M ${(cx - hw).toFixed(1)} ${topY.toFixed(1)}`,
          `H ${(cx + hw).toFixed(1)}`,
          `V ${(topY + shieldH * 0.54).toFixed(1)}`,
          `C ${(cx + hw).toFixed(1)} ${(topY + shieldH * 0.88).toFixed(1)}, ${cx.toFixed(1)} ${(topY + shieldH).toFixed(1)}, ${cx.toFixed(1)} ${(topY + shieldH * 1.05).toFixed(1)}`,
          `C ${cx.toFixed(1)} ${(topY + shieldH).toFixed(1)}, ${(cx - hw).toFixed(1)} ${(topY + shieldH * 0.88).toFixed(1)}, ${(cx - hw).toFixed(1)} ${(topY + shieldH * 0.54).toFixed(1)}`,
          'Z',
        ].join(' ')}
        fill={`url(#${idPrefix}_goldRoyal)`}
        stroke="#4F3009"
        strokeWidth={2.4 * scale}
      />
      <path
        d={[
          `M ${(cx - hw + 11 * scale).toFixed(1)} ${(topY + 10 * scale).toFixed(1)}`,
          `H ${(cx + hw - 11 * scale).toFixed(1)}`,
          `V ${(topY + shieldH * 0.52).toFixed(1)}`,
          `C ${(cx + hw - 11 * scale).toFixed(1)} ${(topY + shieldH * 0.78).toFixed(1)}, ${cx.toFixed(1)} ${(topY + shieldH * 0.91).toFixed(1)}, ${cx.toFixed(1)} ${(topY + shieldH * 0.95).toFixed(1)}`,
          `C ${cx.toFixed(1)} ${(topY + shieldH * 0.91).toFixed(1)}, ${(cx - hw + 11 * scale).toFixed(1)} ${(topY + shieldH * 0.78).toFixed(1)}, ${(cx - hw + 11 * scale).toFixed(1)} ${(topY + shieldH * 0.52).toFixed(1)}`,
          'Z',
        ].join(' ')}
        fill={fillPrimary}
        stroke="#FCE8A8"
        strokeWidth={1.4 * scale}
      />
      <svg
        x={cx - hw + 14 * scale}
        y={topY + 14 * scale}
        width={shieldW - 28 * scale}
        height={shieldH * 0.76}
        overflow="hidden"
      >
        <text
          x={(shieldW - 28 * scale) / 2}
          y={shieldH * 0.2}
          direction="rtl"
          unicodeBidi="embed"
          textAnchor="middle"
          dominantBaseline="central"
          fill={accentText}
          fontSize={Math.round(14 * scale)}
          fontWeight="700"
          className="jp-sans jp-rtl"
        >
          {label}
        </text>
        <text
          x={(shieldW - 28 * scale) / 2}
          y={shieldH * 0.54}
          direction="rtl"
          unicodeBidi="embed"
          textAnchor="middle"
          dominantBaseline="central"
          fill="#FFFFFF"
          fontSize={fittedHouse}
          fontWeight="800"
          className="jp-serif jp-rtl"
        >
          {displayHouse}
        </text>
      </svg>
    </g>
  );
};

/**
 * Shared Single-Line Absorbed Ancestors Medallions rendered cleanly along the wooden trunk
 */
const AbsorbedTrunkMedallionsLayer: React.FC<{
  layout: CanopyPosterLayout;
  idPrefix: string;
  variant: 'gold' | 'lapis' | 'emerald' | 'cream' | 'bronze';
  showYears: boolean;
}> = ({ layout, idPrefix, variant, showYears }) => {
  if (layout.absorbedTrunkNodes.length === 0) return null;
  return (
    <g>
      {layout.absorbedTrunkNodes.map((slot) => (
        <ShamsaMedallion
          key={slot.id}
          cx={slot.x}
          cy={slot.y}
          radius={slot.radius}
          idPrefix={idPrefix}
          variant={variant}
          titleLines={[slot.node.name]}
          subtitle={showYears && slot.yearsLabel ? slot.yearsLabel : slot.roleLabel}
          fontSize={slot.fontSize}
        />
      ))}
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
    trunkStations,
    modernUpperStationsTopDown,
    royalNasabFriezeText,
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

  const cleanAncestors = useMemo(
    () => rootAncestorsChain.map((a) => a.trim()).filter(Boolean),
    [rootAncestorsChain]
  );

  const resolvedFriezeText =
    royalNasabFriezeText !== undefined
      ? royalNasabFriezeText
      : metadata.royalNasabFriezeText ?? null;

  const layout = useMemo(
    () =>
      computeHeritagePosterLayout(template, root, cleanAncestors, {
        trunkStations,
        modernUpperStationsTopDown,
        royalNasabFriezeText: resolvedFriezeText,
      }),
    [
      template,
      root,
      cleanAncestors,
      trunkStations,
      modernUpperStationsTopDown,
      resolvedFriezeText,
    ]
  );

  const resolvedMeta = useMemo(
    () => resolveMetadata(metadata, root, cleanAncestors, layout.stats),
    [metadata, root, cleanAncestors, layout.stats]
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
    const { width, height, margin, canopyCenterX, crownRootNode } = cLayout;
    const cx = canopyCenterX;

    const sideBoxW = Math.round(width * 0.34);
    const sideBoxH = Math.round(212 * scale);
    const subCardH = Math.round(92 * scale);
    const boxY = cLayout.footerTopY - 12 * scale;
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
          topY={margin * 1.02}
          scale={scale}
          idPrefix={idPrefix}
          quranVerse={resolvedMeta.quranVerse}
        />

        {/* Grand Arabic Poster Title & Subtitle */}
        <SmartBoundedCenterText
          idPrefix={idPrefix}
          clipKey="diwani_title"
          cx={cx}
          cy={margin * 1.02 + 206 * scale}
          maxWidth={width - margin * 3}
          text={resolvedMeta.posterTitle}
          fontSize={cLayout.adaptiveFont.titleSize}
          fill="#22170A"
          fontWeight="700"
          className="jp-serif jp-rtl"
        />
        <SmartBoundedCenterText
          idPrefix={idPrefix}
          clipKey="diwani_sub"
          cx={cx}
          cy={margin * 1.02 + 258 * scale}
          maxWidth={width - margin * 3.2}
          text={resolvedMeta.subtitle}
          fontSize={cLayout.adaptiveFont.subtitleSize}
          fill="#8E621A"
          fontWeight="700"
          className="jp-naskh jp-rtl"
        />

        {/* Wide Majestic Hadith Arc (65% Poster Width) directly crowning the canopy dome */}
        <text
          direction="rtl"
          unicodeBidi="embed"
          fill="#5B3F12"
          fontSize={fitArabicFontSize(
            resolvedMeta.hadithText,
            Math.round(21 * scale),
            width * 0.63,
            Math.round(13 * scale),
            0.5
          )}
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

        {/* Subtle Non-Botanical Arabesque Crest Halo for Compact Founding Trees (ZERO empty leaves!) */}
        {cLayout.crestHalo && (
          <SubtleArabesqueCrestHalo
            cx={cLayout.crestHalo.cx}
            cy={cLayout.crestHalo.cy}
            outerRadius={cLayout.crestHalo.outerRadius}
            innerRadius={cLayout.crestHalo.innerRadius}
            primaryColor="#C69738"
            accentColor="#1F6F5C"
            scale={scale}
          />
        )}

        {/* Sculpted Wooden Trunk + 100% Real Lineage Wooden Limbs (Zero Phantom Branches / Zero Empty Leaves) */}
        <OrganicWoodenTrunk layout={cLayout} idPrefix={idPrefix} />
        <OrganicBranchesLayer edges={cLayout.edges} idPrefix={idPrefix} />

        {/* Authorized Root Stations & Verified-Gap Badges along the Trunk (MAX 5 stations) */}
        <TrunkStationsLayer
          layout={cLayout}
          template="diwani_gold"
          idPrefix={idPrefix}
          scale={scale}
        />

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

            const rx = item.nodeRadius * 1.22;
            const ry = item.nodeRadius * 0.82;
            const fittedName = fitArabicFontSize(
              item.node.name,
              item.fontSize,
              rx * 1.75,
              11,
              0.55
            );
            return (
              <g key={item.id} filter={`url(#${idPrefix}_softShadow)`}>
                <ellipse
                  cx={item.x}
                  cy={item.y}
                  rx={rx}
                  ry={ry}
                  fill={`url(#${idPrefix}_yellowParent)`}
                  stroke="#7D5413"
                  strokeWidth={2 * scale}
                />
                <ellipse
                  cx={item.x}
                  cy={item.y}
                  rx={rx * 0.88}
                  ry={ry * 0.82}
                  fill="none"
                  stroke="#FFF6CE"
                  strokeWidth={0.9 * scale}
                />
                <text
                  x={item.x}
                  y={item.y + (years ? -fittedName * 0.3 : 0)}
                  direction="rtl"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#1C1408"
                  fontSize={fittedName}
                  fontWeight="700"
                  className="jp-naskh jp-rtl"
                >
                  {item.node.name}
                </text>
                {years && (
                  <text
                    x={item.x}
                    y={item.y + fittedName * 0.56}
                    direction="rtl"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#54380C"
                    fontSize={Math.max(9, Math.round(fittedName * 0.56))}
                    fontWeight="600"
                    className="jp-sans jp-rtl"
                  >
                    {years}
                  </text>
                )}
              </g>
            );
          })}

        {/* Absorbed Single-Line Ancestors or Ornate Family Shield on Trunk + Grand Crown Patriarch Medallion at Fork */}
        <AbsorbedTrunkMedallionsLayer
          layout={cLayout}
          idPrefix={idPrefix}
          variant="emerald"
          showYears={showGenerationYears}
        />
        {cLayout.isSparseOrLinear &&
          cLayout.absorbedTrunkNodes.length === 0 &&
          cLayout.trunkAncestorSlots.length === 0 && (
            <OrnateTrunkHouseShield
              cx={cx}
              topY={Math.min(
                crownRootNode.y + crownRootNode.nodeRadius + 24 * scale,
                cLayout.trunkBaseY - 128 * scale
              )}
              scale={scale}
              idPrefix={idPrefix}
              houseName={resolvedMeta.tribeOrHouseName}
              fillPrimary="#1F6F5C"
            />
          )}
        <ShamsaMedallion
          cx={crownRootNode.x}
          cy={crownRootNode.y}
          radius={crownRootNode.nodeRadius}
          idPrefix={idPrefix}
          variant="gold"
          titleLines={[crownRootNode.node.name]}
          subtitle={
            cLayout.absorbedTrunkNodes.length > 0
              ? 'تاج التفرع والذرية'
              : 'الجد الجامع'
          }
          fontSize={cLayout.adaptiveFont.rootMedallionSize}
        />

        {/* Bottom Right & Left Bronze-Parchment Documentary Panels (Hard-Clipped Nested SVG BoundedHeritageBox) */}
        <BoundedHeritageBox
          idPrefix={idPrefix}
          boxKey="diwani_intro"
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
          maxLines={6}
        />
        <BoundedHeritageBox
          idPrefix={idPrefix}
          boxKey="diwani_sources"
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
          maxLines={6}
        />

        {/* Lower Cards: Preparation & Review (Right) + Edition & Hijri Date (Left) */}
        <BoundedHeritageBox
          idPrefix={idPrefix}
          boxKey="diwani_prep"
          x={rightBoxX}
          y={boxY + sideBoxH + 14 * scale}
          width={sideBoxW}
          height={subCardH}
          title="إعداد ومراجعة واعتماد"
          body={`إعداد: ${resolvedMeta.preparedBy} · مراجعة: ${resolvedMeta.reviewedBy} · ${resolvedMeta.approvedFullLabel}`}
          fill="#FAF4E6"
          borderColor="#B38433"
          headerBg="#1F6F5C"
          headerTextColor="#FAF6EC"
          bodyTextColor="#24180B"
          fontSize={Math.round(cLayout.adaptiveFont.bodyBoxSize * 0.9)}
          maxLines={2}
        />
        <BoundedHeritageBox
          idPrefix={idPrefix}
          boxKey="diwani_ed"
          x={leftBoxX}
          y={boxY + sideBoxH + 14 * scale}
          width={sideBoxW}
          height={subCardH}
          title="رقم الإصدار والتاريخ الهجري"
          body={`${resolvedMeta.editionNumber} · ${resolvedMeta.hijriDate} (${resolvedMeta.gregorianDate}) · ${resolvedMeta.verificationCode}`}
          fill="#FAF4E6"
          borderColor="#B38433"
          headerBg="#1F6F5C"
          headerTextColor="#FAF6EC"
          bodyTextColor="#24180B"
          fontSize={Math.round(cLayout.adaptiveFont.bodyBoxSize * 0.9)}
          maxLines={2}
        />

        {/* Optional Museum-Grade Royal Continuous Nasab Frieze (Full Adam / >5 Unlocked Stations) */}
        {cLayout.nasabFriezeBand && (
          <RoyalContinuousNasabFrieze
            x={cLayout.nasabFriezeBand.x}
            y={cLayout.nasabFriezeBand.y}
            width={cLayout.nasabFriezeBand.width}
            height={cLayout.nasabFriezeBand.height}
            text={cLayout.nasabFriezeBand.text}
            bgFill="#FAF2DC"
            headerBg="#1F6F5C"
            borderColor="#C69738"
            textColor="#241709"
            titleColor="#FAF2DC"
            scale={scale}
          />
        )}

        {/* Base Ribbon: Verification Strip when Royal Frieze is active, else Safe Lineage Ribbon */}
        {cLayout.nasabFriezeBand ? (
          <JuthoriVerificationStrip
            idPrefix={idPrefix}
            x={margin + 24 * scale}
            y={height - margin - 48 * scale}
            width={width - (margin + 24 * scale) * 2}
            height={42 * scale}
            bgFill="#1F6F5C"
            textColor="#FAF2DA"
            borderColor="#C69738"
            verificationCode={resolvedMeta.verificationCode}
            editionLabel={resolvedMeta.editionNumber}
            dateLabel={resolvedMeta.hijriDate}
            totalNodes={cLayout.stats.totalNodes}
            fontSize={Math.round(15 * scale)}
          />
        ) : (
          <g>
            <rect
              x={margin + 24 * scale}
              y={height - margin - 62 * scale}
              width={width - (margin + 24 * scale) * 2}
              height={50 * scale}
              rx={10 * scale}
              fill="#1F6F5C"
              stroke={`url(#${idPrefix}_goldRoyal)`}
              strokeWidth={2.4 * scale}
            />
            <SmartBoundedCenterText
              idPrefix={idPrefix}
              clipKey="diwani_lineage"
              cx={cx}
              cy={height - margin - 37 * scale}
              maxWidth={width - (margin + 40 * scale) * 2}
              text={`عمود النسب الموثق: ${resolvedMeta.fullLineageBar}`}
              fontSize={Math.round(21 * scale)}
              fill="#FAF2DA"
              fontWeight="700"
              className="jp-serif jp-rtl"
            />
          </g>
        )}
      </>
    );
  };

  // ============================================================================
  // TEMPLATE 2: classic_emerald — «الأصالة الكلاسيكي الأخضر»
  // ============================================================================
  const renderClassicEmerald = (cLayout: CanopyPosterLayout) => {
    const { width, height, margin, canopyCenterX, crownRootNode } = cLayout;
    const cx = canopyCenterX;
    const boxW = Math.round(width * 0.34);
    const boxH = Math.round(236 * scale);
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
        <SmartBoundedCenterText
          idPrefix={idPrefix}
          clipKey="classic_bis"
          cx={cx}
          cy={margin * 1.55}
          maxWidth={width - margin * 3}
          text={resolvedMeta.bismillah}
          fontSize={Math.round(32 * scale)}
          fill="#217A3C"
          fontWeight="700"
          className="jp-serif jp-rtl"
        />
        <SmartBoundedCenterText
          idPrefix={idPrefix}
          clipKey="classic_title"
          cx={cx}
          cy={margin * 1.55 + 78 * scale}
          maxWidth={width - margin * 2.8}
          text={resolvedMeta.posterTitle}
          fontSize={Math.round(cLayout.adaptiveFont.titleSize * 1.08)}
          fill="#141311"
          fontWeight="800"
          className="jp-serif jp-rtl"
        />
        <line
          x1={cx - 260 * scale}
          y1={margin * 1.55 + 114 * scale}
          x2={cx + 260 * scale}
          y2={margin * 1.55 + 114 * scale}
          stroke="#C69738"
          strokeWidth={2.2 * scale}
        />
        <SmartBoundedCenterText
          idPrefix={idPrefix}
          clipKey="classic_sub"
          cx={cx}
          cy={margin * 1.55 + 148 * scale}
          maxWidth={width - margin * 3}
          text={resolvedMeta.subtitle}
          fontSize={cLayout.adaptiveFont.subtitleSize}
          fill="#4A3B23"
          fontWeight="600"
          className="jp-naskh jp-rtl"
        />

        {/* Subtle Non-Botanical Arabesque Crest Halo for Compact Founding Trees */}
        {cLayout.crestHalo && (
          <SubtleArabesqueCrestHalo
            cx={cLayout.crestHalo.cx}
            cy={cLayout.crestHalo.cy}
            outerRadius={cLayout.crestHalo.outerRadius}
            innerRadius={cLayout.crestHalo.innerRadius}
            primaryColor="#C69738"
            accentColor="#217A3C"
            scale={scale}
          />
        )}

        {/* Grooved Wooden Trunk + 100% Real Lineage Wooden Limbs (Zero Empty Leaves) */}
        <OrganicWoodenTrunk layout={cLayout} idPrefix={idPrefix} />
        <OrganicBranchesLayer edges={cLayout.edges} idPrefix={idPrefix} />

        {/* Authorized Root Stations & Verified-Gap Badges along the Trunk */}
        <TrunkStationsLayer
          layout={cLayout}
          template="classic_emerald"
          idPrefix={idPrefix}
          scale={scale}
        />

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

            const r = item.nodeRadius * 0.98;
            const fittedName = fitArabicFontSize(item.node.name, item.fontSize, r * 1.65, 11, 0.55);
            return (
              <g key={item.id} filter={`url(#${idPrefix}_softShadow)`}>
                <circle
                  cx={item.x}
                  cy={item.y}
                  r={r}
                  fill={`url(#${idPrefix}_yellowParent)`}
                  stroke="#7D5413"
                  strokeWidth={2.2 * scale}
                />
                <text
                  x={item.x}
                  y={item.y + (years ? -fittedName * 0.3 : 0)}
                  direction="rtl"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#1C1508"
                  fontSize={fittedName}
                  fontWeight="700"
                  className="jp-naskh jp-rtl"
                >
                  {item.node.name}
                </text>
                {years && (
                  <text
                    x={item.x}
                    y={item.y + fittedName * 0.58}
                    direction="rtl"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#5C3D0E"
                    fontSize={Math.max(9, Math.round(fittedName * 0.56))}
                    fontWeight="600"
                    className="jp-sans jp-rtl"
                  >
                    {years}
                  </text>
                )}
              </g>
            );
          })}

        {/* Absorbed Trunk Medallions or Ornate Family Shield + Grand Circular Gilded Medallion at Branch Fork */}
        <AbsorbedTrunkMedallionsLayer
          layout={cLayout}
          idPrefix={idPrefix}
          variant="emerald"
          showYears={showGenerationYears}
        />
        {cLayout.isSparseOrLinear &&
          cLayout.absorbedTrunkNodes.length === 0 &&
          cLayout.trunkAncestorSlots.length === 0 && (
            <OrnateTrunkHouseShield
              cx={cx}
              topY={Math.min(
                crownRootNode.y + crownRootNode.nodeRadius + 24 * scale,
                cLayout.trunkBaseY - 128 * scale
              )}
              scale={scale}
              idPrefix={idPrefix}
              houseName={resolvedMeta.tribeOrHouseName}
              fillPrimary="#217A3C"
            />
          )}
        <ShamsaMedallion
          cx={crownRootNode.x}
          cy={crownRootNode.y}
          radius={crownRootNode.nodeRadius}
          idPrefix={idPrefix}
          variant="gold"
          titleLines={[crownRootNode.node.name]}
          subtitle={
            cLayout.absorbedTrunkNodes.length > 0
              ? 'مفترق الذرية والفروع'
              : 'الجد الجامع للأسرة'
          }
          fontSize={cLayout.adaptiveFont.rootMedallionSize}
        />

        {/* Bottom Right Documentary Corner + Bottom Left Edition Card */}
        <BoundedHeritageBox
          idPrefix={idPrefix}
          boxKey="classic_intro"
          x={width - margin - 24 * scale - boxW}
          y={boxY}
          width={boxW}
          height={boxH}
          title="توثيق ونبذة الأسرة"
          body={resolvedMeta.historicalIntro}
          fill="#FAF5E9"
          borderColor="#217A3C"
          headerBg="#217A3C"
          headerTextColor="#FAF6EC"
          bodyTextColor="#1F1D18"
          fontSize={cLayout.adaptiveFont.bodyBoxSize}
          maxLines={6}
        />
        <BoundedHeritageBox
          idPrefix={idPrefix}
          boxKey="classic_ed"
          x={margin + 24 * scale}
          y={boxY}
          width={boxW}
          height={boxH}
          title="بطاقة الإصدار والاعتماد"
          body={`${resolvedMeta.editionNumber} · التاريخ: ${resolvedMeta.hijriDate} (${resolvedMeta.gregorianDate}) · إعداد: ${resolvedMeta.preparedBy} · مراجعة: ${resolvedMeta.reviewedBy} · ${resolvedMeta.approvedFullLabel}`}
          fill="#FAF5E9"
          borderColor="#C69738"
          headerBg="#9E7121"
          headerTextColor="#FAF6EC"
          bodyTextColor="#1F1D18"
          fontSize={cLayout.adaptiveFont.bodyBoxSize}
          maxLines={6}
        />

        {cLayout.nasabFriezeBand && (
          <RoyalContinuousNasabFrieze
            x={cLayout.nasabFriezeBand.x}
            y={cLayout.nasabFriezeBand.y}
            width={cLayout.nasabFriezeBand.width}
            height={cLayout.nasabFriezeBand.height}
            text={cLayout.nasabFriezeBand.text}
            bgFill="#FAF5E9"
            headerBg="#217A3C"
            borderColor="#C69738"
            textColor="#1F1D18"
            titleColor="#FAF6EC"
            scale={scale}
          />
        )}

        {resolvedMeta.showFooterWatermark && (
          <JuthoriVerificationStrip
            idPrefix={idPrefix}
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
    const { width, height, margin, canopyCenterX, crownRootNode } = cLayout;
    const cx = canopyCenterX;
    const shamsaR = Math.round(108 * scale);
    const boxW = Math.round(width * 0.345);
    const boxH = Math.round(256 * scale);
    const boxY = cLayout.footerTopY - 8 * scale;
    const majorBoughEdges = cLayout.edges.filter((e) => e.isMajorBranch);

    const lowestTrunkMedallionY =
      cLayout.absorbedTrunkNodes.length > 0
        ? cLayout.absorbedTrunkNodes[cLayout.absorbedTrunkNodes.length - 1].y +
          cLayout.absorbedTrunkNodes[cLayout.absorbedTrunkNodes.length - 1].radius +
          16 * scale
        : crownRootNode.y + crownRootNode.nodeRadius + 14 * scale;
    const shieldTopY = Math.min(
      lowestTrunkMedallionY,
      cLayout.trunkBaseY - 140 * scale
    );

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
          cx={width - margin - shamsaR - 22 * scale}
          cy={margin + shamsaR + 22 * scale}
          radius={shamsaR}
          idPrefix={idPrefix}
          variant="gold"
          titleLines={wrapArabicTextLines(resolvedMeta.quranVerse, 20, 4)}
          fontSize={Math.round(15 * scale)}
        />
        <ShamsaMedallion
          cx={margin + shamsaR + 22 * scale}
          cy={margin + shamsaR + 22 * scale}
          radius={shamsaR}
          idPrefix={idPrefix}
          variant="gold"
          titleLines={wrapArabicTextLines(resolvedMeta.hadithText, 20, 4)}
          fontSize={Math.round(15 * scale)}
        />

        {/* Top Center Royal Bismillah & Tribe Emblem Banner */}
        <SmartBoundedCenterText
          idPrefix={idPrefix}
          clipKey="tribal_bis"
          cx={cx}
          cy={margin + 64 * scale}
          maxWidth={width - shamsaR * 4 - margin * 3}
          text={resolvedMeta.bismillah}
          fontSize={Math.round(29 * scale)}
          fill="#7D5211"
          fontWeight="700"
          className="jp-serif jp-rtl"
        />
        <SmartBoundedCenterText
          idPrefix={idPrefix}
          clipKey="tribal_title"
          cx={cx}
          cy={margin + 138 * scale}
          maxWidth={width - shamsaR * 4 - margin * 2.6}
          text={resolvedMeta.posterTitle}
          fontSize={Math.round(cLayout.adaptiveFont.titleSize * 0.94)}
          fill="#1F1912"
          fontWeight="800"
          className="jp-serif jp-rtl"
        />
        <SmartBoundedCenterText
          idPrefix={idPrefix}
          clipKey="tribal_sub"
          cx={cx}
          cy={margin + 190 * scale}
          maxWidth={width - shamsaR * 4 - margin * 2.8}
          text={resolvedMeta.subtitle}
          fontSize={Math.round(cLayout.adaptiveFont.subtitleSize * 0.94)}
          fill="#6E4914"
          fontWeight="700"
          className="jp-naskh jp-rtl"
        />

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

        {/* Subtle Non-Botanical Arabesque Crest Halo for Compact Founding Trees */}
        {cLayout.crestHalo && (
          <SubtleArabesqueCrestHalo
            cx={cLayout.crestHalo.cx}
            cy={cLayout.crestHalo.cy}
            outerRadius={cLayout.crestHalo.outerRadius}
            innerRadius={cLayout.crestHalo.innerRadius}
            primaryColor="#B9872B"
            accentColor="#1F6B43"
            scale={scale}
          />
        )}

        {/* Wide Majestic Trunk + 100% Real Golden Major Clan Boughs (Zero Phantom Branches / Zero Empty Leaves) */}
        <OrganicWoodenTrunk layout={cLayout} idPrefix={idPrefix} useGoldenTint />
        <OrganicBranchesLayer
          edges={cLayout.edges}
          idPrefix={idPrefix}
          tribalGoldMajorBoughs
        />

        {/* SIGNATURE VISUAL FEATURE: Clan & Branch Names Curved along Thick Golden Boughs (for branched trees) */}
        {!cLayout.isSparseOrLinear &&
          majorBoughEdges.map((edge) => (
            <text
              key={`lbl_${edge.id}`}
              direction="rtl"
              unicodeBidi="embed"
              fill="#1D1204"
              stroke="#FDF4CC"
              strokeWidth={0.7 * scale}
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

        {/* Authorized Root Stations & Verified-Gap Badges along the Wide Tribal Trunk */}
        <TrunkStationsLayer
          layout={cLayout}
          template="tribal_grand"
          idPrefix={idPrefix}
          scale={scale}
        />

        {/* Sub-branches & Harmonious Green Leaves */}
        {cLayout.nodes
          .filter((n) => !n.isRoot)
          .map((item) => {
            const years = showGenerationYears ? formatNodeYears(item.node) : '';
            if (item.isMajorBranch && !item.isLeaf) {
              return (
                <g key={item.id}>
                  <circle
                    cx={item.x}
                    cy={item.y}
                    r={item.nodeRadius * 0.46}
                    fill={`url(#${idPrefix}_goldSoft)`}
                    stroke="#6F480D"
                    strokeWidth={1.8 * scale}
                  />
                  <circle cx={item.x} cy={item.y} r={item.nodeRadius * 0.17} fill="#1F6B43" />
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
            const rectW = item.nodeRadius * 2.55;
            const rectH = item.nodeRadius * 1.15;
            const fittedName = fitArabicFontSize(item.node.name, item.fontSize, rectW - 18, 11, 0.55);
            return (
              <g key={item.id}>
                <rect
                  x={item.x - rectW / 2}
                  y={item.y - rectH / 2}
                  width={rectW}
                  height={rectH}
                  rx={rectH / 2}
                  fill="#FAF2DB"
                  stroke="#B8872B"
                  strokeWidth={1.9 * scale}
                />
                <text
                  x={item.x}
                  y={item.y}
                  direction="rtl"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#231707"
                  fontSize={fittedName}
                  fontWeight="700"
                  className="jp-naskh jp-rtl"
                >
                  {item.node.name}
                </text>
              </g>
            );
          })}

        {/* Crown Patriarch Medallion + Absorbed Trunk Ancestors + Ornate Tribal Shield */}
        <ShamsaMedallion
          cx={crownRootNode.x}
          cy={crownRootNode.y}
          radius={crownRootNode.nodeRadius * 0.94}
          idPrefix={idPrefix}
          variant="gold"
          titleLines={[crownRootNode.node.name]}
          subtitle={
            cLayout.absorbedTrunkNodes.length > 0 ? 'تاج الأفخاذ' : 'عمود القبيلة'
          }
          fontSize={cLayout.adaptiveFont.rootMedallionSize}
        />
        <AbsorbedTrunkMedallionsLayer
          layout={cLayout}
          idPrefix={idPrefix}
          variant="emerald"
          showYears={showGenerationYears}
        />

        {/* Central Ornate Tribal Shield / Crest in Heart of Trunk (only when trunk has no root station plaques) */}
        {cLayout.trunkAncestorSlots.length === 0 &&
          cLayout.absorbedTrunkNodes.length === 0 &&
          shieldTopY < cLayout.trunkBaseY - 96 * scale && (
          <g filter={`url(#${idPrefix}_softShadow)`}>
            <path
              d={[
                `M ${(cx - 72 * scale).toFixed(1)} ${shieldTopY.toFixed(1)}`,
                `H ${(cx + 72 * scale).toFixed(1)}`,
                `V ${(shieldTopY + 62 * scale).toFixed(1)}`,
                `C ${(cx + 72 * scale).toFixed(1)} ${(shieldTopY + 102 * scale).toFixed(1)}, ${cx.toFixed(1)} ${(shieldTopY + 120 * scale).toFixed(1)}, ${cx.toFixed(1)} ${(shieldTopY + 126 * scale).toFixed(1)}`,
                `C ${cx.toFixed(1)} ${(shieldTopY + 120 * scale).toFixed(1)}, ${(cx - 72 * scale).toFixed(1)} ${(shieldTopY + 102 * scale).toFixed(1)}, ${(cx - 72 * scale).toFixed(1)} ${(shieldTopY + 62 * scale).toFixed(1)}`,
                'Z',
              ].join(' ')}
              fill={`url(#${idPrefix}_goldRoyal)`}
              stroke="#4F3009"
              strokeWidth={2.4 * scale}
            />
            <path
              d={[
                `M ${(cx - 60 * scale).toFixed(1)} ${(shieldTopY + 11 * scale).toFixed(1)}`,
                `H ${(cx + 60 * scale).toFixed(1)}`,
                `V ${(shieldTopY + 60 * scale).toFixed(1)}`,
                `C ${(cx + 60 * scale).toFixed(1)} ${(shieldTopY + 90 * scale).toFixed(1)}, ${cx.toFixed(1)} ${(shieldTopY + 106 * scale).toFixed(1)}, ${cx.toFixed(1)} ${(shieldTopY + 112 * scale).toFixed(1)}`,
                `C ${cx.toFixed(1)} ${(shieldTopY + 106 * scale).toFixed(1)}, ${(cx - 60 * scale).toFixed(1)} ${(shieldTopY + 90 * scale).toFixed(1)}, ${(cx - 60 * scale).toFixed(1)} ${(shieldTopY + 60 * scale).toFixed(1)}`,
                'Z',
              ].join(' ')}
              fill="#1D5B3B"
              stroke="#FCE8A8"
              strokeWidth={1.5 * scale}
            />
            <text
              x={cx}
              y={shieldTopY + 36 * scale}
              direction="rtl"
              textAnchor="middle"
              dominantBaseline="central"
              fill="#F9E59E"
              fontSize={Math.round(15 * scale)}
              fontWeight="700"
              className="jp-sans jp-rtl"
            >
              دوحة وبيت
            </text>
            <text
              x={cx}
              y={shieldTopY + 72 * scale}
              direction="rtl"
              textAnchor="middle"
              dominantBaseline="central"
              fill="#FFFFFF"
              fontSize={fitArabicFontSize(resolvedMeta.tribeOrHouseName, Math.round(25 * scale), 108 * scale, 12, 0.56)}
              fontWeight="800"
              className="jp-serif jp-rtl"
            >
              {resolvedMeta.tribeOrHouseName}
            </text>
          </g>
        )}

        {/* Bottom Right: Grand Title, Intro & Edition */}
        <BoundedHeritageBox
          idPrefix={idPrefix}
          boxKey="tribal_intro"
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

        {/* Bottom Left: Committee & Reviewers + Official Circular Tribal Seal (with left clearance reserved!) */}
        <BoundedHeritageBox
          idPrefix={idPrefix}
          boxKey="tribal_comm"
          x={margin + 26 * scale}
          y={boxY}
          width={boxW}
          height={boxH}
          title="لجنة الأنساب والمراجعة والاعتماد"
          body={`إعداد: ${resolvedMeta.preparedBy} · مراجعة: ${resolvedMeta.reviewedBy} · ${resolvedMeta.approvedFullLabel}. ${resolvedMeta.sourcesAndNotes}`}
          fill="#FAF4E6"
          borderColor="#B8872B"
          headerBg="#1D5B3B"
          headerTextColor="#FAF6EC"
          bodyTextColor="#241709"
          fontSize={cLayout.adaptiveFont.bodyBoxSize}
          maxLines={6}
          reserveLeftWidth={136 * scale}
        />
        <OfficialCircularSeal
          cx={margin + 26 * scale + 74 * scale}
          cy={boxY + boxH - 72 * scale}
          radius={54 * scale}
          idPrefix={idPrefix}
          sealTitle={resolvedMeta.sealTitle}
          customSealDataUrl={resolvedMeta.customSealDataUrl}
        />

        {cLayout.nasabFriezeBand && (
          <RoyalContinuousNasabFrieze
            x={cLayout.nasabFriezeBand.x}
            y={cLayout.nasabFriezeBand.y}
            width={cLayout.nasabFriezeBand.width}
            height={cLayout.nasabFriezeBand.height}
            text={cLayout.nasabFriezeBand.text}
            bgFill="#FAF4E6"
            headerBg="#1D5B3B"
            borderColor="#B8872B"
            textColor="#241709"
            titleColor="#FAF2DC"
            scale={scale}
          />
        )}

        {/* Bottom Golden Digital Verification Ribbon */}
        <JuthoriVerificationStrip
          idPrefix={idPrefix}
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
    const { width, height, margin, canopyCenterX, crownRootNode } = cLayout;
    const cx = canopyCenterX;
    const frameW = Math.round(30 * scale);
    const sideW = Math.round(width * 0.345);
    const boxY = cLayout.footerTopY - 14 * scale;
    const cardH = Math.round(136 * scale);
    const cardGap = Math.round(14 * scale);
    const halfLeftW = (sideW - cardGap) / 2;
    const leftBaseX = margin + 26 * scale;
    const rightBaseX = width - margin - 26 * scale - sideW;
    const homelandRibbonW = Math.min(width - margin * 4, 660 * scale);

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
          cx={width - margin - 122 * scale}
          cy={margin + 122 * scale}
          radius={94 * scale}
          idPrefix={idPrefix}
          variant="bronze"
          titleLines={wrapArabicTextLines(resolvedMeta.quranVerse, 18, 4)}
          fontSize={Math.round(15 * scale)}
        />
        <ShamsaMedallion
          cx={margin + 122 * scale}
          cy={margin + 122 * scale}
          radius={94 * scale}
          idPrefix={idPrefix}
          variant="bronze"
          titleLines={wrapArabicTextLines(resolvedMeta.hadithText, 18, 4)}
          fontSize={Math.round(15 * scale)}
        />

        {/* Top Center: Bismillah Shamsa -> Title -> Lineage Subtitle -> Family Homelands */}
        <ShamsaMedallion
          cx={cx}
          cy={margin + 66 * scale}
          radius={54 * scale}
          idPrefix={idPrefix}
          variant="gold"
          titleLines={['بسم الله', 'الرحمن الرحيم']}
          fontSize={Math.round(16 * scale)}
        />
        <SmartBoundedCenterText
          idPrefix={idPrefix}
          clipKey="najdi_title"
          cx={cx}
          cy={margin + 174 * scale}
          maxWidth={width - margin * 2 - 460 * scale}
          text={resolvedMeta.posterTitle}
          fontSize={Math.round(cLayout.adaptiveFont.titleSize * 0.96)}
          fill="#26180B"
          fontWeight="800"
          className="jp-serif jp-rtl"
        />
        <SmartBoundedCenterText
          idPrefix={idPrefix}
          clipKey="najdi_sub"
          cx={cx}
          cy={margin + 220 * scale}
          maxWidth={width - margin * 2 - 460 * scale}
          text={resolvedMeta.subtitle}
          fontSize={Math.round(cLayout.adaptiveFont.subtitleSize * 0.96)}
          fill="#784C1C"
          fontWeight="700"
          className="jp-naskh jp-rtl"
        />

        {/* Homelands & Towns Documentary Ribbon */}
        <rect
          x={cx - homelandRibbonW / 2}
          y={margin + 244 * scale}
          width={homelandRibbonW}
          height={42 * scale}
          rx={21 * scale}
          fill="#EADAC0"
          stroke="#8C5E2A"
          strokeWidth={1.6 * scale}
        />
        <SmartBoundedCenterText
          idPrefix={idPrefix}
          clipKey="najdi_home"
          cx={cx}
          cy={margin + 265 * scale}
          maxWidth={homelandRibbonW - 36 * scale}
          text={`حواضر ومواطن الأسرة: ${resolvedMeta.homelands}`}
          fontSize={Math.round(19 * scale)}
          fill="#3E250E"
          fontWeight="700"
          className="jp-sans jp-rtl"
        />

        {/* Subtle Non-Botanical Arabesque Crest Halo for Compact Founding Trees */}
        {cLayout.crestHalo && (
          <SubtleArabesqueCrestHalo
            cx={cLayout.crestHalo.cx}
            cy={cLayout.crestHalo.cy}
            outerRadius={cLayout.crestHalo.outerRadius}
            innerRadius={cLayout.crestHalo.innerRadius}
            primaryColor="#8C5E2A"
            accentColor="#266A3E"
            scale={scale}
          />
        )}

        {/* Wooden Trunk + 100% Real Lineage Wooden Limbs (Zero Phantom Branches / Zero Empty Leaves) */}
        <OrganicWoodenTrunk layout={cLayout} idPrefix={idPrefix} />
        <OrganicBranchesLayer edges={cLayout.edges} idPrefix={idPrefix} />

        {/* Authorized Root Stations & Verified-Gap Badges along the Najdi Trunk */}
        <TrunkStationsLayer
          layout={cLayout}
          template="najdi_documentary"
          idPrefix={idPrefix}
          scale={scale}
        />

        {/* Canopy Specialty: Fathers in Cream Medallions with Double Gold Border (+ Deceased Star) & Green Leaves */}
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

            const fittedName = fitArabicFontSize(
              item.node.name,
              item.fontSize,
              item.nodeRadius * 1.64,
              11,
              0.55
            );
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
                    y={item.y - item.nodeRadius * 0.52}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#9E3B25"
                    fontSize={Math.max(10, Math.round(fittedName * 0.62))}
                  >
                    {deceasedStar}
                  </text>
                )}
                <text
                  x={item.x}
                  y={item.y + (years ? -fittedName * 0.24 : 0)}
                  direction="rtl"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#23160A"
                  fontSize={fittedName}
                  fontWeight="700"
                  className="jp-naskh jp-rtl"
                >
                  {item.node.name}
                </text>
                {years && (
                  <text
                    x={item.x}
                    y={item.y + fittedName * 0.56}
                    direction="rtl"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#6E4718"
                    fontSize={Math.max(9, Math.round(fittedName * 0.56))}
                    fontWeight="600"
                    className="jp-sans jp-rtl"
                  >
                    {years}
                  </text>
                )}
              </g>
            );
          })}

        {/* Absorbed Trunk Medallions or Ornate Najdi Family Shield + Crown Patriarch Medallion */}
        <AbsorbedTrunkMedallionsLayer
          layout={cLayout}
          idPrefix={idPrefix}
          variant="bronze"
          showYears={showGenerationYears}
        />
        {cLayout.isSparseOrLinear &&
          cLayout.absorbedTrunkNodes.length === 0 &&
          cLayout.trunkAncestorSlots.length === 0 && (
            <OrnateTrunkHouseShield
              cx={cx}
              topY={Math.min(
                crownRootNode.y + crownRootNode.nodeRadius + 24 * scale,
                cLayout.trunkBaseY - 128 * scale
              )}
              scale={scale}
              idPrefix={idPrefix}
              houseName={resolvedMeta.tribeOrHouseName}
              fillPrimary="#6F4521"
            />
          )}
        <ShamsaMedallion
          cx={crownRootNode.x}
          cy={crownRootNode.y}
          radius={crownRootNode.nodeRadius}
          idPrefix={idPrefix}
          variant="cream"
          titleLines={[crownRootNode.node.name]}
          subtitle={
            cLayout.absorbedTrunkNodes.length > 0 ? 'مفترق الفروع' : 'الجد المؤسس'
          }
          fontSize={cLayout.adaptiveFont.rootMedallionSize}
        />

        {/* Encyclopedic Bottom Right: Lineage & Branches Overview */}
        <BoundedHeritageBox
          idPrefix={idPrefix}
          boxKey="najdi_intro"
          x={rightBaseX}
          y={boxY}
          width={sideW}
          height={cardH * 2 + cardGap}
          title="نسب الأسرة وتفرعاتها"
          body={`${resolvedMeta.historicalIntro} مفتاح الرموز: (✦) متوفى له عقب، (✧) متوفى بلا عقب.`}
          fill="#FAF4E8"
          borderColor="#8C5E2A"
          headerBg="#6F4521"
          headerTextColor="#FAF2DC"
          bodyTextColor="#23160A"
          fontSize={cLayout.adaptiveFont.bodyBoxSize}
          maxLines={8}
        />

        {/* Encyclopedic Bottom Left: 2x2 Framed Accreditation & Reference Grid */}
        <BoundedHeritageBox
          idPrefix={idPrefix}
          boxKey="najdi_ed"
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
          fontSize={Math.round(cLayout.adaptiveFont.bodyBoxSize * 0.88)}
          maxLines={3}
        />
        <BoundedHeritageBox
          idPrefix={idPrefix}
          boxKey="najdi_app"
          x={leftBaseX}
          y={boxY}
          width={halfLeftW}
          height={cardH}
          title="الموافقة والاعتماد"
          body={resolvedMeta.approvedFullLabel}
          fill="#FAF4E8"
          borderColor="#8C5E2A"
          headerBg="#266A3E"
          headerTextColor="#FAF4E8"
          bodyTextColor="#23160A"
          fontSize={Math.round(cLayout.adaptiveFont.bodyBoxSize * 0.88)}
          maxLines={3}
        />
        <BoundedHeritageBox
          idPrefix={idPrefix}
          boxKey="najdi_src"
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
          maxLines={4}
        />
        <BoundedHeritageBox
          idPrefix={idPrefix}
          boxKey="najdi_prep"
          x={leftBaseX}
          y={boxY + cardH + cardGap}
          width={halfLeftW}
          height={cardH}
          title="فريق الجمع والإعداد"
          body={`${resolvedMeta.preparedBy} · مراجعة: ${resolvedMeta.reviewedBy}`}
          fill="#FAF4E8"
          borderColor="#8C5E2A"
          headerBg="#6F4521"
          headerTextColor="#FAF4E8"
          bodyTextColor="#23160A"
          fontSize={Math.round(cLayout.adaptiveFont.bodyBoxSize * 0.86)}
          maxLines={3}
        />

        {/* Optional Museum-Grade Royal Continuous Nasab Frieze */}
        {cLayout.nasabFriezeBand && (
          <RoyalContinuousNasabFrieze
            x={cLayout.nasabFriezeBand.x}
            y={cLayout.nasabFriezeBand.y}
            width={cLayout.nasabFriezeBand.width}
            height={cLayout.nasabFriezeBand.height}
            text={cLayout.nasabFriezeBand.text}
            bgFill="#FAF4E8"
            headerBg="#6F4521"
            borderColor="#8C5E2A"
            textColor="#23160A"
            titleColor="#FAF0D7"
            scale={scale}
          />
        )}

        {/* Base Band: Verification Strip when Royal Frieze is active, else Safe Lineage Band */}
        {cLayout.nasabFriezeBand ? (
          <JuthoriVerificationStrip
            idPrefix={idPrefix}
            x={leftBaseX}
            y={height - margin - 48 * scale}
            width={width - leftBaseX * 2}
            height={42 * scale}
            bgFill="#6F4521"
            textColor="#FAF0D7"
            borderColor="#E5C073"
            verificationCode={resolvedMeta.verificationCode}
            editionLabel={resolvedMeta.editionNumber}
            dateLabel={resolvedMeta.hijriDate}
            totalNodes={cLayout.stats.totalNodes}
            fontSize={Math.round(15 * scale)}
          />
        ) : (
          <>
            <rect
              x={leftBaseX}
              y={height - margin - 62 * scale}
              width={width - leftBaseX * 2}
              height={50 * scale}
              rx={8 * scale}
              fill="#6F4521"
              stroke="#E5C073"
              strokeWidth={2.2 * scale}
            />
            <SmartBoundedCenterText
              idPrefix={idPrefix}
              clipKey="najdi_lineage"
              cx={cx}
              cy={height - margin - 37 * scale}
              maxWidth={width - leftBaseX * 2 - 36 * scale}
              text={`عمود النسب الموثق: ${resolvedMeta.fullLineageBar}`}
              fontSize={Math.round(20 * scale)}
              fill="#FAF0D7"
              fontWeight="700"
              className="jp-serif jp-rtl"
            />
          </>
        )}
      </>
    );
  };

  // ============================================================================
  // TEMPLATE 5: fruitful_medallions — «الدوحة المثمرة المشرقة»
  // ============================================================================
  const renderFruitfulMedallions = (cLayout: CanopyPosterLayout) => {
    const { width, height, margin, canopyCenterX, crownRootNode } = cLayout;
    const cx = canopyCenterX;
    const boxW = Math.round(width * 0.345);
    const boxH = Math.round(208 * scale);
    const boxY = cLayout.footerTopY + 26 * scale;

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
          cx={width - margin - 118 * scale}
          cy={margin + 114 * scale}
          radius={92 * scale}
          idPrefix={idPrefix}
          variant="gold"
          titleLines={wrapArabicTextLines(resolvedMeta.quranVerse, 18, 4)}
          fontSize={Math.round(15 * scale)}
        />
        <ShamsaMedallion
          cx={margin + 118 * scale}
          cy={margin + 114 * scale}
          radius={92 * scale}
          idPrefix={idPrefix}
          variant="gold"
          titleLines={wrapArabicTextLines(resolvedMeta.hadithText, 18, 4)}
          fontSize={Math.round(15 * scale)}
        />

        <SmartBoundedCenterText
          idPrefix={idPrefix}
          clipKey="fruit_bis"
          cx={cx}
          cy={margin + 68 * scale}
          maxWidth={width - margin * 2 - 460 * scale}
          text={resolvedMeta.bismillah}
          fontSize={Math.round(29 * scale)}
          fill="#287D44"
          fontWeight="700"
          className="jp-serif jp-rtl"
        />
        <SmartBoundedCenterText
          idPrefix={idPrefix}
          clipKey="fruit_title"
          cx={cx}
          cy={margin + 146 * scale}
          maxWidth={width - margin * 2 - 440 * scale}
          text={resolvedMeta.posterTitle}
          fontSize={Math.round(cLayout.adaptiveFont.titleSize * 1.02)}
          fill="#1B1914"
          fontWeight="800"
          className="jp-serif jp-rtl"
        />
        <SmartBoundedCenterText
          idPrefix={idPrefix}
          clipKey="fruit_sub"
          cx={cx}
          cy={margin + 198 * scale}
          maxWidth={width - margin * 2 - 450 * scale}
          text={resolvedMeta.subtitle}
          fontSize={cLayout.adaptiveFont.subtitleSize}
          fill="#966A17"
          fontWeight="700"
          className="jp-naskh jp-rtl"
        />

        {/* Subtle Non-Botanical Arabesque Crest Halo for Compact Founding Trees (ZERO empty leaves!) */}
        {cLayout.crestHalo && (
          <SubtleArabesqueCrestHalo
            cx={cLayout.crestHalo.cx}
            cy={cLayout.crestHalo.cy}
            outerRadius={cLayout.crestHalo.outerRadius}
            innerRadius={cLayout.crestHalo.innerRadius}
            primaryColor="#D4A62D"
            accentColor="#287D44"
            scale={scale}
          />
        )}

        {/* Wooden Trunk + 100% Real Lineage Wooden Limbs (ZERO Empty Leaves & ZERO Phantom Branches!) */}
        <OrganicWoodenTrunk layout={cLayout} idPrefix={idPrefix} />
        <OrganicBranchesLayer edges={cLayout.edges} idPrefix={idPrefix} />

        {/* ALL Authorized Root Stations & Verified-Gap Badges Rendered Clearly Along the Wooden Trunk */}
        <TrunkStationsLayer
          layout={cLayout}
          template="fruitful_medallions"
          idPrefix={idPrefix}
          scale={scale}
        />

        {/* EVERY Real Family Member Inside a Luminous Golden Fruit (#F6DF6B with Double Gold Rim) */}
        {cLayout.nodes
          .filter((n) => !n.isRoot)
          .map((item) => {
            const years = showGenerationYears ? formatNodeYears(item.node) : '';
            const r = item.isLeaf
              ? Math.max(item.nodeRadius * 1.12, item.fontSize * 1.85)
              : item.nodeRadius * 1.12;
            const fittedName = fitArabicFontSize(
              item.node.name,
              item.fontSize,
              r * 1.66,
              11,
              0.54
            );
            const innerBoxW = r * 1.72;
            const innerBoxH = r * 1.52;
            return (
              <g key={item.id} filter={`url(#${idPrefix}_softShadow)`}>
                <circle
                  cx={item.x}
                  cy={item.y}
                  r={r}
                  fill={`url(#${idPrefix}_fruitGold)`}
                  stroke="#B5831C"
                  strokeWidth={2.5 * scale}
                />
                <circle
                  cx={item.x}
                  cy={item.y}
                  r={r * 0.87}
                  fill="none"
                  stroke="#FFFBE0"
                  strokeWidth={1.3 * scale}
                />
                <svg
                  x={item.x - innerBoxW / 2}
                  y={item.y - innerBoxH / 2}
                  width={innerBoxW}
                  height={innerBoxH}
                  overflow="hidden"
                >
                  <text
                    x={innerBoxW / 2}
                    y={innerBoxH / 2 + (years ? -fittedName * 0.28 : 0)}
                    direction="rtl"
                    unicodeBidi="embed"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#1C1407"
                    fontSize={fittedName}
                    fontWeight="800"
                    className="jp-naskh jp-rtl"
                  >
                    {item.node.name}
                  </text>
                  {years && (
                    <text
                      x={innerBoxW / 2}
                      y={innerBoxH / 2 + fittedName * 0.56}
                      direction="rtl"
                      unicodeBidi="embed"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#63420C"
                      fontSize={Math.max(9, Math.round(fittedName * 0.54))}
                      fontWeight="700"
                      className="jp-sans jp-rtl"
                    >
                      {years}
                    </text>
                  )}
                </svg>
              </g>
            );
          })}

        {/* Royal Crown Golden Fruit Medallion for Patriarch (`شريف` / Crown Root) */}
        <g filter={`url(#${idPrefix}_softShadow)`}>
          <circle
            cx={crownRootNode.x}
            cy={crownRootNode.y}
            r={crownRootNode.nodeRadius}
            fill={`url(#${idPrefix}_fruitGold)`}
            stroke="#9E6E14"
            strokeWidth={3.6 * scale}
          />
          <circle
            cx={crownRootNode.x}
            cy={crownRootNode.y}
            r={crownRootNode.nodeRadius * 0.88}
            fill="none"
            stroke="#FFFBE0"
            strokeWidth={1.8 * scale}
          />
          <circle
            cx={crownRootNode.x}
            cy={crownRootNode.y}
            r={crownRootNode.nodeRadius * 0.81}
            fill="none"
            stroke="#287D44"
            strokeWidth={1.1 * scale}
            strokeDasharray={`${6 * scale} ${4 * scale}`}
          />
          <svg
            x={crownRootNode.x - crownRootNode.nodeRadius * 0.82}
            y={crownRootNode.y - crownRootNode.nodeRadius * 0.72}
            width={crownRootNode.nodeRadius * 1.64}
            height={crownRootNode.nodeRadius * 1.44}
            overflow="hidden"
          >
            <text
              x={crownRootNode.nodeRadius * 0.82}
              y={crownRootNode.nodeRadius * 0.58}
              direction="rtl"
              unicodeBidi="embed"
              textAnchor="middle"
              dominantBaseline="central"
              fill="#1A1205"
              fontSize={fitArabicFontSize(
                crownRootNode.node.name,
                cLayout.adaptiveFont.rootMedallionSize,
                crownRootNode.nodeRadius * 1.5,
                13,
                0.54
              )}
              fontWeight="800"
              className="jp-serif jp-rtl"
            >
              {crownRootNode.node.name}
            </text>
            <text
              x={crownRootNode.nodeRadius * 0.82}
              y={crownRootNode.nodeRadius * 1.06}
              direction="rtl"
              unicodeBidi="embed"
              textAnchor="middle"
              dominantBaseline="central"
              fill="#1E6B3A"
              fontSize={Math.max(11, Math.round(15 * scale))}
              fontWeight="700"
              className="jp-sans jp-rtl"
            >
              {cLayout.absorbedTrunkNodes.length > 0 ? 'تاج التفرع' : 'الجد المؤسس'}
            </text>
          </svg>
        </g>

        {/* Absorbed Trunk Medallions (or Fallback House Crest ONLY when trunkAncestorSlots is empty) */}
        {cLayout.absorbedTrunkNodes.length > 0 ? (
          <AbsorbedTrunkMedallionsLayer
            layout={cLayout}
            idPrefix={idPrefix}
            variant="emerald"
            showYears={showGenerationYears}
          />
        ) : cLayout.trunkAncestorSlots.length === 0 ? (
          <ShamsaMedallion
            cx={cx}
            cy={Math.min(
              crownRootNode.y + crownRootNode.nodeRadius * 2.15,
              cLayout.trunkBaseY - 76 * scale
            )}
            radius={56 * scale}
            idPrefix={idPrefix}
            variant="emerald"
            titleLines={[resolvedMeta.tribeOrHouseName]}
            subtitle="دوحة وبيت الأسرة"
            fontSize={Math.round(cLayout.adaptiveFont.rootMedallionSize * 0.88)}
          />
        ) : null}

        {/* Bright Documentary Footnotes (Hard-Clipped Nested SVG BoundedHeritageBox) */}
        <BoundedHeritageBox
          idPrefix={idPrefix}
          boxKey="fruit_intro"
          x={width - margin - 26 * scale - boxW}
          y={boxY}
          width={boxW}
          height={boxH}
          title="نبذة الأسرة وحواضرها"
          body={resolvedMeta.historicalIntro}
          fill="#FAF6EA"
          borderColor="#D4A62D"
          headerBg="#287D44"
          headerTextColor="#FFFFFF"
          bodyTextColor="#1F1A10"
          fontSize={cLayout.adaptiveFont.bodyBoxSize}
          maxLines={5}
        />
        <BoundedHeritageBox
          idPrefix={idPrefix}
          boxKey="fruit_ed"
          x={margin + 26 * scale}
          y={boxY}
          width={boxW}
          height={boxH}
          title="الإصدار والتوثيق والاعتماد"
          body={`${resolvedMeta.editionNumber} · ${resolvedMeta.hijriDate} (${resolvedMeta.gregorianDate}) · إعداد: ${resolvedMeta.preparedBy} · مراجعة: ${resolvedMeta.reviewedBy} · ${resolvedMeta.approvedFullLabel}`}
          fill="#FAF6EA"
          borderColor="#D4A62D"
          headerBg="#B88720"
          headerTextColor="#FFFFFF"
          bodyTextColor="#1F1A10"
          fontSize={cLayout.adaptiveFont.bodyBoxSize}
          maxLines={5}
        />

        {cLayout.nasabFriezeBand && (
          <RoyalContinuousNasabFrieze
            x={cLayout.nasabFriezeBand.x}
            y={cLayout.nasabFriezeBand.y}
            width={cLayout.nasabFriezeBand.width}
            height={cLayout.nasabFriezeBand.height}
            text={cLayout.nasabFriezeBand.text}
            bgFill="#FFFBE8"
            headerBg="#287D44"
            borderColor="#D4A62D"
            textColor="#1F1A10"
            titleColor="#FFFFFF"
            scale={scale}
          />
        )}

        {resolvedMeta.showFooterWatermark && (
          <JuthoriVerificationStrip
            idPrefix={idPrefix}
            x={margin + 26 * scale}
            y={height - margin - 48 * scale}
            width={width - (margin + 26 * scale) * 2}
            height={42 * scale}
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
    const colophonBoxW = (width - margin * 2 - 72) / 2;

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
            d={`M ${spineX - 440} 156 Q ${spineX - 240} 96, ${spineX} 90 Q ${spineX + 240} 96, ${spineX + 440} 156 L ${spineX + 396} 218 H ${spineX - 396} Z`}
            fill={`url(#${idPrefix}_lapisShamsa)`}
            stroke={`url(#${idPrefix}_goldRoyal)`}
            strokeWidth="4"
          />
          <SmartBoundedCenterText
            idPrefix={idPrefix}
            clipKey="otto_bis"
            cx={spineX}
            cy={146}
            maxWidth={680}
            text={resolvedMeta.bismillah}
            fontSize={28}
            fill="#F9E59E"
            fontWeight="700"
            className="jp-serif jp-rtl"
          />
          <SmartBoundedCenterText
            idPrefix={idPrefix}
            clipKey="otto_verse"
            cx={spineX}
            cy={192}
            maxWidth={740}
            text={wrapArabicTextLines(resolvedMeta.quranVerse, 68, 1)[0]}
            fontSize={19}
            fill="#FAF2DC"
            fontWeight="600"
            className="jp-naskh jp-rtl"
          />
          <SmartBoundedCenterText
            idPrefix={idPrefix}
            clipKey="otto_title"
            cx={spineX}
            cy={278}
            maxWidth={width - margin * 2 - 80}
            text={resolvedMeta.posterTitle}
            fontSize={sLayout.adaptiveFont.titleSize}
            fill="#25180A"
            fontWeight="800"
            className="jp-serif jp-rtl"
          />
          <SmartBoundedCenterText
            idPrefix={idPrefix}
            clipKey="otto_sub"
            cx={spineX}
            cy={330}
            maxWidth={width - margin * 2 - 80}
            text={`${resolvedMeta.subtitle}  ·  ${resolvedMeta.homelands}`}
            fontSize={sLayout.adaptiveFont.subtitleSize}
            fill="#6E4A16"
            fontWeight="700"
            className="jp-naskh jp-rtl"
          />
          <line
            x1={spineX - 360}
            y1={360}
            x2={spineX + 360}
            y2={360}
            stroke="#B4842B"
            strokeWidth="2.5"
          />
        </g>

        {/* Top Gilded Sultanic Narrative Cartouche in صدر الطومار above Grand Patriarch Shamsa (Full Adam / >5 ancestors) */}
        {sLayout.topNasabCartouche && (
          <RoyalSultanicNasabCartouche
            x={sLayout.topNasabCartouche.x}
            y={sLayout.topNasabCartouche.y}
            width={sLayout.topNasabCartouche.width}
            height={sLayout.topNasabCartouche.height}
            title={sLayout.topNasabCartouche.title}
            text={sLayout.topNasabCartouche.text}
            idPrefix={idPrefix}
          />
        )}

        {/* Central Gilded Vertical Lineage Spine — Exact Center Axis (width / 2) */}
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
        {/* Decorative finial diamond at bottom of central gilded spine */}
        <polygon
          points={`${spineX},${sLayout.spineEndY + 18} ${spineX + 12},${sLayout.spineEndY} ${spineX},${sLayout.spineEndY - 12} ${spineX - 12},${sLayout.spineEndY}`}
          fill={`url(#${idPrefix}_goldRoyal)`}
          stroke="#5C3B0C"
          strokeWidth="1.6"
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
                  r="3.5"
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

        {/* Shamsa Spine Medallions, Verified-Gap Connectors & Calligraphic Descendant Circles */}
        {sLayout.nodes.map((item) => {
          if (item.isVerifiedGap) {
            return (
              <VerifiedLineageGapBadge
                key={item.id}
                cx={item.x}
                cy={item.y}
                width={Math.max(240, item.radius * 4.6)}
                height={42}
                text={item.name}
                fill="#FBF1D9"
                borderColor="#B4852D"
                textColor="#5C3B0C"
                fontSize={Math.max(14, item.fontSize)}
              />
            );
          }
          const years = showGenerationYears ? item.yearsLabel : '';
          if (item.isSpineAncestor || item.isRoot || item.isMajorSpine) {
            return (
              <g key={item.id}>
                <ShamsaMedallion
                  cx={item.x}
                  cy={item.y}
                  radius={item.radius}
                  idPrefix={idPrefix}
                  variant={
                    item.colorVariant === 'parchment' ? 'gold' : item.colorVariant
                  }
                  titleLines={[item.name]}
                  subtitle={years || (item.isRoot ? 'العمود الجامع' : undefined)}
                  fontSize={item.fontSize}
                />
                {item.underTurra && (
                  <CenteredSultanicTurra
                    x={item.underTurra.x}
                    y={item.underTurra.y}
                    width={item.underTurra.width}
                    height={item.underTurra.height}
                    text={item.underTurra.text}
                    idPrefix={idPrefix}
                  />
                )}
              </g>
            );
          }

          const fittedName = fitArabicFontSize(item.name, item.fontSize, item.radius * 1.65, 11, 0.55);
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
                strokeWidth="2.4"
              />
              <circle
                cx={item.x}
                cy={item.y}
                r={item.radius * 0.85}
                fill="none"
                stroke="#9C7A97"
                strokeWidth="1.1"
              />
              <text
                x={item.x}
                y={item.y + (years ? -fittedName * 0.28 : 0)}
                direction="rtl"
                textAnchor="middle"
                dominantBaseline="central"
                fill="#24160A"
                fontSize={fittedName}
                fontWeight="700"
                className="jp-naskh jp-rtl"
              >
                {item.name}
              </text>
              {years && (
                <text
                  x={item.x}
                  y={item.y + fittedName * 0.56}
                  direction="rtl"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#6E4A1A"
                  fontSize={Math.max(9, Math.round(fittedName * 0.58))}
                  fontWeight="600"
                  className="jp-sans jp-rtl"
                >
                  {years}
                </text>
              )}
            </g>
          );
        })}

        {/* Centered Pear-Shaped Manuscript Cartouche beneath Linear Axial Shamsas */}
        {sLayout.closingPearCartouche && (
          <CenteredPearLineageCartouche
            x={sLayout.closingPearCartouche.x}
            y={sLayout.closingPearCartouche.y}
            width={sLayout.closingPearCartouche.width}
            height={sLayout.closingPearCartouche.height}
            title={sLayout.closingPearCartouche.title}
            subtitle={sLayout.closingPearCartouche.subtitle}
            idPrefix={idPrefix}
          />
        )}

        {/* Manuscript Colophon (حرد المتن التوثيقي — BoundedHeritageBox) */}
        <BoundedHeritageBox
          idPrefix={idPrefix}
          boxKey="otto_intro"
          x={width - margin - 24 - colophonBoxW}
          y={sLayout.footerTopY}
          width={colophonBoxW}
          height={188}
          title="حرد المتن ومقدمة الطومار"
          body={resolvedMeta.historicalIntro}
          fill="#F6EBD4"
          borderColor="#9C7A97"
          headerBg="#1E4D8C"
          headerTextColor="#FAF2DC"
          bodyTextColor="#241709"
          fontSize={sLayout.adaptiveFont.bodyBoxSize}
          maxLines={5}
        />
        <BoundedHeritageBox
          idPrefix={idPrefix}
          boxKey="otto_cert"
          x={margin + 24}
          y={sLayout.footerTopY}
          width={colophonBoxW}
          height={188}
          title="التصديق والمراجع والمخطوط"
          body={`${resolvedMeta.sourcesAndNotes} — إعداد: ${resolvedMeta.preparedBy} · مراجعة: ${resolvedMeta.reviewedBy} · ${resolvedMeta.approvedFullLabel} (${resolvedMeta.hijriDate})`}
          fill="#F6EBD4"
          borderColor="#9C7A97"
          headerBg="#7B5C77"
          headerTextColor="#FAF2DC"
          bodyTextColor="#241709"
          fontSize={sLayout.adaptiveFont.bodyBoxSize}
          maxLines={5}
        />

        <JuthoriVerificationStrip
          idPrefix={idPrefix}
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
    const footerGap = 36;
    const footerBoxW = Math.min(760, (width - margin * 2 - footerGap) / 2);
    const totalFooterPairW = footerBoxW * 2 + footerGap;
    const footerRightBoxX = cx + footerGap / 2;
    const footerLeftBoxX = cx - footerGap / 2 - footerBoxW;
    const bothEmptyCustom = !resolvedMeta.hasCustomIntro && !resolvedMeta.hasCustomSources;

    void totalFooterPairW;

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
        <SmartBoundedCenterText
          idPrefix={idPrefix}
          clipKey="mod_bis"
          cx={cx}
          cy={margin + 46}
          maxWidth={width - margin * 2 - 64}
          text={resolvedMeta.bismillah}
          fontSize={24}
          fill="#2E5239"
          fontWeight="700"
          className="jp-serif jp-rtl"
        />
        <SmartBoundedCenterText
          idPrefix={idPrefix}
          clipKey="mod_title"
          cx={cx}
          cy={margin + 112}
          maxWidth={width - margin * 2 - 64}
          text={resolvedMeta.posterTitle}
          fontSize={gLayout.adaptiveFont.titleSize}
          fill="#1F1F1C"
          fontWeight="800"
          className="jp-sans jp-rtl"
        />
        <SmartBoundedCenterText
          idPrefix={idPrefix}
          clipKey="mod_sub"
          cx={cx}
          cy={margin + 174}
          maxWidth={width - margin * 2 - 64}
          text={`${resolvedMeta.subtitle}  ·  المواطن: ${resolvedMeta.homelands}  ·  ${resolvedMeta.editionNumber}`}
          fontSize={gLayout.adaptiveFont.subtitleSize}
          fill="#6B5A45"
          fontWeight="600"
          className="jp-sans jp-rtl"
        />

        {/* Elegant Inner Decorative Heritage Frame Surrounding the Complete Unified Orthogonal Tree */}
        <g>
          <rect
            x={gLayout.innerFrame.x}
            y={gLayout.innerFrame.y}
            width={gLayout.innerFrame.width}
            height={gLayout.innerFrame.height}
            rx={18}
            fill="#FDFBF6"
            stroke="#D8C7B2"
            strokeWidth={2}
          />
          <rect
            x={gLayout.innerFrame.x + 10}
            y={gLayout.innerFrame.y + 10}
            width={gLayout.innerFrame.width - 20}
            height={gLayout.innerFrame.height - 20}
            rx={12}
            fill="none"
            stroke="#2E5239"
            strokeOpacity="0.28"
            strokeWidth={1.2}
            strokeDasharray="8 6"
          />
          <FrameCornerFlourish
            x={gLayout.innerFrame.x + 10}
            y={gLayout.innerFrame.y + 10}
            rotateDeg={0}
            size={44}
            color="#9A6B2F"
          />
          <FrameCornerFlourish
            x={gLayout.innerFrame.x + gLayout.innerFrame.width - 10}
            y={gLayout.innerFrame.y + 10}
            rotateDeg={90}
            size={44}
            color="#9A6B2F"
          />
          <FrameCornerFlourish
            x={gLayout.innerFrame.x + gLayout.innerFrame.width - 10}
            y={gLayout.innerFrame.y + gLayout.innerFrame.height - 10}
            rotateDeg={180}
            size={44}
            color="#9A6B2F"
          />
          <FrameCornerFlourish
            x={gLayout.innerFrame.x + 10}
            y={gLayout.innerFrame.y + gLayout.innerFrame.height - 10}
            rotateDeg={270}
            size={44}
            color="#9A6B2F"
          />
        </g>

        {/* Orthogonal Rounded Tree Connectors (Authorized Upper Spine + Family Generations) */}
        <g>
          {gLayout.edges.map((edge) => {
            if (edge.isUpperSpineEdge) {
              return (
                <path
                  key={edge.id}
                  d={edge.pathD}
                  fill="none"
                  stroke="#9A6B2F"
                  strokeOpacity="0.88"
                  strokeWidth="3.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              );
            }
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
                strokeOpacity="0.72"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          })}
        </g>

        {/* Complete Unified Hierarchy Cards (Upper Authorized Stations + Verified Gaps + Real Family Members) */}
        {gLayout.nodes.map((item) => {
          if (item.nodeKind === 'verified_gap') {
            return (
              <VerifiedLineageGapBadge
                key={item.id}
                cx={item.x}
                cy={item.y + item.height / 2}
                width={item.width}
                height={item.height}
                text={item.node.name}
                fill="#FAF3E1"
                borderColor="#C69738"
                textColor="#6F4712"
                fontSize={item.fontSize}
              />
            );
          }

          const isUpperStation = item.nodeKind !== 'member';
          const palette =
            item.nodeKind === 'tribe'
              ? {
                  band: '#8C5E2A',
                  border: '#B6852C',
                  badgeBg: '#FAF0D7',
                  badgeText: '#6F4712',
                  cardBg: '#FFFDF7',
                }
              : item.nodeKind === 'branch'
                ? {
                    band: '#1E4D6B',
                    border: '#2A6387',
                    badgeBg: '#E7F1F7',
                    badgeText: '#163B52',
                    cardBg: '#FFFFFF',
                  }
                : item.nodeKind === 'family_house'
                  ? {
                      band: '#2E5239',
                      border: '#2E5239',
                      badgeBg: '#E7F2EB',
                      badgeText: '#21402B',
                      cardBg: '#FFFFFF',
                    }
                  : item.nodeKind === 'historical' || item.nodeKind === 'ancestor'
                    ? {
                        band: '#6B4C7A',
                        border: '#7F5C91',
                        badgeBg: '#F3ECF6',
                        badgeText: '#4F345C',
                        cardBg: '#FFFFFF',
                      }
                    : {
                        ...MODERN_GENERATION_PALETTE[
                          item.generationIndex % MODERN_GENERATION_PALETTE.length
                        ],
                        cardBg: '#FFFFFF',
                      };

          const cardX = item.x - item.width / 2;
          const cardY = item.y;
          const years = !isUpperStation && showGenerationYears ? formatNodeYears(item.node) : '';
          const deceasedMark =
            !isUpperStation && showDeceasedMarkers && item.node.isDeceased ? 'رحمه الله' : '';
          const subLine = isUpperStation
            ? item.nodeKind === 'tribe'
              ? 'الأصل القبلي الموثق'
              : item.nodeKind === 'family_house'
                ? 'نقطة اتصال الأسرة بعمود النسب'
                : 'محطة نسبية موثقة'
            : [showTitles ? item.node.title : '', years, deceasedMark]
                .filter(Boolean)
                .join(' · ');

          const topBadgeLabel = isUpperStation
            ? `${item.roleLabel || 'محطة نسبية'} · موثق ✓`
            : [
                item.isRoot ? 'الجد الجامع' : `الجيل ${item.generationIndex + 1}`,
                item.node.badge ? `✓ ${item.node.badge}` : '',
              ]
                .filter(Boolean)
                .join(' · ');

          const innerCardW = Math.max(60, item.width - 16);
          const fittedNameFont = fitArabicFontSize(
            item.node.name,
            item.fontSize,
            innerCardW - 12,
            12,
            0.55
          );
          const fittedSubFont = fitArabicFontSize(
            subLine,
            Math.max(11, Math.round(item.fontSize * 0.54)),
            innerCardW - 12,
            9,
            0.54
          );
          const fittedTopTagFont = fitArabicFontSize(
            topBadgeLabel,
            Math.max(11, Math.round(item.fontSize * 0.5)),
            innerCardW - 16,
            9,
            0.55
          );

          return (
            <g key={item.id} filter={`url(#${idPrefix}_softShadow)`}>
              <rect
                x={cardX}
                y={cardY}
                width={item.width}
                height={item.height}
                rx={14}
                fill={palette.cardBg}
                stroke={palette.border}
                strokeWidth={item.isRoot || item.nodeKind === 'tribe' ? 3.2 : 2}
              />
              {/* Generation / Hierarchy Tier Accent Top Bar */}
              <path
                d={`M ${cardX + 14} ${cardY} H ${cardX + item.width - 14} Q ${cardX + item.width} ${cardY} ${cardX + item.width} ${cardY + 14} V ${cardY + 12} H ${cardX} V ${cardY + 14} Q ${cardX} ${cardY} ${cardX + 14} ${cardY} Z`}
                fill={palette.band}
              />

              {/* Hard-Clipped Nested SVG Interior (textAnchor="middle" everywhere!) */}
              <svg
                x={cardX + 8}
                y={cardY + 12}
                width={innerCardW}
                height={Math.max(30, item.height - 16)}
                overflow="hidden"
              >
                {/* Centered Tier / Generation & Verification Pill */}
                <rect
                  x={innerCardW * 0.1}
                  y={6}
                  width={innerCardW * 0.8}
                  height={22}
                  rx={11}
                  fill={palette.badgeBg}
                />
                <text
                  x={innerCardW / 2}
                  y={17}
                  direction="rtl"
                  unicodeBidi="embed"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={palette.badgeText}
                  fontSize={fittedTopTagFont}
                  fontWeight="700"
                  className="jp-sans jp-rtl"
                >
                  {topBadgeLabel}
                </text>

                {/* Individual / Station Name Centered */}
                <text
                  x={innerCardW / 2}
                  y={(item.height - 16) * (subLine ? 0.54 : 0.62)}
                  direction="rtl"
                  unicodeBidi="embed"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#1F1F1C"
                  fontSize={fittedNameFont}
                  fontWeight="800"
                  className="jp-sans jp-rtl"
                >
                  {item.node.name}
                </text>

                {/* Subtitle / Years / Deceased Dignity Centered */}
                {subLine && (
                  <text
                    x={innerCardW / 2}
                    y={(item.height - 16) * 0.83}
                    direction="rtl"
                    unicodeBidi="embed"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#6E6458"
                    fontSize={fittedSubFont}
                    fontWeight="600"
                    className="jp-sans jp-rtl"
                  >
                    {subLine}
                  </text>
                )}
              </svg>
            </g>
          );
        })}

        {/* Symmetrical Bottom Documentary & Official Accreditation Boxes (BoundedHeritageBox) */}
        <BoundedHeritageBox
          idPrefix={idPrefix}
          boxKey="mod_doc"
          x={footerRightBoxX}
          y={gLayout.footerTopY}
          width={footerBoxW}
          height={164}
          title={
            bothEmptyCustom
              ? 'ملخص التوثيق العائلي'
              : 'ملخص التوثيق والمرجعية'
          }
          body={
            bothEmptyCustom
              ? resolvedMeta.historicalIntro
              : `${resolvedMeta.historicalIntro} المصادر: ${resolvedMeta.sourcesAndNotes}`
          }
          fill="#FFFFFF"
          borderColor="#D8C7B2"
          headerBg="#2E5239"
          headerTextColor="#FAF7F2"
          bodyTextColor="#1F1F1C"
          fontSize={gLayout.adaptiveFont.bodyBoxSize}
          maxLines={4}
        />
        <BoundedHeritageBox
          idPrefix={idPrefix}
          boxKey="mod_acc"
          x={footerLeftBoxX}
          y={gLayout.footerTopY}
          width={footerBoxW}
          height={164}
          title="صندوق الاعتماد وختم الإصدار الرسمي"
          body={`إعداد: ${resolvedMeta.preparedBy} · مراجعة: ${resolvedMeta.reviewedBy} · ${resolvedMeta.approvedFullLabel} · ${resolvedMeta.editionNumber} (${resolvedMeta.hijriDate} / ${resolvedMeta.gregorianDate})`}
          fill="#FFFFFF"
          borderColor="#D8C7B2"
          headerBg="#9A6B2F"
          headerTextColor="#FAF7F2"
          bodyTextColor="#1F1F1C"
          fontSize={gLayout.adaptiveFont.bodyBoxSize}
          maxLines={4}
        />

        {gLayout.nasabFriezeBand && (
          <RoyalContinuousNasabFrieze
            x={gLayout.nasabFriezeBand.x}
            y={gLayout.nasabFriezeBand.y}
            width={gLayout.nasabFriezeBand.width}
            height={gLayout.nasabFriezeBand.height}
            text={gLayout.nasabFriezeBand.text}
            bgFill="#FAF6EC"
            headerBg="#2E5239"
            borderColor="#9A6B2F"
            textColor="#1F1F1C"
            titleColor="#FAF7F2"
            scale={1}
          />
        )}

        <JuthoriVerificationStrip
          idPrefix={idPrefix}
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
      direction="rtl"
      style={{ direction: 'rtl' }}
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
                    y={badgeY}
                    direction="ltr"
                    textAnchor="middle"
                    dominantBaseline="central"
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
