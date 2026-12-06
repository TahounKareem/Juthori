import React from 'react';
import {
  wrapArabicLines,
  wrapArabicTextLines,
} from './treePosterLayoutEngine';

export interface OrnamentPalette {
  idPrefix: string;
}

/**
 * Compute an auto-fitted font size so an Arabic string never overflows `maxWidth`.
 */
export function fitArabicFontSize(
  text: string,
  baseFontSize: number,
  maxWidth: number,
  minFontSize = 10,
  charWidthFactor = 0.56
): number {
  const len = Math.max(1, (text || '').trim().length);
  const estimated = len * baseFontSize * charWidthFactor;
  if (estimated <= maxWidth) return baseFontSize;
  const scaled = Math.floor((maxWidth / (len * charWidthFactor)) * 0.96);
  return Math.max(minFontSize, Math.min(baseFontSize, scaled));
}

/**
 * Self-contained SVG <defs> and embedded Arabic typography styles for all 7 heritage poster templates.
 * Uses a sanitized unique idPrefix per SVG instance so multiple live previews never collide.
 */
export const HeritagePosterSvgDefs: React.FC<{
  idPrefix: string;
  hadithArcPathD?: string;
}> = ({ idPrefix, hadithArcPathD }) => {
  const p = (name: string) => `${idPrefix}_${name}`;

  return (
    <defs>
      <style>{`
        .jp-serif { font-family: 'Amiri', 'Scheherazade New', 'Noto Naskh Arabic', Georgia, serif; }
        .jp-naskh { font-family: 'Noto Naskh Arabic', 'Amiri', serif; }
        .jp-sans  { font-family: 'Cairo', 'IBM Plex Sans Arabic', 'Tajawal', sans-serif; }
        .jp-rtl   { direction: rtl; unicode-bidi: embed; }
        .jp-ltr   { direction: ltr; unicode-bidi: embed; }
      `}</style>

      {/* Gold Metallic & Parchment Gradients */}
      <linearGradient id={p('goldRoyal')} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#F6E29B" />
        <stop offset="35%" stopColor="#D6A643" />
        <stop offset="70%" stopColor="#9D6E1B" />
        <stop offset="100%" stopColor="#E9C66B" />
      </linearGradient>

      <linearGradient id={p('goldVertical')} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#F8E7A8" />
        <stop offset="45%" stopColor="#CFA03D" />
        <stop offset="100%" stopColor="#8E6015" />
      </linearGradient>

      <linearGradient id={p('goldSoft')} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#FDF4CE" />
        <stop offset="55%" stopColor="#E9C35A" />
        <stop offset="100%" stopColor="#C1902E" />
      </linearGradient>

      <linearGradient id={p('bronzeParchment')} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#EFE3CA" />
        <stop offset="55%" stopColor="#E1CCA5" />
        <stop offset="100%" stopColor="#CFB07C" />
      </linearGradient>

      <linearGradient id={p('ivoryCanvas')} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#FCF9F2" />
        <stop offset="50%" stopColor="#F8F2E4" />
        <stop offset="100%" stopColor="#F1E7D2" />
      </linearGradient>

      <linearGradient id={p('ottomanParchment')} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#F6EEDD" />
        <stop offset="45%" stopColor="#EFE3CC" />
        <stop offset="100%" stopColor="#E1CFAF" />
      </linearGradient>

      <linearGradient id={p('plumMargin')} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#AB89A6" />
        <stop offset="50%" stopColor="#9C7A97" />
        <stop offset="100%" stopColor="#7E5E7A" />
      </linearGradient>

      {/* Sculpted Warm Organic Wood Bark & Golden Tribal Boughs */}
      <linearGradient id={p('woodTrunk')} x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#3B200E" />
        <stop offset="22%" stopColor="#6B3F20" />
        <stop offset="50%" stopColor="#563117" />
        <stop offset="78%" stopColor="#724423" />
        <stop offset="100%" stopColor="#341B0B" />
      </linearGradient>

      <linearGradient id={p('woodBranch')} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#734522" />
        <stop offset="50%" stopColor="#522F15" />
        <stop offset="100%" stopColor="#361D0B" />
      </linearGradient>

      <linearGradient id={p('tribalGoldBranch')} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#ECC566" />
        <stop offset="50%" stopColor="#BD892C" />
        <stop offset="100%" stopColor="#855814" />
      </linearGradient>

      {/* Foliage & Fruit Medallion Gradients */}
      <linearGradient id={p('emeraldLeaf')} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#2C8A73" />
        <stop offset="55%" stopColor="#1F6F5C" />
        <stop offset="100%" stopColor="#12473B" />
      </linearGradient>

      <linearGradient id={p('classicLeaf')} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#359C55" />
        <stop offset="55%" stopColor="#217A3C" />
        <stop offset="100%" stopColor="#145026" />
      </linearGradient>

      <linearGradient id={p('najdiLeaf')} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#3B8953" />
        <stop offset="55%" stopColor="#266A3E" />
        <stop offset="100%" stopColor="#174728" />
      </linearGradient>

      <radialGradient id={p('fruitGold')} cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#FFF8C8" />
        <stop offset="48%" stopColor="#F6DF6B" />
        <stop offset="100%" stopColor="#D4A62D" />
      </radialGradient>

      <radialGradient id={p('yellowParent')} cx="35%" cy="30%" r="72%">
        <stop offset="0%" stopColor="#FFF2B3" />
        <stop offset="55%" stopColor="#ECC552" />
        <stop offset="100%" stopColor="#BA8923" />
      </radialGradient>

      <radialGradient id={p('lapisShamsa')} cx="38%" cy="32%" r="70%">
        <stop offset="0%" stopColor="#356FB8" />
        <stop offset="55%" stopColor="#1E4D8C" />
        <stop offset="100%" stopColor="#112D56" />
      </radialGradient>

      <radialGradient id={p('emeraldShamsa')} cx="38%" cy="32%" r="70%">
        <stop offset="0%" stopColor="#2D8A6B" />
        <stop offset="55%" stopColor="#1B5E47" />
        <stop offset="100%" stopColor="#0F3B2C" />
      </radialGradient>

      {/* Subtle Soft Shadow for Medallions and Cards */}
      <filter id={p('softShadow')} x="-15%" y="-15%" width="130%" height="130%">
        <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#2A1C0E" floodOpacity="0.16" />
      </filter>

      {/* PATTERN 1: Islamic 8-Point Star Lattice (Diwani & Classic Emerald) */}
      <pattern
        id={p('islamicStarPattern')}
        width="96"
        height="96"
        patternUnits="userSpaceOnUse"
      >
        <g fill="none" stroke="#C6A259" strokeWidth="0.9" opacity="0.22">
          <polygon points="48,8 59,37 88,48 59,59 48,88 37,59 8,48 37,37" />
          <rect x="26" y="26" width="44" height="44" transform="rotate(45 48 48)" />
          <circle cx="48" cy="48" r="10" />
          <path d="M 0 0 L 20 20 M 96 0 L 76 20 M 0 96 L 20 76 M 96 96 L 76 76" />
        </g>
      </pattern>

      {/* PATTERN 2: Bright Geometric Rosette (Fruitful Medallions) */}
      <pattern
        id={p('brightGeoPattern')}
        width="84"
        height="84"
        patternUnits="userSpaceOnUse"
      >
        <g fill="none" stroke="#D8BA6C" strokeWidth="0.85" opacity="0.24">
          <circle cx="42" cy="42" r="24" />
          <circle cx="0" cy="0" r="24" />
          <circle cx="84" cy="0" r="24" />
          <circle cx="0" cy="84" r="24" />
          <circle cx="84" cy="84" r="24" />
          <polygon points="42,24 54,42 42,60 30,42" />
        </g>
      </pattern>

      {/* PATTERN 3: Najdi Sadu Woven Diamond Motif */}
      <pattern
        id={p('saduPattern')}
        width="44"
        height="44"
        patternUnits="userSpaceOnUse"
      >
        <rect width="44" height="44" fill="#6F4521" />
        <polygon points="22,4 40,22 22,40 4,22" fill="none" stroke="#E8C988" strokeWidth="1.8" />
        <polygon points="22,11 33,22 22,33 11,22" fill="#9E3B25" stroke="#F5DFAA" strokeWidth="1.1" />
        <polygon points="22,17 27,22 22,27 17,22" fill="#F5E7C6" />
        <circle cx="4" cy="4" r="2" fill="#E8C988" />
        <circle cx="40" cy="4" r="2" fill="#E8C988" />
        <circle cx="4" cy="40" r="2" fill="#E8C988" />
        <circle cx="40" cy="40" r="2" fill="#E8C988" />
      </pattern>

      {/* PATTERN 4: Braided Gold Guilloche (Ottoman & Tribal) */}
      <pattern
        id={p('braidedGold')}
        width="36"
        height="36"
        patternUnits="userSpaceOnUse"
      >
        <rect width="36" height="36" fill="#B58429" />
        <path
          d="M 0 18 Q 9 4, 18 18 T 36 18 M 0 18 Q 9 32, 18 18 T 36 18"
          fill="none"
          stroke="#F7E39C"
          strokeWidth="2.4"
        />
        <circle cx="9" cy="18" r="2.2" fill="#6C460E" />
        <circle cx="27" cy="18" r="2.2" fill="#6C460E" />
      </pattern>

      {/* PATTERN 5: Subtle Archival Parchment Weave */}
      <pattern
        id={p('parchmentWeave')}
        width="64"
        height="64"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M 0 32 H 64 M 32 0 V 64"
          stroke="#B59B70"
          strokeWidth="0.5"
          opacity="0.16"
        />
        <circle cx="32" cy="32" r="1.2" fill="#9B7E4E" opacity="0.2" />
      </pattern>

      {/* Optional Hadith Curved Arc Path for Diwani Gold */}
      {hadithArcPathD && <path id={p('hadithArc')} d={hadithArcPathD} fill="none" />}
    </defs>
  );
};

