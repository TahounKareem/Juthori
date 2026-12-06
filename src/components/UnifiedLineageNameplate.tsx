import React from 'react';
import { CheckCircle2, Sparkles } from 'lucide-react';

export type UnifiedNameplateVariant =
  | 'summit'
  | 'root'
  | 'direct_family'
  | 'record_keeper'
  | 'standard'
  | 'intermediate';

export interface UnifiedNameplatePalette {
  isDark?: boolean;
  surfaceBg?: string;
  surfaceAltBg?: string;
  surfaceBorder?: string;
  textPrimaryHex?: string;
  textMutedHex?: string;
  accentHex?: string;
  accentTextHex?: string;
  goldHex?: string;
  goldBorderHex?: string;
  goldSoftBg?: string;
  directFamilyBg?: string;
  directFamilyBorder?: string;
  directFamilyAccent?: string;
  keeperBg?: string;
  keeperBorder?: string;
  keeperAccent?: string;
  rootBg?: string;
  rootBorder?: string;
  rootAccent?: string;
  summitBg?: string;
  summitBorder?: string;
  summitText?: string;
  summitSubtext?: string;
  statusText?: string;
}

export interface UnifiedLineageNameplateProps {
  variant: UnifiedNameplateVariant;
  tierLabel: string;
  title: string;
  subtitle?: string;
  badgeText?: string;
  badgeIcon?: 'check' | 'none';
  crownLabel?: string;
  avatar: React.ReactNode;
  fontFamily?: string;
  widthClass?: string;
  isSelected?: boolean;
  palette?: UnifiedNameplatePalette;
  onClick?: () => void;
  dataTestId?: string;
  inlineExtra?: React.ReactNode;
  floatingTopLeft?: React.ReactNode;
  topCenterControl?: React.ReactNode;
  bottomCenterControl?: React.ReactNode;
  className?: string;
}

const BANNED_BADGE_LABELS = new Set([
  'جذر موثق',
  'بيت النسب',
  'موثق',
  'موثق ✓',
  'معرف نشط',
]);

const DEFAULT_LIGHT_PALETTE: Required<UnifiedNameplatePalette> = {
  isDark: false,
  surfaceBg: '#FFFEFA',
  surfaceAltBg: '#FFFEFA',
  surfaceBorder: '#DECBA8',
  textPrimaryHex: '#252321',
  textMutedHex: '#7A634C',
  accentHex: '#8D4925',
  accentTextHex: '#8C5E22',
  goldHex: '#C59B43',
  goldBorderHex: '#C59B43',
  goldSoftBg: '#FAF2DF',
  directFamilyBg: '#FFFEFA',
  directFamilyBorder: '#C59B43',
  directFamilyAccent: '#9A691F',
  keeperBg: '#FFFEFA',
  keeperBorder: '#C59B43',
  keeperAccent: '#9E6E24',
  rootBg: '#FFFEFA',
  rootBorder: '#C59A38',
  rootAccent: '#96651B',
  summitBg: '#241E19',
  summitBorder: '#D4AF37',
  summitText: '#FFFBF2',
  summitSubtext: '#F2D28B',
  statusText: '#8C6226',
};

const DEFAULT_DARK_PALETTE: Required<UnifiedNameplatePalette> = {
  isDark: true,
  surfaceBg: '#221E1A',
  surfaceAltBg: '#221E1A',
  surfaceBorder: '#574832',
  textPrimaryHex: '#FAF3E4',
  textMutedHex: '#C8B89A',
  accentHex: '#E0B862',
  accentTextHex: '#F3D299',
  goldHex: '#D4AF37',
  goldBorderHex: '#D4AF37',
  goldSoftBg: 'rgba(212, 175, 55, 0.14)',
  directFamilyBg: '#221E1A',
  directFamilyBorder: '#D4AF37',
  directFamilyAccent: '#ECCB7A',
  keeperBg: '#221E1A',
  keeperBorder: '#D4AF37',
  keeperAccent: '#ECCB7A',
  rootBg: '#221E1A',
  rootBorder: '#DFB956',
  rootAccent: '#F3D487',
  summitBg: '#1D1814',
  summitBorder: '#E5C368',
  summitText: '#FFFBF2',
  summitSubtext: '#F3D487',
  statusText: '#DFBE73',
};

