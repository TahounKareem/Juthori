import React from 'react';
import { wrapArabicTextLines } from './treePosterLayoutEngine';

export interface OrnamentPalette {
  idPrefix: string;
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
        .jp-rtl   { direction: rtl; unicode-bidi: plaintext; }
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
        <stop offset="0%" stopColor="#EEE0C4" />
        <stop offset="55%" stopColor="#DEC69B" />
        <stop offset="100%" stopColor="#CCA974" />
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

      {/* Organic Wood Bark & Golden Tribal Boughs */}
      <linearGradient id={p('woodTrunk')} x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#3B200E" />
        <stop offset="22%" stopColor="#653B1E" />
        <stop offset="52%" stopColor="#522F16" />
        <stop offset="82%" stopColor="#6D4121" />
        <stop offset="100%" stopColor="#341B0B" />
      </linearGradient>

      <linearGradient id={p('woodBranch')} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#683D1E" />
        <stop offset="55%" stopColor="#4B2A13" />
        <stop offset="100%" stopColor="#331B0B" />
      </linearGradient>

      <linearGradient id={p('tribalGoldBranch')} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#E6BD5C" />
        <stop offset="50%" stopColor="#BA872B" />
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
 * 12-Petal Scalloped Islamic Shamsa Medallion (شمسة إسلامية مذهبة)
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
  const computedFont =
    fontSize || Math.max(12, Math.round(radius * (titleLines.length > 2 ? 0.19 : 0.25)));
  const lineH = computedFont * 1.32;
  const totalTextH =
    titleLines.length * lineH + (subtitle ? computedFont * 0.95 : 0);
  const startY = cy - totalTextH / 2 + computedFont * 0.82;