/**
 * Auto-fitting, hard-clipped nested-SVG centered Arabic single-line text for banners, headers, and ribbons.
 * Uses nested <svg overflow="hidden"> + textAnchor="middle" + unicodeBidi="embed" (100% immune to RTL overflow).
 */
export const SmartBoundedCenterText: React.FC<{
  idPrefix: string;
  clipKey: string;
  cx: number;
  cy: number;
  maxWidth: number;
  boxHeight?: number;
  text: string;
  fontSize: number;
  minFontSize?: number;
  fill: string;
  fontWeight?: string | number;
  className?: string;
}> = ({
  cx,
  cy,
  maxWidth,
  boxHeight,
  text,
  fontSize,
  minFontSize = 11,
  fill,
  fontWeight = '700',
  className = 'jp-serif jp-rtl',
}) => {
  const safeW = Math.max(24, maxWidth);
  const fittedSize = fitArabicFontSize(text, fontSize, safeW - 18, minFontSize, 0.56);
  const clipH = Math.max(24, boxHeight || fittedSize * 2.4);
  return (
    <svg
      x={cx - safeW / 2}
      y={cy - clipH / 2}
      width={safeW}
      height={clipH}
      overflow="hidden"
    >
      <text
        x={safeW / 2}
        y={clipH / 2}
        direction="rtl"
        unicodeBidi="embed"
        textAnchor="middle"
        dominantBaseline="central"
        fill={fill}
        fontSize={fittedSize}
        fontWeight={fontWeight}
        className={className}
      >
        {text}
      </text>
    </svg>
  );
};

/**
 * 12-Petal Scalloped Islamic Shamsa Medallion (شمسة إسلامية مذهبة)
 * Equipped with circular <clipPath> and auto-fitted Arabic text so names never bleed outside.
 */
export const ShamsaMedallion: React.FC<{
  cx: number;
  cy: number;
  radius: number;
  idPrefix: string;
  variant?: 'gold' | 'lapis' | 'emerald' | 'cream' | 'bronze';
  titleLines?: string[];
  subtitle?: string;
  fontSize?: number;
}> = ({
  cx,
  cy,
  radius,
  idPrefix,
  variant = 'gold',
  titleLines = [],
  subtitle,
  fontSize,
}) => {
  const p = (name: string) => `url(#${idPrefix}_${name})`;
  const clipId = `${idPrefix}_shamsa_${Math.round(cx)}_${Math.round(cy)}_${Math.round(radius)}`;
  const petals = 12;
  const outerR = radius * 1.12;
  const innerR = radius * 0.94;
  const petalPoints: string[] = [];

  for (let i = 0; i < petals * 2; i++) {
    const angle = (i * Math.PI) / petals - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    petalPoints.push(
      `${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`
    );
  }

  const fillMap = {
    gold: p('goldSoft'),
    lapis: p('lapisShamsa'),
    emerald: p('emeraldShamsa'),
    cream: '#FAF4E6',
    bronze: p('bronzeParchment'),
  };
  const textFillMap = {
    gold: '#2A1B08',
    lapis: '#FAF2DA',
    emerald: '#FAF2DA',
    cream: '#2A1D0D',
    bronze: '#2A1A09',
  };

  const baseFont =
    fontSize || Math.max(12, Math.round(radius * (titleLines.length > 2 ? 0.19 : 0.27)));
  const longestLine = titleLines.reduce(
    (best, cur) => (cur.length > best.length ? cur : best),
    ''
  );
  const safeInnerDiameter = radius * 1.54;
  const computedFont = fitArabicFontSize(
    longestLine,
    baseFont,
    safeInnerDiameter,
    Math.max(9, Math.round(radius * 0.13)),
    0.55
  );

  const subFont = Math.max(9, Math.round(computedFont * 0.66));
  const lineH = computedFont * 1.3;
  const blockH =
    titleLines.length * lineH + (subtitle ? subFont * 1.25 : 0);
  const firstCenterY = cy - blockH / 2 + lineH * 0.5;

  return (
    <g filter={`url(#${idPrefix}_softShadow)`}>
      <defs>
        <clipPath id={clipId}>
          <circle cx={cx} cy={cy} r={radius * 0.84} />
        </clipPath>
      </defs>
      {/* Outer 12-petal scalloped halo */}
      <polygon
        points={petalPoints.join(' ')}
        fill={p('goldRoyal')}
        stroke="#7C5313"
        strokeWidth={Math.max(1.2, radius * 0.025)}
      />
      {/* Main medallion disk */}
      <circle
        cx={cx}
        cy={cy}
        r={radius * 0.91}
        fill={fillMap[variant]}
        stroke="#D8AC4C"
        strokeWidth={Math.max(1.5, radius * 0.032)}
      />
      {/* Inner calligraphic hair-ring */}
      <circle
        cx={cx}
        cy={cy}
        r={radius * 0.81}
        fill="none"
        stroke={variant === 'lapis' || variant === 'emerald' ? '#F3D683' : '#9F7122'}
        strokeWidth={Math.max(0.9, radius * 0.016)}
        strokeDasharray={`${Math.max(2, radius * 0.05)} ${Math.max(1.5, radius * 0.035)}`}
      />
      {/* Cardinal gold pearls */}
      {[0, 90, 180, 270].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        return (
          <circle
            key={deg}
            cx={cx + radius * 1.02 * Math.cos(rad)}
            cy={cy + radius * 1.02 * Math.sin(rad)}
            r={Math.max(2.2, radius * 0.048)}
            fill="#FCEAB0"
            stroke="#7C5313"
            strokeWidth="0.8"
          />
        );
      })}
      {/* Clipped, perfectly centered Arabic text */}
      <g clipPath={`url(#${clipId})`}>
        {titleLines.map((line, i) => (
          <text
            key={i}
            x={cx}
            y={firstCenterY + i * lineH}
            direction="rtl"
            textAnchor="middle"
            dominantBaseline="central"
            fill={textFillMap[variant]}
            fontSize={computedFont}
            fontWeight="700"
            className="jp-serif jp-rtl"
          >
            {line}
          </text>
        ))}
        {subtitle && (
          <text
            x={cx}
            y={firstCenterY + titleLines.length * lineH + subFont * 0.12}
            direction="rtl"
            textAnchor="middle"
            dominantBaseline="central"
            fill={variant === 'lapis' || variant === 'emerald' ? '#F5DE9B' : '#734D18'}
            fontSize={fitArabicFontSize(subtitle, subFont, safeInnerDiameter * 0.9, 8, 0.54)}
            fontWeight="700"
            className="jp-naskh jp-rtl"
          >
            {subtitle}
          </text>
        )}
      </g>
    </g>
  );
};