function sanitizeSolidColor(
  candidate: string | undefined,
  fallbackSolid: string
): string {
  if (!candidate) return fallbackSolid;
  if (/gradient\s*\(/i.test(candidate)) return fallbackSolid;
  return candidate;
}

/**
 * Shared Compact Sculpted Luxury Nameplate used across BOTH
 * «عمود نسبي» (LineageSpineColumn) and «شجرتي» (InteractiveFamilyTreeBuilder).
 * Pure solid flat surfaces (zero gradients), identical border geometry, right accent strip,
 * circular portrait ring, and clean single-purpose typography.
 */
export const UnifiedLineageNameplate: React.FC<UnifiedLineageNameplateProps> = ({
  variant,
  tierLabel,
  title,
  subtitle,
  badgeText,
  badgeIcon = 'none',
  avatar,
  fontFamily,
  widthClass = 'w-[258px] sm:w-[288px] max-w-full mx-auto',
  isSelected = false,
  palette,
  onClick,
  dataTestId,
  inlineExtra,
  floatingTopLeft,
  topCenterControl,
  bottomCenterControl,
  className = '',
}) => {
  const isDark = Boolean(palette?.isDark);
  const baseDefaults = isDark ? DEFAULT_DARK_PALETTE : DEFAULT_LIGHT_PALETTE;
  const p: Required<UnifiedNameplatePalette> = {
    ...baseDefaults,
    ...palette,
    isDark,
  };

  const isSummit = variant === 'summit';
  const isRoot = variant === 'root';
  const isDirectFamily = variant === 'direct_family';
  const isRecordKeeper = variant === 'record_keeper';
  const isIntermediate = variant === 'intermediate';

  const hasRoyalRightStrip =
    isSummit || isRoot || isDirectFamily || isRecordKeeper;

  // Enforce pure solid background colors (zero linear-gradients)
  const solidSurfaceBg = sanitizeSolidColor(
    isIntermediate ? p.surfaceAltBg : p.surfaceBg,
    baseDefaults.surfaceBg
  );
  const solidDirectFamilyBg = sanitizeSolidColor(
    p.directFamilyBg,
    baseDefaults.directFamilyBg
  );
  const solidKeeperBg = sanitizeSolidColor(p.keeperBg, baseDefaults.keeperBg);
  const solidRootBg = sanitizeSolidColor(p.rootBg, baseDefaults.rootBg);
  const solidSummitBg = sanitizeSolidColor(p.summitBg, baseDefaults.summitBg);

  let surfaceStyle: React.CSSProperties;
  if (isSummit) {
    surfaceStyle = {
      backgroundColor: solidSummitBg,
      border: `1.5px solid ${p.summitBorder}`,
      boxShadow: isSelected
        ? `0 0 0 3px ${p.goldBorderHex}38, 0 8px 22px rgba(0,0,0,0.28)`
        : `0 6px 18px rgba(0,0,0,0.22)`,
    };
  } else if (isRoot) {
    surfaceStyle = {
      backgroundColor: solidRootBg,
      border: `1.5px solid ${isSelected ? p.accentHex : p.rootBorder}`,
      boxShadow: isDark
        ? `0 4px 16px rgba(0,0,0,0.34)`
        : `0 3px 12px rgba(176,130,44,0.12)`,
    };
  } else if (isDirectFamily) {
    surfaceStyle = {
      backgroundColor: solidDirectFamilyBg,
      border: `1.5px solid ${p.directFamilyBorder}`,
      boxShadow: isDark
        ? `0 4px 16px rgba(0,0,0,0.34)`
        : `0 3px 12px rgba(176,130,44,0.12)`,
    };
  } else if (isRecordKeeper) {
    surfaceStyle = {
      backgroundColor: solidKeeperBg,
      border: `1.5px solid ${p.keeperBorder}`,
      boxShadow: isDark
        ? `0 4px 16px rgba(0,0,0,0.32)`
        : `0 3px 12px rgba(165,123,44,0.12)`,
    };
  } else {
    surfaceStyle = {
      backgroundColor: solidSurfaceBg,
      border: `1.5px solid ${isSelected ? p.goldBorderHex : p.surfaceBorder}`,
      boxShadow: isSelected
        ? `0 0 0 3px ${p.goldBorderHex}28, 0 4px 14px rgba(120,86,32,0.12)`
        : isDark
        ? '0 3px 12px rgba(0,0,0,0.28)'
        : '0 2px 10px rgba(90,65,35,0.06)',
    };
  }

  const tierTextColor = isSummit
    ? p.summitSubtext
    : isRoot
    ? p.rootAccent
    : isDirectFamily
    ? p.directFamilyAccent
    : isRecordKeeper
    ? p.keeperAccent
    : p.accentTextHex;

  const titleTextColor = isSummit ? p.summitText : p.textPrimaryHex;

  const avatarOuterRingColor = isSummit
    ? '#D4AF37'
    : isRoot || isDirectFamily || isRecordKeeper
    ? p.goldHex
    : `${p.goldBorderHex}AA`;

  const avatarInnerRingBg = isSummit
    ? '#241E19'
    : isDark
    ? '#221E1A'
    : '#FFFEFA';

  const normalizedBadge = (badgeText || '').trim();
  const visibleBadgeText =
    normalizedBadge && !BANNED_BADGE_LABELS.has(normalizedBadge)
      ? normalizedBadge
      : '';

  const badgeStyle: React.CSSProperties = isSummit
    ? {
        backgroundColor: 'rgba(243, 210, 153, 0.14)',
        color: p.summitSubtext,
        border: '1px solid rgba(243, 210, 153, 0.34)',
      }
    : isRoot || isDirectFamily || isRecordKeeper
    ? {
        backgroundColor: p.goldSoftBg,
        color: tierTextColor,
        border: `1px solid ${p.goldBorderHex}55`,
      }
    : {
        backgroundColor: isDark
          ? 'rgba(212, 175, 55, 0.1)'
          : 'rgba(197, 155, 67, 0.09)',
        color: p.statusText,
        border: `1px solid ${p.goldBorderHex}38`,
      };

  const rightAccentSolidColor = isSummit ? '#E5C368' : p.goldHex;

  return (
    <div
      data-testid={dataTestId}
      className={`group relative z-20 ${widthClass} ${className}`}
    >
      {/* Sculpted Luxury Horizontal Nameplate (Solid Flat Surface) */}
      <div
        onClick={onClick}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        onKeyDown={
          onClick
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onClick();
                }
              }
            : undefined
        }
        className={`relative rounded-2xl px-3.5 py-2.5 min-h-[70px] flex items-center gap-3 text-right transition-all duration-200 ${
          onClick ? 'cursor-pointer hover:-translate-y-[1px]' : ''
        }`}
        style={surfaceStyle}
      >
        {/* Slim Royal Right-Edge Solid Accent Strip */}
        {hasRoyalRightStrip && (
          <span
            aria-hidden="true"
            className="absolute right-0 top-2.5 bottom-2.5 w-[2.5px] rounded-full pointer-events-none"
            style={{ backgroundColor: rightAccentSolidColor }}
          />
        )}

        {/* Optional Top-Center Circular Control (e.g. Add Upper Vertical Branch) */}
        {topCenterControl}

        {/* Optional Floating Hover Controls */}
        {floatingTopLeft}

        {/* Pure Circular Portrait with Double Ring */}
        <span
          className="relative p-[1.5px] rounded-full shrink-0 shadow-[0_2px_8px_rgba(120,86,32,0.14)]"
          style={{ backgroundColor: avatarOuterRingColor }}
        >
          <span
            className="block p-[1.5px] rounded-full"
            style={{ backgroundColor: avatarInnerRingBg }}
          >
            <span className="w-[42px] h-[42px] rounded-full overflow-hidden flex items-center justify-center">
              {avatar}
            </span>
          </span>
        </span>

        {/* Cohesive Typographic Block */}
        <div className="min-w-0 flex-1 flex flex-col justify-center gap-0.5">
          {/* Top Row: Refined Tier Label */}
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <span
              className="inline-flex items-center gap-1 text-[10px] font-display font-semibold tracking-wide leading-tight truncate"
              style={{ color: tierTextColor }}
            >
              {isSummit && <Sparkles className="w-2.5 h-2.5 shrink-0" />}
              <span className="truncate">{tierLabel}</span>
            </span>

            {visibleBadgeText && (
              <span
                className="inline-flex items-center gap-0.5 px-1.5 py-[1.5px] rounded-md text-[9.5px] font-display font-bold leading-tight whitespace-nowrap shrink-0"
                style={badgeStyle}
              >
                {badgeIcon === 'check' && (
                  <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
                )}
                <span>{visibleBadgeText}</span>
              </span>
            )}
          </div>

          {/* Primary Name Row */}
          <div className="flex items-center gap-1.5 min-w-0">
            <div
              className="text-[15px] sm:text-[16px] font-extrabold leading-snug truncate"
              style={{
                fontFamily: fontFamily || undefined,
                color: titleTextColor,
              }}
              title={title}
            >
              {title}
            </div>
            {inlineExtra}
          </div>

          {/* Optional Custom Overlay Subtitle (e.g. Kunya / Epithet / Wasm / Homelands on Direct Family) */}
          {subtitle && (
            <div
              className="text-[10.5px] font-display font-medium leading-tight truncate"
              style={{ color: isSummit ? p.summitSubtext : p.textMutedHex }}
              title={subtitle}
            >
              {subtitle}
            </div>
          )}
        </div>

        {/* Optional Bottom-Center Circular Control */}
        {bottomCenterControl}
      </div>
    </div>
  );
};