  return (
    <g filter={`url(#${idPrefix}_softShadow)`}>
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
      {/* Centered Arabic text */}
      {titleLines.map((line, i) => (
        <text
          key={i}
          x={cx}
          y={startY + i * lineH}
          textAnchor="middle"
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
          y={startY + titleLines.length * lineH + 2}
          textAnchor="middle"
          fill={variant === 'lapis' || variant === 'emerald' ? '#F5DE9B' : '#734D18'}
          fontSize={Math.max(10, Math.round(computedFont * 0.72))}
          fontWeight="600"
          className="jp-naskh jp-rtl"
        >
          {subtitle}
        </text>
      )}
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
  const verseLines = wrapArabicTextLines(quranVerse, 58, 2);

  return (
    <g>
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
        x={cx - crownW * 0.36}
        y={topY + 20 * scale}
        width={crownW * 0.72}
        height={84 * scale}
        rx={42 * scale}
        fill="#FCF7E8"
        stroke="#9A6D1D"
        strokeWidth={2.2 * scale}
      />
      <rect
        x={cx - crownW * 0.345}
        y={topY + 26 * scale}
        width={crownW * 0.69}
        height={72 * scale}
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

      {/* Quran Verse text */}
      {verseLines.map((line, i) => (
        <text
          key={i}
          x={cx}
          y={
            topY +
            (verseLines.length === 1 ? 68 : 54 + i * 28) * scale
          }
          textAnchor="middle"
          fill="#261A0A"
          fontSize={Math.round(21 * scale)}
          fontWeight="700"
          className="jp-serif jp-rtl"
        >
          {line}
        </text>
      ))}
    </g>
  );
};

/**
 * Botanical Pointed Leaf Node (ورقة شجر مدببة) with midrib vein & crisp Arabic name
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
  // Horizontal pointed botanical leaf centered at (0, 0)
  const leafD = [
    `M ${(-halfL).toFixed(1)} 0`,
    `C ${(-halfL * 0.55).toFixed(1)} ${(-halfW * 1.15).toFixed(1)}, ${(halfL * 0.55).toFixed(1)} ${(-halfW * 1.15).toFixed(1)}, ${halfL.toFixed(1)} 0`,
    `C ${(halfL * 0.55).toFixed(1)} ${(halfW * 1.15).toFixed(1)}, ${(-halfL * 0.55).toFixed(1)} ${(halfW * 1.15).toFixed(1)}, ${(-halfL).toFixed(1)} 0`,
    'Z',
  ].join(' ');

  const displayText = name.length > 18 ? `${name.slice(0, 17)}…` : name;

  return (
    <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${rotationDeg.toFixed(1)})`}>
      <path d={leafD} fill={fillUrl} stroke={strokeColor} strokeWidth="1.4" />
      {/* Subtle botanical midrib highlight */}
      <path
        d={`M ${(-halfL * 0.85).toFixed(1)} 0 Q 0 ${(-halfW * 0.12).toFixed(1)}, ${(halfL * 0.85).toFixed(1)} 0`}
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.18"
        strokeWidth="1"
      />
      <text
        x={0}
        y={subtitle ? -fontSize * 0.12 : fontSize * 0.32}
        textAnchor="middle"
        fill={textColor}
        fontSize={fontSize}
        fontWeight="700"
        className="jp-naskh jp-rtl"
      >
        {displayText}
      </text>
      {subtitle && (
        <text
          x={0}
          y={fontSize * 0.84}
          textAnchor="middle"
          fill={textColor}
          fillOpacity="0.86"
          fontSize={Math.max(8, Math.round(fontSize * 0.62))}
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
 * Decorative pure botanical background leaf (for Fruitful Medallions & Classic Emerald canopy lushness)
 */
export const DecorativeBotanicalLeaf: React.FC<{
  x: number;
  y: number;
  rotationDeg: number;
  scale: number;
  fill: string;
}> = ({ x, y, rotationDeg, scale, fill }) => {
  return (
    <g
      transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${rotationDeg.toFixed(1)}) scale(${scale.toFixed(2)})`}
      opacity="0.82"
    >
      <path
        d="M -34 0 C -18 -20, 18 -20, 36 0 C 18 20, -18 20, -34 0 Z"
        fill={fill}
        stroke="#154D26"
        strokeWidth="1"
      />
      <line
        x1="-28"
        y1="0"
        x2="30"
        y2="0"
        stroke="#E9F7EC"
        strokeOpacity="0.28"
        strokeWidth="1"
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
        fillOpacity="0.88"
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
        fillOpacity={customSealDataUrl ? '0.95' : '0'}
        stroke="#8C2D22"
        strokeWidth={Math.max(1.2, radius * 0.024)}
      />
      <text
        fill="#8C2D22"
        fontSize={Math.max(10, Math.round(radius * 0.17))}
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
        titleLines.map((line, i) => (
          <text
            key={i}
            x={cx}
            y={cy + (titleLines.length === 1 ? 6 : -4 + i * (radius * 0.23))}
            textAnchor="middle"
            fill="#8C2D22"
            fontSize={Math.max(11, Math.round(radius * 0.19))}
            fontWeight="800"
            className="jp-serif jp-rtl"
          >
            {line}
          </text>
        ))
      )}
      <text
        x={cx}
        y={cy + radius * 0.79}
        textAnchor="middle"
        fill="#8C2D22"
        fontSize={Math.max(10, Math.round(radius * 0.15))}
        fontWeight="700"
        className="jp-sans"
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
  const tipDir = side === 'right' ? -1 : 1; // Point toward central spine
  const tipX = x + tipDir * (halfW + 18);
  const lines = wrapArabicTextLines(text, 22, 2);

  const pathD = [
    `M ${tipX.toFixed(1)} ${y.toFixed(1)}`,
    `C ${(x + tipDir * halfW * 0.7).toFixed(1)} ${(y - halfH * 1.05).toFixed(1)}, ${(x - tipDir * halfW).toFixed(1)} ${(y - halfH * 1.05).toFixed(1)}, ${(x - tipDir * halfW).toFixed(1)} ${y.toFixed(1)}`,
    `C ${(x - tipDir * halfW).toFixed(1)} ${(y + halfH * 1.05).toFixed(1)}, ${(x + tipDir * halfW * 0.7).toFixed(1)} ${(y + halfH * 1.05).toFixed(1)}, ${tipX.toFixed(1)} ${y.toFixed(1)}`,
    'Z',
  ].join(' ');

  return (
    <g filter={`url(#${idPrefix}_softShadow)`}>
      <path
        d={pathD}
        fill="#FAF1DC"
        stroke="#B4852D"
        strokeWidth="1.8"
      />
      {lines.map((line, i) => (
        <text
          key={i}
          x={x - tipDir * 4}
          y={y + (lines.length === 1 ? 5 : -5 + i * 18)}
          textAnchor="middle"
          fill="#3B2814"
          fontSize="13.5"
          fontWeight="600"
          className="jp-naskh jp-rtl"
        >
          {line}
        </text>
      ))}
    </g>
  );
};

/**
 * Framed Heritage Documentary Box (لوحة تراثية للنصوص التوثيقية والهوامش والإصدار)
 */
export const HeritageEditorialBox: React.FC<{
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
}> = ({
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
  maxLines = 5,
}) => {
  const headerH = Math.max(30, fontSize * 1.9);
  const charsPerLine = Math.max(18, Math.floor((width - 36) / (fontSize * 0.56)));
  const lines = wrapArabicTextLines(body, charsPerLine, maxLines);
  const lineH = fontSize * 1.45;

  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={12}
        fill={fill}
        stroke={borderColor}
        strokeWidth={2}
      />
      <rect
        x={x + 5}
        y={y + 5}
        width={width - 10}
        height={height - 10}
        rx={8}
        fill="none"
        stroke={borderColor}
        strokeOpacity="0.42"
        strokeWidth={1}
      />
      {/* Header banner */}
      <path
        d={`M ${x + 12} ${y} H ${x + width - 12} Q ${x + width} ${y} ${x + width} ${y + 12} V ${y + headerH} H ${x} V ${y + 12} Q ${x} ${y} ${x + 12} ${y} Z`}
        fill={headerBg}
      />
      <text
        x={x + width / 2}
        y={y + headerH * 0.67}
        textAnchor="middle"
        fill={headerTextColor}
        fontSize={Math.round(fontSize * 1.04)}
        fontWeight="700"
        className="jp-sans jp-rtl"
      >
        {title}
      </text>
      {lines.map((line, i) => (
        <text
          key={i}
          x={x + width - 18}
          y={y + headerH + fontSize * 1.38 + i * lineH}
          textAnchor="end"
          fill={bodyTextColor}
          fontSize={fontSize}
          fontWeight="600"
          className="jp-naskh jp-rtl"
        >
          {line}
        </text>
      ))}
    </g>
  );
};

/**
 * Bottom Digital Verification Strip for Juthori Platform (بصمة التوثيق الرقمي لمنصة جذوري)
 */
export const JuthoriVerificationStrip: React.FC<{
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
  const cy = y + height * 0.64;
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
        strokeWidth="1.5"
      />
      <text
        x={x + width - 22}
        y={cy}
        textAnchor="end"
        fill={textColor}
        fontSize={fontSize}
        fontWeight="700"
        className="jp-sans jp-rtl"
      >
        بصمة التوثيق الرقمي — منصة جذوري للأنساب والإرث العائلي (Juthori.com)
      </text>
      <text
        x={x + width / 2}
        y={cy}
        textAnchor="middle"
        fill={textColor}
        fontSize={Math.round(fontSize * 0.94)}
        fontWeight="600"
        className="jp-sans jp-rtl"
      >
        {`${editionLabel}  ·  ${dateLabel}  ·  إجمالي الأفراد الموثقين: ${totalNodes}`}
      </text>
      <text
        x={x + 22}
        y={cy}
        textAnchor="start"
        fill={textColor}
        fontSize={Math.round(fontSize * 0.92)}
        fontWeight="700"
        fontFamily="'IBM Plex Mono', monospace"
      >
        {`VERIFIED: ${verificationCode}`}
      </text>
    </g>
  );
};