/**
 * Arched Top Gilded Vegetal Crown for Diwani Gold (تاج علوي مقوّس من الزخارف النباتية المذهّبة)
 */
export const RoyalDiwaniCrownArch: React.FC<{
  width: number;
  topY: number;
  scale: number;
  idPrefix: string;
  quranVerse: string;
}> = ({ width, topY, scale, idPrefix, quranVerse }) => {
  const cx = width / 2;
  const crownW = Math.min(width * 0.76, 1340 * scale);
  const crownH = 148 * scale;
  const halfW = crownW / 2;
  const p = (name: string) => `url(#${idPrefix}_${name})`;
  const cartoucheW = crownW * 0.72;
  const cartoucheH = 84 * scale;
  const cartoucheX = cx - cartoucheW / 2;
  const cartoucheY = topY + 20 * scale;
  const clipId = `${idPrefix}_crownVerseClip`;

  const verseLines = wrapArabicTextLines(quranVerse, 54, 2);
  const longest = verseLines.reduce((a, b) => (b.length > a.length ? b : a), '');
  const verseFont = fitArabicFontSize(
    longest,
    Math.round(21 * scale),
    cartoucheW - 44 * scale,
    Math.round(13 * scale),
    0.54
  );

  return (
    <g>
      <defs>
        <clipPath id={clipId}>
          <rect
            x={cartoucheX + 12 * scale}
            y={cartoucheY + 6 * scale}
            width={cartoucheW - 24 * scale}
            height={cartoucheH - 12 * scale}
            rx={32 * scale}
          />
        </clipPath>
      </defs>
      {/* Sweeping symmetrical gilded vegetal arch */}
      <path
        d={[
          `M ${(cx - halfW).toFixed(1)} ${(topY + crownH * 0.85).toFixed(1)}`,
          `C ${(cx - halfW * 0.72).toFixed(1)} ${(topY + crownH * 0.14).toFixed(1)}, ${(cx - halfW * 0.25).toFixed(1)} ${(topY - crownH * 0.08).toFixed(1)}, ${cx.toFixed(1)} ${(topY - crownH * 0.16).toFixed(1)}`,
          `C ${(cx + halfW * 0.25).toFixed(1)} ${(topY - crownH * 0.08).toFixed(1)}, ${(cx + halfW * 0.72).toFixed(1)} ${(topY + crownH * 0.14).toFixed(1)}, ${(cx + halfW).toFixed(1)} ${(topY + crownH * 0.85).toFixed(1)}`,
          `C ${(cx + halfW * 0.65).toFixed(1)} ${(topY + crownH * 0.44).toFixed(1)}, ${(cx + halfW * 0.25).toFixed(1)} ${(topY + crownH * 0.72).toFixed(1)}, ${cx.toFixed(1)} ${(topY + crownH * 0.78).toFixed(1)}`,
          `C ${(cx - halfW * 0.25).toFixed(1)} ${(topY + crownH * 0.72).toFixed(1)}, ${(cx - halfW * 0.65).toFixed(1)} ${(topY + crownH * 0.44).toFixed(1)}, ${(cx - halfW).toFixed(1)} ${(topY + crownH * 0.85).toFixed(1)}`,
          'Z',
        ].join(' ')}
        fill={p('goldRoyal')}
        stroke="#7D5412"
        strokeWidth={2 * scale}
        filter={`url(#${idPrefix}_softShadow)`}
      />

      {/* Inner ivory-gold cartouche for Quran Verse */}
      <rect
        x={cartoucheX}
        y={cartoucheY}
        width={cartoucheW}
        height={cartoucheH}
        rx={42 * scale}
        fill="#FCF7E8"
        stroke="#9A6D1D"
        strokeWidth={2.2 * scale}
      />
      <rect
        x={cartoucheX + 10 * scale}
        y={cartoucheY + 6 * scale}
        width={cartoucheW - 20 * scale}
        height={cartoucheH - 12 * scale}
        rx={36 * scale}
        fill="none"
        stroke="#D4A442"
        strokeWidth={1.1 * scale}
      />

      {/* Crown apex finial */}
      <polygon
        points={`${cx},${topY - 38 * scale} ${cx + 15 * scale},${topY - 12 * scale} ${cx},${topY + 6 * scale} ${cx - 15 * scale},${topY - 12 * scale}`}
        fill={p('goldSoft')}
        stroke="#7D5412"
        strokeWidth={1.5 * scale}
      />

      {/* Symmetrical Arabesque Side Scrolls */}
      {[-1, 1].map((dir) => (
        <g key={dir}>
          <path
            d={`M ${(cx + dir * crownW * 0.37).toFixed(1)} ${(topY + 62 * scale).toFixed(1)} Q ${(cx + dir * crownW * 0.45).toFixed(1)} ${(topY + 38 * scale).toFixed(1)}, ${(cx + dir * crownW * 0.48).toFixed(1)} ${(topY + 66 * scale).toFixed(1)} Q ${(cx + dir * crownW * 0.44).toFixed(1)} ${(topY + 86 * scale).toFixed(1)}, ${(cx + dir * crownW * 0.39).toFixed(1)} ${(topY + 74 * scale).toFixed(1)}`}
            fill="none"
            stroke="#FFF4CC"
            strokeWidth={2.2 * scale}
            strokeLinecap="round"
          />
          <circle
            cx={cx + dir * crownW * 0.43}
            cy={topY + 58 * scale}
            r={5.5 * scale}
            fill="#1F6F5C"
            stroke="#FCE9AE"
            strokeWidth={1.3 * scale}
          />
        </g>
      ))}

      {/* Clipped, perfectly centered Quran Verse text */}
      <g clipPath={`url(#${clipId})`}>
        {verseLines.map((line, i) => (
          <text
            key={i}
            x={cx}
            y={
              cartoucheY +
              cartoucheH / 2 +
              (verseLines.length === 1 ? 0 : (i - 0.5) * (verseFont * 1.42))
            }
            direction="rtl"
            textAnchor="middle"
            dominantBaseline="central"
            fill="#261A0A"
            fontSize={verseFont}
            fontWeight="700"
            className="jp-serif jp-rtl"
          >
            {line}
          </text>
        ))}
      </g>
    </g>
  );
};

/**
 * Botanical Pointed Leaf Node (ورقة شجر مدببة) with midrib vein & auto-fitted crisp Arabic name
 */
export const PointedLeafNode: React.FC<{
  x: number;
  y: number;
  length: number;
  width: number;
  rotationDeg: number;
  fillUrl: string;
  strokeColor: string;
  textColor: string;
  name: string;
  subtitle?: string;
  fontSize: number;
}> = ({
  x,
  y,
  length,
  width,
  rotationDeg,
  fillUrl,
  strokeColor,
  textColor,
  name,
  subtitle,
  fontSize,
}) => {
  const halfL = length * 0.54;
  const halfW = width * 0.56;
  const leafD = [
    `M ${(-halfL).toFixed(1)} 0`,
    `C ${(-halfL * 0.55).toFixed(1)} ${(-halfW * 1.15).toFixed(1)}, ${(halfL * 0.55).toFixed(1)} ${(-halfW * 1.15).toFixed(1)}, ${halfL.toFixed(1)} 0`,
    `C ${(halfL * 0.55).toFixed(1)} ${(halfW * 1.15).toFixed(1)}, ${(-halfL * 0.55).toFixed(1)} ${(halfW * 1.15).toFixed(1)}, ${(-halfL).toFixed(1)} 0`,
    'Z',
  ].join(' ');

  const displayText = name.length > 20 ? `${name.slice(0, 19)}…` : name;
  const fittedNameFont = fitArabicFontSize(
    displayText,
    fontSize,
    length * 0.84,
    Math.max(10, Math.round(fontSize * 0.65)),
    0.55
  );
  const subFont = Math.max(9, Math.round(fittedNameFont * 0.6));

  return (
    <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${rotationDeg.toFixed(1)})`}>
      <path d={leafD} fill={fillUrl} stroke={strokeColor} strokeWidth="1.6" />
      {/* Subtle botanical midrib highlight */}
      <path
        d={`M ${(-halfL * 0.84).toFixed(1)} 0 Q 0 ${(-halfW * 0.1).toFixed(1)}, ${(halfL * 0.84).toFixed(1)} 0`}
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.18"
        strokeWidth="1.1"
      />
      <text
        x={0}
        y={subtitle ? -fittedNameFont * 0.34 : 0}
        direction="rtl"
        textAnchor="middle"
        dominantBaseline="central"
        fill={textColor}
        fontSize={fittedNameFont}
        fontWeight="700"
        className="jp-naskh jp-rtl"
      >
        {displayText}
      </text>
      {subtitle && (
        <text
          x={0}
          y={fittedNameFont * 0.56}
          direction="rtl"
          textAnchor="middle"
          dominantBaseline="central"
          fill={textColor}
          fillOpacity="0.88"
          fontSize={subFont}
          fontWeight="600"
          className="jp-sans jp-rtl"
        >
          {subtitle}
        </text>
      )}
    </g>
  );
};

/**
 * Wood-Anchored Botanical Leaf with Petiole Stem (ورقة شجر متصلة بالغصن بعنق حقيقي)
 * Local origin (0, 0) sits directly on the wooden branch/twig curve (stemX, stemY),
 * growing outward along +X rotated by `rotationDeg` so ZERO leaves ever float in mid-air!
 */
export const DecorativeBotanicalLeaf: React.FC<{
  x: number;
  y: number;
  rotationDeg: number;
  scale: number;
  fill: string;
  stroke?: string;
  petioleStroke?: string;
}> = ({
  x,
  y,
  rotationDeg,
  scale,
  fill,
  stroke = '#154D26',
  petioleStroke = '#533015',
}) => {
  return (
    <g
      transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${rotationDeg.toFixed(1)}) scale(${scale.toFixed(2)})`}
    >
      {/* Petiole stem connecting wooden bark directly into the leaf base */}
      <path
        d="M -1 0 Q 5 -1.4, 11 0"
        fill="none"
        stroke={petioleStroke}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Sculpted pointed botanical leaf blade */}
      <path
        d="M 9 0 C 20 -15.5, 42 -15.5, 58 0 C 42 15.5, 20 15.5, 9 0 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.05"
        strokeLinejoin="round"
      />
      {/* Delicate midrib & lateral veins */}
      <path
        d="M 11 0 Q 32 -1.2, 53 0"
        fill="none"
        stroke="#E9F7EC"
        strokeOpacity="0.38"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <path
        d="M 24 0 L 31 -6 M 24 0 L 31 6 M 36 0 L 42 -5 M 36 0 L 42 5"
        fill="none"
        stroke="#E9F7EC"
        strokeOpacity="0.22"
        strokeWidth="0.8"
        strokeLinecap="round"
      />
    </g>
  );
};

/**
 * Official Circular Family / Tribal Stamp Seal (الختم الدائري الرسمي)
 */
export const OfficialCircularSeal: React.FC<{
  cx: number;
  cy: number;
  radius: number;
  idPrefix: string;
  sealTitle: string;
  subtitle?: string;
  customSealDataUrl?: string | null;
}> = ({
  cx,
  cy,
  radius,
  idPrefix,
  sealTitle,
  subtitle = 'وثيقة نسب معتمدة',
  customSealDataUrl,
}) => {
  const arcId = `${idPrefix}_sealArc_${Math.round(cx)}_${Math.round(cy)}`;
  const clipId = `${idPrefix}_sealClip_${Math.round(cx)}_${Math.round(cy)}`;
  const rText = radius * 0.72;
  const topArcD = `M ${(cx - rText).toFixed(1)} ${cy.toFixed(1)} A ${rText.toFixed(1)} ${rText.toFixed(1)} 0 0 1 ${(cx + rText).toFixed(1)} ${cy.toFixed(1)}`;
  const titleLines = wrapArabicTextLines(sealTitle, 14, 2);

  return (
    <g>
      <defs>
        <path id={arcId} d={topArcD} fill="none" />
        <clipPath id={clipId}>
          <circle cx={cx} cy={cy} r={radius * 0.54} />
        </clipPath>
      </defs>
      <circle
        cx={cx}
        cy={cy}
        r={radius}
        fill="#FAF5E8"
        fillOpacity="0.92"
        stroke="#8C2D22"
        strokeWidth={Math.max(2, radius * 0.045)}
      />
      <circle
        cx={cx}
        cy={cy}
        r={radius * 0.89}
        fill="none"
        stroke="#8C2D22"
        strokeWidth={Math.max(1, radius * 0.02)}
        strokeDasharray="4 3"
      />
      <circle
        cx={cx}
        cy={cy}
        r={radius * 0.56}
        fill="#FFFFFF"
        fillOpacity={customSealDataUrl ? '0.96' : '0'}
        stroke="#8C2D22"
        strokeWidth={Math.max(1.2, radius * 0.024)}
      />
      <text
        direction="rtl"
        fill="#8C2D22"
        fontSize={Math.max(10, Math.round(radius * 0.16))}
        fontWeight="700"
        className="jp-sans jp-rtl"
      >
        <textPath href={`#${arcId}`} startOffset="50%" textAnchor="middle">
          {subtitle}
        </textPath>
      </text>
      {customSealDataUrl ? (
        <image
          href={customSealDataUrl}
          x={cx - radius * 0.54}
          y={cy - radius * 0.54}
          width={radius * 1.08}
          height={radius * 1.08}
          preserveAspectRatio="xMidYMid slice"
          clipPath={`url(#${clipId})`}
        />
      ) : (
        <g clipPath={`url(#${clipId})`}>
          {titleLines.map((line, i) => (
            <text
              key={i}
              x={cx}
              y={
                cy +
                (titleLines.length === 1
                  ? 0
                  : (i - 0.5) * (radius * 0.24))
              }
              direction="rtl"
              textAnchor="middle"
              dominantBaseline="central"
              fill="#8C2D22"
              fontSize={Math.max(10, Math.round(radius * 0.18))}
              fontWeight="800"
              className="jp-serif jp-rtl"
            >
              {line}
            </text>
          ))}
        </g>
      )}
      <text
        x={cx}
        y={cy + radius * 0.75}
        direction="rtl"
        textAnchor="middle"
        dominantBaseline="central"
        fill="#8C2D22"
        fontSize={Math.max(9, Math.round(radius * 0.14))}
        fontWeight="700"
        className="jp-sans jp-rtl"
      >
        ✦ جذوري ✦
      </text>
    </g>
  );
};

/**
 * Ottoman Calligraphic Teardrop Cartouche (طرة إجاصية مخطوطة للتراجم)
 */
export const TeardropCartouche: React.FC<{
  x: number;
  y: number;
  width: number;
  height: number;
  side: 'right' | 'left';
  text: string;
  idPrefix: string;
}> = ({ x, y, width, height, side, text, idPrefix }) => {
  const halfW = width / 2;
  const halfH = height / 2;
  const tipDir = side === 'right' ? -1 : 1;
  const tipX = x + tipDir * (halfW + 18);
  const lines = wrapArabicTextLines(text, 22, 2);
  const clipId = `${idPrefix}_tear_${Math.round(x)}_${Math.round(y)}`;

  const pathD = [
    `M ${tipX.toFixed(1)} ${y.toFixed(1)}`,
    `C ${(x + tipDir * halfW * 0.7).toFixed(1)} ${(y - halfH * 1.05).toFixed(1)}, ${(x - tipDir * halfW).toFixed(1)} ${(y - halfH * 1.05).toFixed(1)}, ${(x - tipDir * halfW).toFixed(1)} ${y.toFixed(1)}`,
    `C ${(x - tipDir * halfW).toFixed(1)} ${(y + halfH * 1.05).toFixed(1)}, ${(x + tipDir * halfW * 0.7).toFixed(1)} ${(y + halfH * 1.05).toFixed(1)}, ${tipX.toFixed(1)} ${y.toFixed(1)}`,
    'Z',
  ].join(' ');

  return (
    <g filter={`url(#${idPrefix}_softShadow)`}>
      <defs>
        <clipPath id={clipId}>
          <path d={pathD} />
        </clipPath>
      </defs>
      <path d={pathD} fill="#FAF1DC" stroke="#B4852D" strokeWidth="1.8" />
      <g clipPath={`url(#${clipId})`}>
        {lines.map((line, i) => (
          <text
            key={i}
            x={x - tipDir * 4}
            y={y + (lines.length === 1 ? 0 : (i - 0.5) * 18)}
            direction="rtl"
            textAnchor="middle"
            dominantBaseline="central"
            fill="#3B2814"
            fontSize="13.5"
            fontWeight="600"
            className="jp-naskh jp-rtl"
          >
            {line}
          </text>
        ))}
      </g>
    </g>
  );
};

/**
 * Centered Ottoman Calligraphic Turra Plaque directly under major axial Sultanic Shamsas
 */
export const CenteredSultanicTurra: React.FC<{
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  idPrefix: string;
}> = ({ x, y, width, height, text, idPrefix }) => {
  const hw = width / 2;
  const hh = height / 2;
  const clipId = `${idPrefix}_turra_${Math.round(x)}_${Math.round(y)}`;
  const fittedFont = fitArabicFontSize(text, 15, width - 34, 11, 0.54);

  const pathD = [
    `M ${(x - hw).toFixed(1)} ${y.toFixed(1)}`,
    `Q ${(x - hw + 18).toFixed(1)} ${(y - hh).toFixed(1)}, ${(x - hw + 32).toFixed(1)} ${(y - hh).toFixed(1)}`,
    `H ${(x + hw - 32).toFixed(1)}`,
    `Q ${(x + hw - 18).toFixed(1)} ${(y - hh).toFixed(1)}, ${(x + hw).toFixed(1)} ${y.toFixed(1)}`,
    `Q ${(x + hw - 18).toFixed(1)} ${(y + hh).toFixed(1)}, ${(x + hw - 32).toFixed(1)} ${(y + hh).toFixed(1)}`,
    `H ${(x - hw + 32).toFixed(1)}`,
    `Q ${(x - hw + 18).toFixed(1)} ${(y + hh).toFixed(1)}, ${(x - hw).toFixed(1)} ${y.toFixed(1)}`,
    'Z',
  ].join(' ');

  return (
    <g filter={`url(#${idPrefix}_softShadow)`}>
      <defs>
        <clipPath id={clipId}>
          <path d={pathD} />
        </clipPath>
      </defs>
      <path d={pathD} fill="#FAF1DC" stroke="#B4852D" strokeWidth="1.9" />
      <circle cx={x - hw + 13} cy={y} r="3" fill="#B4852D" />
      <circle cx={x + hw - 13} cy={y} r="3" fill="#B4852D" />
      <text
        x={x}
        y={y}
        direction="rtl"
        textAnchor="middle"
        dominantBaseline="central"
        fill="#3A2510"
        fontSize={fittedFont}
        fontWeight="700"
        className="jp-naskh jp-rtl"
        clipPath={`url(#${clipId})`}
      >
        {text}
      </text>
    </g>
  );
};

/**
 * Centered Pear / Teardrop Ottoman Manuscript Cartouche (طُرّة مخطوطة إجاصية متمركزة لتوثيق النسب)
 * Rendered cleanly on the central axis `spineX` underneath linear Sultanic Shamsas.
 */
export const CenteredPearLineageCartouche: React.FC<{
  x: number;
  y: number;
  width: number;
  height: number;
  title: string;
  subtitle: string;
  idPrefix: string;
}> = ({ x, y, width, height, title, subtitle, idPrefix }) => {
  const hw = width / 2;
  const hh = height / 2;
  const topTipY = y - hh - 26;
  const bottomTipY = y + hh + 24;

  const outerD = [
    `M ${x.toFixed(1)} ${topTipY.toFixed(1)}`,
    `C ${(x + hw * 0.42).toFixed(1)} ${(y - hh * 0.92).toFixed(1)}, ${(x + hw).toFixed(1)} ${(y - hh * 0.56).toFixed(1)}, ${(x + hw).toFixed(1)} ${y.toFixed(1)}`,
    `C ${(x + hw).toFixed(1)} ${(y + hh * 0.64).toFixed(1)}, ${(x + hw * 0.38).toFixed(1)} ${(y + hh * 0.96).toFixed(1)}, ${x.toFixed(1)} ${bottomTipY.toFixed(1)}`,
    `C ${(x - hw * 0.38).toFixed(1)} ${(y + hh * 0.96).toFixed(1)}, ${(x - hw).toFixed(1)} ${(y + hh * 0.64).toFixed(1)}, ${(x - hw).toFixed(1)} ${y.toFixed(1)}`,
    `C ${(x - hw).toFixed(1)} ${(y - hh * 0.56).toFixed(1)}, ${(x - hw * 0.42).toFixed(1)} ${(y - hh * 0.92).toFixed(1)}, ${x.toFixed(1)} ${topTipY.toFixed(1)}`,
    'Z',
  ].join(' ');

  const innerW = Math.max(120, width - 92);
  const innerH = Math.max(56, height - 22);
  const titleFont = fitArabicFontSize(title, 24, innerW - 12, 14, 0.55);
  const subLines = wrapArabicTextLines(subtitle, Math.max(22, Math.floor(innerW / 10.5)), 2);

  return (
    <g filter={`url(#${idPrefix}_softShadow)`}>
      <path
        d={outerD}
        fill="#FBF2DE"
        stroke={`url(#${idPrefix}_goldRoyal)`}
        strokeWidth="4.2"
      />
      <path
        d={outerD}
        fill="none"
        stroke="#7B5C77"
        strokeWidth="1.2"
        strokeDasharray="6 4"
        transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(0.93) translate(${(-x).toFixed(1)}, ${(-y).toFixed(1)})`}
      />
      {/* Top & bottom gilded teardrop finials */}
      <circle cx={x} cy={topTipY} r="6.5" fill={`url(#${idPrefix}_goldRoyal)`} stroke="#5C3B0C" strokeWidth="1.3" />
      <circle cx={x} cy={bottomTipY} r="6.5" fill={`url(#${idPrefix}_goldRoyal)`} stroke="#5C3B0C" strokeWidth="1.3" />

      <svg
        x={x - innerW / 2}
        y={y - innerH / 2}
        width={innerW}
        height={innerH}
        overflow="hidden"
      >
        <text
          x={innerW / 2}
          y={innerH * 0.34}
          direction="rtl"
          unicodeBidi="embed"
          textAnchor="middle"
          dominantBaseline="central"
          fill="#1E4D8C"
          fontSize={titleFont}
          fontWeight="800"
          className="jp-serif jp-rtl"
        >
          {title}
        </text>
        <line
          x1={innerW * 0.22}
          y1={innerH * 0.53}
          x2={innerW * 0.78}
          y2={innerH * 0.53}
          stroke="#C69738"
          strokeWidth="1.5"
        />
        {subLines.map((line, i) => (
          <text
            key={i}
            x={innerW / 2}
            y={innerH * (subLines.length === 1 ? 0.74 : 0.67 + i * 0.21)}
            direction="rtl"
            unicodeBidi="embed"
            textAnchor="middle"
            dominantBaseline="central"
            fill="#4B3215"
            fontSize={16}
            fontWeight="700"
            className="jp-naskh jp-rtl"
          >
            {line}
          </text>
        ))}
      </svg>
    </g>
  );
};

export interface BoundedHeritageBoxProps {
  idPrefix?: string;
  boxKey?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  title: string;
  body: string;
  fill: string;
  borderColor: string;
  headerBg: string;
  headerTextColor: string;
  bodyTextColor: string;
  fontSize: number;
  maxLines?: number;
  rx?: number;
  /** Kept for backwards compatibility; all lines are strictly centered via nested SVG + textAnchor="middle" */
  align?: 'right' | 'center';
  /** Optional left-side clearance (e.g. when a circular seal sits inside the lower-left corner) */
  reserveLeftWidth?: number;
}

export type SmartBoundedDocBoxProps = BoundedHeritageBoxProps;

/**
 * BoundedHeritageBox (Hard-Clipped Nested SVG Documentary & Accreditation Box):
 * - Eliminates the browser RTL textAnchor="start"/"end" overflow bug 100%!
 * - Places both title and wrapped body inside hard-clipped nested `<svg x={...} y={...} width={...} height={...} overflow="hidden">`
 *   whose local coordinate space runs strictly [0 .. innerW].
 * - Renders EVERY line at `x={innerW / 2}` with `textAnchor="middle"`, `direction="rtl"`, and `unicodeBidi="embed"`,
 *   which is mathematically immune to RTL/LTR inversion across Chrome, Safari, Firefox, PNG, and PDF exports!
 */
export const BoundedHeritageBox: React.FC<BoundedHeritageBoxProps> = ({
  x,
  y,
  width,
  height,
  title,
  body,
  fill,
  borderColor,
  headerBg,
  headerTextColor,
  bodyTextColor,
  fontSize,
  maxLines = 8,
  rx = 12,
  reserveLeftWidth = 0,
}) => {
  const padX = Math.max(16, Math.round(fontSize * 0.95));
  const padY = Math.max(10, Math.round(fontSize * 0.6));
  const headerH = Math.max(34, Math.round(fontSize * 1.98));

  const headerInnerW = Math.max(40, width - padX * 2);
  const headerInnerH = Math.max(20, headerH - 4);
  const titleFontSize = fitArabicFontSize(
    title,
    Math.round(fontSize * 1.02),
    headerInnerW - 12,
    Math.max(11, Math.round(fontSize * 0.68)),
    0.56
  );

  // Local nested SVG box for body content (shifted right if a circular seal occupies the lower-left)
  const contentX = x + padX + reserveLeftWidth;
  const contentY = y + headerH + padY;
  const innerW = Math.max(70, width - padX * 2 - reserveLeftWidth);
  const contentH = Math.max(24, height - headerH - padY * 2);

  // Iterative Auto-Fit Font Size using wrapArabicLines(body, charsPerLine)
  const minFont = Math.max(10, Math.round(fontSize * 0.6));
  let currentFont = fontSize;
  let fittedLines: string[] = [];
  let lineHeight = currentFont * 1.52;

  while (currentFont >= minFont) {
    lineHeight = currentFont * 1.52;
    const charsPerLine = Math.max(10, Math.floor((innerW - 12) / (currentFont * 0.56)));
    const maxLinesFit = Math.max(1, Math.min(maxLines, Math.floor(contentH / lineHeight)));
    const wrappedAll = wrapArabicLines(body, charsPerLine);

    if (wrappedAll.length <= maxLinesFit || currentFont === minFont) {
      fittedLines = wrapArabicTextLines(body, charsPerLine, maxLinesFit);
      break;
    }
    currentFont -= 1;
  }

  const totalTextBlockH = fittedLines.length * lineHeight;
  const localFirstLineY =
    Math.max(0, (contentH - totalTextBlockH) * 0.5) + lineHeight * 0.5;

  return (
    <g>
      {/* Outer & inner museum borders */}
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={rx}
        fill={fill}
        stroke={borderColor}
        strokeWidth={2}
      />
      <rect
        x={x + 5}
        y={y + 5}
        width={Math.max(8, width - 10)}
        height={Math.max(8, height - 10)}
        rx={Math.max(2, rx - 4)}
        fill="none"
        stroke={borderColor}
        strokeOpacity="0.42"
        strokeWidth={1}
      />

      {/* Header banner */}
      <path
        d={`M ${x + rx} ${y} H ${x + width - rx} Q ${x + width} ${y} ${x + width} ${y + rx} V ${y + headerH} H ${x} V ${y + rx} Q ${x} ${y} ${x + rx} ${y} Z`}
        fill={headerBg}
      />

      {/* Hard-clipped nested SVG for Header Title (local 0..headerInnerW, textAnchor="middle") */}
      <svg
        x={x + padX}
        y={y + 2}
        width={headerInnerW}
        height={headerInnerH}
        overflow="hidden"
      >
        <text
          x={headerInnerW / 2}
          y={headerInnerH / 2}
          direction="rtl"
          unicodeBidi="embed"
          textAnchor="middle"
          dominantBaseline="central"
          fill={headerTextColor}
          fontSize={titleFontSize}
          fontWeight="700"
          className="jp-sans jp-rtl"
        >
          {title}
        </text>
      </svg>

      {/* Hard-clipped nested SVG for Multi-Line Body Text (local 0..innerW, textAnchor="middle") */}
      <svg
        x={contentX}
        y={contentY}
        width={innerW}
        height={contentH}
        overflow="hidden"
      >
        {fittedLines.map((line, i) => (
          <text
            key={i}
            x={innerW / 2}
            y={localFirstLineY + i * lineHeight}
            direction="rtl"
            unicodeBidi="embed"
            textAnchor="middle"
            dominantBaseline="central"
            fill={bodyTextColor}
            fontSize={currentFont}
            fontWeight="600"
            className="jp-naskh jp-rtl"
          >
            {line}
          </text>
        ))}
      </svg>
    </g>
  );
};

/** Backwards-compatible aliases pointing straight to BoundedHeritageBox */
export const SmartBoundedDocBox = BoundedHeritageBox;
export const HeritageEditorialBox = BoundedHeritageBox;

/**
 * Bottom Digital Verification Strip for Juthori Platform (بصمة التوثيق الرقمي لمنصة جذوري)
 * Uses 3 hard-clipped nested `<svg overflow="hidden">` zones with `textAnchor="middle"` — zero start/end RTL bugs!
 */
export const JuthoriVerificationStrip: React.FC<{
  idPrefix?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  bgFill: string;
  textColor: string;
  borderColor: string;
  verificationCode: string;
  editionLabel: string;
  dateLabel: string;
  totalNodes: number;
  fontSize: number;
}> = ({
  x,
  y,
  width,
  height,
  bgFill,
  textColor,
  borderColor,
  verificationCode,
  editionLabel,
  dateLabel,
  totalNodes,
  fontSize,
}) => {
  const padX = Math.max(12, Math.round(height * 0.35));
  const innerW = Math.max(120, width - padX * 2);
  const leftZoneW = innerW * 0.27;
  const centerZoneW = innerW * 0.38;
  const rightZoneW = innerW * 0.35;

  const rightText = 'بصمة التوثيق الرقمي — منصة جذوري';
  const centerText = `${editionLabel} · ${dateLabel} · الأفراد: ${totalNodes}`;
  const leftText = `VERIFIED: ${verificationCode}`;

  const rightFont = fitArabicFontSize(rightText, fontSize, rightZoneW - 14, 10, 0.56);
  const centerFont = fitArabicFontSize(centerText, Math.round(fontSize * 0.94), centerZoneW - 14, 10, 0.56);
  const leftFont = fitArabicFontSize(leftText, Math.round(fontSize * 0.9), leftZoneW - 14, 9, 0.6);

  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={8}
        fill={bgFill}
        stroke={borderColor}
        strokeWidth="1.6"
      />

      {/* Left Zone: Verification Code (nested SVG + textAnchor="middle") */}
      <svg x={x + padX} y={y} width={leftZoneW} height={height} overflow="hidden">
        <text
          x={leftZoneW / 2}
          y={height / 2}
          direction="ltr"
          unicodeBidi="embed"
          textAnchor="middle"
          dominantBaseline="central"
          fill={textColor}
          fontSize={leftFont}
          fontWeight="700"
          fontFamily="'IBM Plex Mono', monospace"
          className="jp-ltr"
        >
          {leftText}
        </text>
      </svg>

      {/* Center Zone: Edition, Date & Count (nested SVG + textAnchor="middle") */}
      <svg
        x={x + padX + leftZoneW}
        y={y}
        width={centerZoneW}
        height={height}
        overflow="hidden"
      >
        <text
          x={centerZoneW / 2}
          y={height / 2}
          direction="rtl"
          unicodeBidi="embed"
          textAnchor="middle"
          dominantBaseline="central"
          fill={textColor}
          fontSize={centerFont}
          fontWeight="600"
          className="jp-sans jp-rtl"
        >
          {centerText}
        </text>
      </svg>

      {/* Right Zone: Brand Seal Label (nested SVG + textAnchor="middle") */}
      <svg
        x={x + padX + leftZoneW + centerZoneW}
        y={y}
        width={rightZoneW}
        height={height}
        overflow="hidden"
      >
        <text
          x={rightZoneW / 2}
          y={height / 2}
          direction="rtl"
          unicodeBidi="embed"
          textAnchor="middle"
          dominantBaseline="central"
          fill={textColor}
          fontSize={rightFont}
          fontWeight="700"
          className="jp-sans jp-rtl"
        >
          {rightText}
        </text>
      </svg>
    </g>
  );
};

/**
 * Subtle Non-Botanical Islamic Arabesque Medallion Ring (`SubtleArabesqueCrestHalo`)
 * Frames compact founding-family crests (1–5 real individuals) with quiet museum-grade
 * geometric heritage poise — ZERO empty botanical leaves or fake branches!
 */
export const SubtleArabesqueCrestHalo: React.FC<{
  cx: number;
  cy: number;
  outerRadius: number;
  innerRadius: number;
  primaryColor?: string;
  accentColor?: string;
  scale?: number;
}> = ({
  cx,
  cy,
  outerRadius,
  innerRadius,
  primaryColor = '#C69738',
  accentColor = '#1F6F5C',
  scale = 1,
}) => {
  const petals = 16;
  const starPts: string[] = [];
  const innerStarPts: string[] = [];
  for (let i = 0; i < petals * 2; i++) {
    const ang = (i * Math.PI) / petals - Math.PI / 2;
    const r = i % 2 === 0 ? outerRadius : outerRadius * 0.915;
    starPts.push(`${(cx + r * Math.cos(ang)).toFixed(1)},${(cy + r * Math.sin(ang)).toFixed(1)}`);
    const r2 = i % 2 === 0 ? innerRadius * 1.04 : innerRadius * 0.95;
    innerStarPts.push(`${(cx + r2 * Math.cos(ang)).toFixed(1)},${(cy + r2 * Math.sin(ang)).toFixed(1)}`);
  }

  return (
    <g pointerEvents="none" opacity="0.34">
      {/* Soft radial sunlit parchment aura */}
      <circle
        cx={cx}
        cy={cy}
        r={outerRadius * 1.03}
        fill={primaryColor}
        fillOpacity="0.06"
      />
      {/* Outer 16-point gilded Arabesque geometric polygon */}
      <polygon
        points={starPts.join(' ')}
        fill="none"
        stroke={primaryColor}
        strokeWidth={2.2 * scale}
      />
      {/* Fine concentric ceremonial hairline rings */}
      <circle
        cx={cx}
        cy={cy}
        r={outerRadius * 0.915}
        fill="none"
        stroke={primaryColor}
        strokeWidth={1.2 * scale}
        strokeDasharray={`${8 * scale} ${5 * scale}`}
      />
      <circle
        cx={cx}
        cy={cy}
        r={innerRadius}
        fill="none"
        stroke={accentColor}
        strokeWidth={1.3 * scale}
        strokeOpacity="0.72"
      />
      <polygon
        points={innerStarPts.join(' ')}
        fill="none"
        stroke={primaryColor}
        strokeWidth={1.1 * scale}
      />
      {/* 16 cardinal & intercardinal miniature gilded diamond finials along the ring */}
      {Array.from({ length: petals }).map((_, i) => {
        const ang = (i * 2 * Math.PI) / petals - Math.PI / 2;
        const px = cx + outerRadius * 0.96 * Math.cos(ang);
        const py = cy + outerRadius * 0.96 * Math.sin(ang);
        return (
          <circle
            key={i}
            cx={px}
            cy={py}
            r={i % 2 === 0 ? 4.2 * scale : 2.6 * scale}
            fill={i % 2 === 0 ? primaryColor : accentColor}
          />
        );
      })}
    </g>
  );
};

/**
 * Dignified Verified Lineage Gap Connector Badge (`⋯ اتصال نسبي موثق ⋯`)
 * Rendered between two open root stations when Basic tier has locked intermediate links —
 * conveys authenticated continuity cleanly while revealing ZERO locked names!
 */
export const VerifiedLineageGapBadge: React.FC<{
  cx: number;
  cy: number;
  width: number;
  height: number;
  text?: string;
  fill?: string;
  borderColor?: string;
  textColor?: string;
  fontSize?: number;
}> = ({
  cx,
  cy,
  width,
  height,
  text = '⋯ اتصال نسبي موثق ⋯',
  fill = '#FAF2DF',
  borderColor = '#C59B43',
  textColor = '#6F4712',
  fontSize = 15,
}) => {
  const fitted = fitArabicFontSize(text, fontSize, width - 22, 10, 0.54);
  return (
    <g>
      <rect
        x={cx - width / 2}
        y={cy - height / 2}
        width={width}
        height={height}
        rx={height / 2}
        fill={fill}
        stroke={borderColor}
        strokeWidth={1.7}
        strokeDasharray="6 4"
      />
      <svg
        x={cx - width / 2 + 8}
        y={cy - height / 2}
        width={Math.max(40, width - 16)}
        height={height}
        overflow="hidden"
      >
        <text
          x={Math.max(40, width - 16) / 2}
          y={height / 2}
          direction="rtl"
          unicodeBidi="embed"
          textAnchor="middle"
          dominantBaseline="central"
          fill={textColor}
          fontSize={fitted}
          fontWeight="700"
          className="jp-naskh jp-rtl"
        >
          {text}
        </text>
      </svg>
    </g>
  );
};

/**
 * Museum-Grade `Royal Continuous Nasab Frieze` (`إفريز عمود النسب السلطاني المذهّب`)
 * Displays complete unbroken historical lineage up to آدم عليه السلام (30–60+ ancestors)
 * across crisp multi-line gilded calligraphy at the base of the poster without overcrowding the trunk!
 */
export const RoyalContinuousNasabFrieze: React.FC<{
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  title?: string;
  bgFill?: string;
  headerBg?: string;
  borderColor?: string;
  textColor?: string;
  titleColor?: string;
  scale?: number;
}> = ({
  x,
  y,
  width,
  height,
  text,
  title = '✦ إفريز عمود النسب السلطاني المتصل ✦',
  bgFill = '#FAF2DC',
  headerBg = '#1F5C49',
  borderColor = '#C69738',
  textColor = '#241709',
  titleColor = '#FAF2DC',
  scale = 1,
}) => {
  const headerH = Math.max(28, Math.round(30 * scale));
  const padX = Math.max(20, Math.round(24 * scale));
  const padY = Math.max(6, Math.round(8 * scale));
  const innerW = Math.max(120, width - padX * 2);
  const innerH = Math.max(36, height - headerH - padY * 2);

  // Iterative auto-fit font sizing so 15–75 ancestor names wrap gracefully inside the frieze
  let currentFont = Math.round(18 * scale);
  const minFont = Math.max(10, Math.round(11 * scale));
  let lines: string[] = [];
  let lineH = currentFont * 1.42;

  while (currentFont >= minFont) {
    lineH = currentFont * 1.42;
    const charsPerLine = Math.max(26, Math.floor((innerW - 14) / (currentFont * 0.53)));
    const maxLinesFit = Math.max(1, Math.min(5, Math.floor(innerH / lineH)));
    const wrappedAll = wrapArabicLines(text, charsPerLine);
    if (wrappedAll.length <= maxLinesFit || currentFont === minFont) {
      lines = wrapArabicTextLines(text, charsPerLine, maxLinesFit);
      break;
    }
    currentFont -= 1;
  }

  const totalTextH = lines.length * lineH;
  const firstLineY = Math.max(0, (innerH - totalTextH) * 0.5) + lineH * 0.5;
  const titleFont = fitArabicFontSize(title, Math.round(15 * scale), innerW - 20, 10, 0.56);

  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={12 * scale}
        fill={bgFill}
        stroke={borderColor}
        strokeWidth={2.4 * scale}
      />
      <rect
        x={x + 5 * scale}
        y={y + 5 * scale}
        width={width - 10 * scale}
        height={height - 10 * scale}
        rx={8 * scale}
        fill="none"
        stroke={borderColor}
        strokeOpacity="0.45"
        strokeWidth={1.1 * scale}
      />
      {/* Top gilded frieze header band */}
      <path
        d={`M ${x + 12 * scale} ${y} H ${x + width - 12 * scale} Q ${x + width} ${y} ${x + width} ${y + 12 * scale} V ${y + headerH} H ${x} V ${y + 12 * scale} Q ${x} ${y} ${x + 12 * scale} ${y} Z`}
        fill={headerBg}
      />
      <svg x={x + padX} y={y + 1} width={innerW} height={headerH - 2} overflow="hidden">
        <text
          x={innerW / 2}
          y={(headerH - 2) / 2}
          direction="rtl"
          unicodeBidi="embed"
          textAnchor="middle"
          dominantBaseline="central"
          fill={titleColor}
          fontSize={titleFont}
          fontWeight="700"
          className="jp-serif jp-rtl"
        >
          {title}
        </text>
      </svg>

      {/* Hard-clipped nested SVG for centered multi-line Arabic Nasab prose */}
      <svg
        x={x + padX}
        y={y + headerH + padY}
        width={innerW}
        height={innerH}
        overflow="hidden"
      >
        {lines.map((line, i) => (
          <text
            key={i}
            x={innerW / 2}
            y={firstLineY + i * lineH}
            direction="rtl"
            unicodeBidi="embed"
            textAnchor="middle"
            dominantBaseline="central"
            fill={textColor}
            fontSize={currentFont}
            fontWeight="700"
            className="jp-naskh jp-rtl"
          >
            {line}
          </text>
        ))}
      </svg>
    </g>
  );
};

/**
 * Top Gilded Sultanic Narrative Cartouche (`قلادة سردية مذهّبة في صدر الطومار أعلى شمسة الجد الجامع`)
 * Exclusive to Template 6 (`ottoman_scroll`) when Full Adam / extended upper lineage is displayed!
 */
export const RoyalSultanicNasabCartouche: React.FC<{
  x: number;
  y: number;
  width: number;
  height: number;
  title: string;
  text: string;
  idPrefix: string;
}> = ({ x, y, width, height, title, text, idPrefix }) => {
  const hw = width / 2;
  const hh = height / 2;
  const sideNotch = 34;

  const pathD = [
    `M ${(x - hw).toFixed(1)} ${y.toFixed(1)}`,
    `Q ${(x - hw + sideNotch * 0.6).toFixed(1)} ${(y - hh).toFixed(1)}, ${(x - hw + sideNotch + 16).toFixed(1)} ${(y - hh).toFixed(1)}`,
    `H ${(x + hw - sideNotch - 16).toFixed(1)}`,
    `Q ${(x + hw - sideNotch * 0.6).toFixed(1)} ${(y - hh).toFixed(1)}, ${(x + hw).toFixed(1)} ${y.toFixed(1)}`,
    `Q ${(x + hw - sideNotch * 0.6).toFixed(1)} ${(y + hh).toFixed(1)}, ${(x + hw - sideNotch - 16).toFixed(1)} ${(y + hh).toFixed(1)}`,
    `H ${(x - hw + sideNotch + 16).toFixed(1)}`,
    `Q ${(x - hw + sideNotch * 0.6).toFixed(1)} ${(y + hh).toFixed(1)}, ${(x - hw).toFixed(1)} ${y.toFixed(1)}`,
    'Z',
  ].join(' ');

  const innerW = Math.max(180, width - sideNotch * 2 - 42);
  const titleH = 30;
  const bodyH = Math.max(48, height - titleH - 22);

  let currentFont = 17;
  const minFont = 11;
  let lines: string[] = [];
  let lineH = currentFont * 1.44;
  while (currentFont >= minFont) {
    lineH = currentFont * 1.44;
    const chars = Math.max(24, Math.floor((innerW - 14) / (currentFont * 0.53)));
    const maxL = Math.max(1, Math.min(5, Math.floor(bodyH / lineH)));
    const all = wrapArabicLines(text, chars);
    if (all.length <= maxL || currentFont === minFont) {
      lines = wrapArabicTextLines(text, chars, maxL);
      break;
    }
    currentFont -= 1;
  }

  const totalTextH = lines.length * lineH;
  const firstY = Math.max(0, (bodyH - totalTextH) * 0.5) + lineH * 0.5;

  return (
    <g filter={`url(#${idPrefix}_softShadow)`}>
      <path
        d={pathD}
        fill="#FBF1D9"
        stroke={`url(#${idPrefix}_goldRoyal)`}
        strokeWidth="3.8"
      />
      <path
        d={pathD}
        fill="none"
        stroke="#1E4D8C"
        strokeWidth="1.2"
        strokeDasharray="6 4"
        transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(0.96, 0.90) translate(${(-x).toFixed(1)}, ${(-y).toFixed(1)})`}
      />
      <circle cx={x - hw + 14} cy={y} r="5.5" fill={`url(#${idPrefix}_goldRoyal)`} stroke="#5C3B0C" strokeWidth="1.2" />
      <circle cx={x + hw - 14} cy={y} r="5.5" fill={`url(#${idPrefix}_goldRoyal)`} stroke="#5C3B0C" strokeWidth="1.2" />

      {/* Title band */}
      <svg x={x - innerW / 2} y={y - hh + 8} width={innerW} height={titleH} overflow="hidden">
        <text
          x={innerW / 2}
          y={titleH / 2}
          direction="rtl"
          unicodeBidi="embed"
          textAnchor="middle"
          dominantBaseline="central"
          fill="#1E4D8C"
          fontSize={fitArabicFontSize(title, 18, innerW - 16, 12, 0.56)}
          fontWeight="800"
          className="jp-serif jp-rtl"
        >
          ✦ {title} ✦
        </text>
      </svg>
      <line
        x1={x - innerW * 0.34}
        y1={y - hh + titleH + 10}
        x2={x + innerW * 0.34}
        y2={y - hh + titleH + 10}
        stroke="#C69738"
        strokeWidth="1.4"
      />

      {/* Multi-line unbroken Nasab prose */}
      <svg
        x={x - innerW / 2}
        y={y - hh + titleH + 14}
        width={innerW}
        height={bodyH}
        overflow="hidden"
      >
        {lines.map((line, i) => (
          <text
            key={i}
            x={innerW / 2}
            y={firstY + i * lineH}
            direction="rtl"
            unicodeBidi="embed"
            textAnchor="middle"
            dominantBaseline="central"
            fill="#32200D"
            fontSize={currentFont}
            fontWeight="700"
            className="jp-naskh jp-rtl"
          >
            {line}
          </text>
        ))}
      </svg>
    </g>
  );
};

