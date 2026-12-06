import React from 'react';

/**
 * Pure SVG/CSS Museum-Grade Editorial Visual Artifacts for LandingPage.tsx
 * Strictly zero external images, zero extra text, strictly adhering to
 * Warm Heritage Ivory (#F5F1E8, #FAF7F2, #E8DED2, #D8C7B2, #D97757, #1F1F1C).
 */

export const JourneyStepVignette: React.FC<{
  stepNumber: string;
  className?: string;
}> = ({
  stepNumber,
  className = 'w-full h-auto max-w-[340px] mx-auto select-none',
}) => {
  switch (stepNumber) {
    // 01 — ابدأ بما تعرفه (ابنِ مشجرتك.): 3 refined ivory genealogical nodes connected with precision lines
    case '01':
      return (
        <svg
          viewBox="0 0 360 190"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          {/* Soft architectural aura */}
          <ellipse cx="180" cy="98" rx="135" ry="68" fill="#E8DED2" fillOpacity="0.45" />

          {/* Connecting orthogonal lineage branches */}
          <path
            d="M180 78 V102 M180 102 H102 V120 M180 102 H258 V120"
            stroke="#C9B49B"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Subtle dashed future branch hinting at effortless expansion */}
          <path
            d="M258 164 V178"
            stroke="#D8C7B2"
            strokeWidth="1.35"
            strokeDasharray="3 4"
            strokeLinecap="round"
          />
          {/* Junction jewel */}
          <circle cx="180" cy="102" r="4.5" fill="#FAF7F2" stroke="#D97757" strokeWidth="1.75" />
          <circle cx="180" cy="102" r="1.8" fill="#D97757" />

          {/* Top Parent Node (Ivory Plaque) */}
          <g>
            <rect
              x="116"
              y="22"
              width="128"
              height="56"
              rx="14"
              fill="#FDFBF7"
              stroke="#D8C7B2"
              strokeWidth="1.4"
            />
            <rect
              x="120"
              y="26"
              width="120"
              height="48"
              rx="10.5"
              stroke="#E8DED2"
              strokeWidth="1"
            />
            {/* Crest avatar medallion */}
            <circle cx="218" cy="50" r="13.5" fill="#E8DED2" stroke="#D97757" strokeWidth="1.2" strokeOpacity="0.7" />
            <circle cx="218" cy="46.5" r="4.2" fill="#D97757" fillOpacity="0.85" />
            <path
              d="M210.5 57.5C211.8 53.5 214.6 52 218 52C221.4 52 224.2 53.5 225.5 57.5"
              stroke="#D97757"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            {/* Silent abstract name lines */}
            <rect x="136" y="42" width="60" height="5.5" rx="2.75" fill="#1F1F1C" fillOpacity="0.78" />
            <rect x="154" y="53" width="42" height="4" rx="2" fill="#1F1F1C" fillOpacity="0.28" />
          </g>

          {/* Bottom-Right Child Node */}
          <g>
            <rect
              x="202"
              y="120"
              width="112"
              height="46"
              rx="12"
              fill="#FDFBF7"
              stroke="#D8C7B2"
              strokeWidth="1.35"
            />
            <circle cx="292" cy="143" r="11" fill="#F5F1E8" stroke="#D8C7B2" strokeWidth="1.2" />
            <circle cx="292" cy="140.2" r="3.4" fill="#1F1F1C" fillOpacity="0.52" />
            <path
              d="M286 149C287 146 289.2 144.8 292 144.8C294.8 144.8 297 146 298 149"
              stroke="#1F1F1C"
              strokeOpacity="0.45"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <rect x="218" y="136.5" width="54" height="4.8" rx="2.4" fill="#1F1F1C" fillOpacity="0.72" />
            <rect x="234" y="146" width="38" height="3.5" rx="1.75" fill="#D97757" fillOpacity="0.48" />
          </g>

          {/* Bottom-Left Child Node */}
          <g>
            <rect
              x="46"
              y="120"
              width="112"
              height="46"
              rx="12"
              fill="#FDFBF7"
              stroke="#D8C7B2"
              strokeWidth="1.35"
            />
            <circle cx="136" cy="143" r="11" fill="#F5F1E8" stroke="#D8C7B2" strokeWidth="1.2" />
            <circle cx="136" cy="140.2" r="3.4" fill="#1F1F1C" fillOpacity="0.52" />
            <path
              d="M130 149C131 146 133.2 144.8 136 144.8C138.8 144.8 141 146 142 149"
              stroke="#1F1F1C"
              strokeOpacity="0.45"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <rect x="62" y="136.5" width="54" height="4.8" rx="2.4" fill="#1F1F1C" fillOpacity="0.72" />
            <rect x="80" y="146" width="36" height="3.5" rx="1.75" fill="#1F1F1C" fillOpacity="0.24" />
          </g>
        </svg>
      );

    // 02 — دع جذوري تبحث عما لا تعرفه: Heritage compass/lens with warm ambient pulse over serene manuscript lines
    case '02':
      return (
        <svg
          viewBox="0 0 360 190"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          {/* Manuscript sheet base */}
          <rect
            x="56"
            y="24"
            width="248"
            height="142"
            rx="16"
            fill="#FDFBF7"
            stroke="#D8C7B2"
            strokeWidth="1.35"
          />
          <rect
            x="64"
            y="32"
            width="232"
            height="126"
            rx="11"
            stroke="#E8DED2"
            strokeWidth="1"
          />

          {/* Subtle archival manuscript script lines */}
          <rect x="196" y="48" width="80" height="5" rx="2.5" fill="#D8C7B2" />
          <rect x="150" y="64" width="126" height="3.8" rx="1.9" fill="#E8DED2" />
          <rect x="172" y="77" width="104" height="3.8" rx="1.9" fill="#E8DED2" />
          <rect x="142" y="90" width="134" height="3.8" rx="1.9" fill="#D97757" fillOpacity="0.28" />
          <rect x="164" y="103" width="112" height="3.8" rx="1.9" fill="#E8DED2" />
          <rect x="184" y="116" width="92" height="3.8" rx="1.9" fill="#E8DED2" />
          <rect x="156" y="129" width="120" height="3.8" rx="1.9" fill="#E8DED2" />

          {/* Warm pulsing discovery aura */}
          <circle
            cx="132"
            cy="96"
            r="52"
            fill="#D97757"
            fillOpacity="0.12"
            className="juthori-warm-pulse"
          />
          <circle
            cx="132"
            cy="96"
            r="39"
            stroke="#D97757"
            strokeOpacity="0.28"
            strokeWidth="1"
            strokeDasharray="3 4"
          />

          {/* Heritage Brass/Terracotta Lens & Compass */}
          <g>
            {/* Lens handle */}
            <path
              d="M107 121 L82 146"
              stroke="#D97757"
              strokeWidth="5.5"
              strokeLinecap="round"
            />
            <path
              d="M107 121 L82 146"
              stroke="#FAF7F2"
              strokeOpacity="0.35"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            {/* Outer bezel */}
            <circle
              cx="132"
              cy="96"
              r="31"
              fill="#FAF7F2"
              fillOpacity="0.92"
              stroke="#D97757"
              strokeWidth="2.2"
            />
            {/* Inner compass dial ring */}
            <circle
              cx="132"
              cy="96"
              r="24"
              stroke="#D8C7B2"
              strokeWidth="1.15"
            />
            {/* Cardinal ticks */}
            <path
              d="M132 74 V79 M132 113 V118 M110 96 H115 M149 96 H154"
              stroke="#C4A88B"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            {/* Compass star needle */}
            <path
              d="M132 80 L136.5 96 L132 112 L127.5 96 Z"
              fill="#D97757"
              fillOpacity="0.88"
            />
            <path
              d="M119 96 L132 92.5 L145 96 L132 99.5 Z"
              fill="#1F1F1C"
              fillOpacity="0.25"
            />
            <circle cx="132" cy="96" r="3" fill="#FDFBF7" stroke="#D97757" strokeWidth="1.5" />
          </g>
        </svg>
      );

    // 03 — وحين يظهر خيط موثوق، يصبح له معنى: Luminous terracotta-gold vertical spine connecting family upward to upper ancestral strata
    case '03':
      return (
        <svg
          viewBox="0 0 360 190"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="spineThreadGlow" x1="180" y1="22" x2="180" y2="168" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#D97757" />
              <stop offset="55%" stopColor="#D97757" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#C8B094" />
            </linearGradient>
            <radialGradient id="spineApexHalo" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(180 34) scale(48 26)">
              <stop stopColor="#D97757" stopOpacity="0.24" />
              <stop offset="1" stopColor="#D97757" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Soft vertical stratum bands */}
          <rect x="64" y="20" width="232" height="32" rx="16" fill="#E8DED2" fillOpacity="0.38" />
          <rect x="84" y="66" width="192" height="30" rx="15" fill="#E8DED2" fillOpacity="0.52" />
          <rect x="104" y="110" width="152" height="28" rx="14" fill="#E8DED2" fillOpacity="0.65" />

          {/* Apex warm halo */}
          <ellipse cx="180" cy="34" rx="48" ry="24" fill="url(#spineApexHalo)" />

          {/* Vertical luminous lineage thread */}
          <path
            d="M180 36 V154"
            stroke="#D97757"
            strokeOpacity="0.18"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <path
            d="M180 36 V154"
            stroke="url(#spineThreadGlow)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />

          {/* Apex Heritage Medallion (Top Ancestor Stratum) */}
          <g>
            <circle cx="180" cy="36" r="13" fill="#FDFBF7" stroke="#D97757" strokeWidth="1.8" />
            <path
              d="M180 28 L182.2 33.8 L188 36 L182.2 38.2 L180 44 L177.8 38.2 L172 36 L177.8 33.8 Z"
              fill="#D97757"
            />
          </g>

          {/* Mid-Upper Ancestor Station */}
          <g>
            <rect x="132" y="69" width="96" height="24" rx="12" fill="#FDFBF7" stroke="#D8C7B2" strokeWidth="1.25" />
            <circle cx="180" cy="81" r="4.5" fill="#D97757" />
            <rect x="144" y="79" width="24" height="3.8" rx="1.9" fill="#1F1F1C" fillOpacity="0.35" />
            <rect x="192" y="79" width="24" height="3.8" rx="1.9" fill="#1F1F1C" fillOpacity="0.35" />
          </g>

          {/* Mid-Lower Ancestor Station */}
          <g>
            <rect x="140" y="112" width="80" height="24" rx="12" fill="#FDFBF7" stroke="#D8C7B2" strokeWidth="1.25" />
            <circle cx="180" cy="124" r="4" fill="#D97757" fillOpacity="0.78" />
            <rect x="150" y="122" width="20" height="3.5" rx="1.75" fill="#1F1F1C" fillOpacity="0.3" />
            <rect x="190" y="122" width="20" height="3.5" rx="1.75" fill="#1F1F1C" fillOpacity="0.3" />
          </g>

          {/* Base Family Plaque */}
          <g>
            <rect
              x="114"
              y="148"
              width="132"
              height="30"
              rx="12"
              fill="#FDFBF7"
              stroke="#D97757"
              strokeWidth="1.5"
            />
            <circle cx="180" cy="148" r="3.5" fill="#D97757" />
            <rect x="142" y="160.5" width="76" height="5" rx="2.5" fill="#1F1F1C" fillOpacity="0.78" />
          </g>
        </svg>
      );

    // 04 — ثم تبدأ الاكتشافات: Three overlapping museum archival cards (heritage volume, wax-sealed document, documented narrative)
    case '04':
      return (
        <svg
          viewBox="0 0 360 190"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          {/* Ambient cushion */}
          <ellipse cx="180" cy="104" rx="130" ry="64" fill="#E8DED2" fillOpacity="0.42" />

          {/* Back-Left Card: Heritage Book Volume */}
          <g transform="rotate(-7 108 102)">
            <rect
              x="54"
              y="40"
              width="102"
              height="122"
              rx="12"
              fill="#EFE7DA"
              stroke="#C9B49B"
              strokeWidth="1.35"
            />
            {/* Book spine */}
            <rect x="138" y="40" width="18" height="122" rx="4" fill="#DFD1BE" />
            <line x1="138" y1="44" x2="138" y2="158" stroke="#C4AC90" strokeWidth="1" />
            {/* Gilded medallion */}
            <rect x="68" y="54" width="58" height="94" rx="6" stroke="#C9B49B" strokeWidth="1" />
            <path
              d="M97 82 L106 96 L97 110 L88 96 Z"
              fill="#FAF7F2"
              stroke="#D97757"
              strokeWidth="1.2"
            />
            <circle cx="97" cy="96" r="3" fill="#D97757" />
          </g>

          {/* Back-Right Card: Documented Narrative Folio */}
          <g transform="rotate(7 252 102)">
            <rect
              x="204"
              y="40"
              width="102"
              height="122"
              rx="12"
              fill="#FAF7F2"
              stroke="#D8C7B2"
              strokeWidth="1.35"
            />
            <rect x="218" y="58" width="66" height="5" rx="2.5" fill="#1F1F1C" fillOpacity="0.55" />
            <rect x="226" y="72" width="58" height="3.8" rx="1.9" fill="#D8C7B2" />
            <rect x="218" y="83" width="66" height="3.8" rx="1.9" fill="#D8C7B2" />
            <rect x="224" y="94" width="60" height="3.8" rx="1.9" fill="#D8C7B2" />
            <rect x="234" y="105" width="50" height="3.8" rx="1.9" fill="#D8C7B2" />
            {/* Ornamental quote mark accent */}
            <circle cx="272" cy="134" r="9" fill="#E8DED2" />
            <path d="M269 134 H275 M272 131 V137" stroke="#D97757" strokeWidth="1.4" strokeLinecap="round" />
          </g>

          {/* Center-Front Card: Archival Document with Terracotta Wax Seal */}
          <g>
            <rect
              x="122"
              y="26"
              width="116"
              height="140"
              rx="14"
              fill="#FDFBF7"
              stroke="#D8C7B2"
              strokeWidth="1.5"
            />
            <rect
              x="130"
              y="34"
              width="100"
              height="124"
              rx="9"
              stroke="#E8DED2"
              strokeWidth="1"
            />
            {/* Document heading & lines */}
            <rect x="152" y="48" width="56" height="5.5" rx="2.75" fill="#1F1F1C" fillOpacity="0.78" />
            <line x1="146" y1="62" x2="214" y2="62" stroke="#E8DED2" strokeWidth="1" />
            <rect x="144" y="72" width="72" height="4" rx="2" fill="#D8C7B2" />
            <rect x="150" y="83" width="66" height="4" rx="2" fill="#E8DED2" />
            <rect x="144" y="94" width="72" height="4" rx="2" fill="#E8DED2" />
            <rect x="160" y="105" width="56" height="4" rx="2" fill="#E8DED2" />

            {/* Terracotta Wax Seal & Ribbons */}
            <path d="M174 140 L169 156 L176 152 L180 157" fill="#D97757" fillOpacity="0.35" />
            <path d="M186 140 L191 156 L184 152 L180 157" fill="#D97757" fillOpacity="0.35" />
            <circle cx="180" cy="133" r="13.5" fill="#D97757" />
            <circle cx="180" cy="133" r="9.5" stroke="#FAF7F2" strokeOpacity="0.6" strokeWidth="1.15" strokeDasharray="2 2" />
            <circle cx="180" cy="133" r="3.2" fill="#FAF7F2" fillOpacity="0.9" />
          </g>
        </svg>
      );

    // 05 — واحفظ ما لا تريد أن يضيع: Framed heritage family photograph + protected document inside a luxury digital vault plaque
    case '05':
    default:
      return (
        <svg
          viewBox="0 0 360 190"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          {/* Luxury Vault Frame Base */}
          <rect
            x="44"
            y="22"
            width="272"
            height="146"
            rx="18"
            fill="#FDFBF7"
            stroke="#D8C7B2"
            strokeWidth="1.45"
          />
          <rect
            x="52"
            y="30"
            width="256"
            height="130"
            rx="13"
            stroke="#E8DED2"
            strokeWidth="1"
          />

          {/* Right Side: Double-Matted Vintage Family Photograph */}
          <g>
            <rect
              x="176"
              y="44"
              width="116"
              height="102"
              rx="10"
              fill="#F5F1E8"
              stroke="#C9B49B"
              strokeWidth="1.3"
            />
            <rect
              x="184"
              y="52"
              width="100"
              height="74"
              rx="6"
              fill="#E8DED2"
            />
            {/* Warm heritage courtyard / arch & sun silhouette inside photo */}
            <circle cx="212" cy="72" r="9" fill="#FAF7F2" fillOpacity="0.8" />
            <path
              d="M184 126 V100 C196 92 212 96 226 105 C242 92 262 88 284 99 V126 H184 Z"
              fill="#C9B49B"
              fillOpacity="0.72"
            />
            {/* Architectural arch outline */}
            <path
              d="M236 126 V94 C236 83 244 76 254 76 C264 76 272 83 272 94 V126"
              stroke="#FAF7F2"
              strokeOpacity="0.75"
              strokeWidth="1.6"
            />
            {/* Minimal caption stroke under photo mat */}
            <rect x="208" y="134" width="52" height="4" rx="2" fill="#1F1F1C" fillOpacity="0.32" />
          </g>

          {/* Left Side: Preserved Archival Document Card + Vault Lock Medallion */}
          <g>
            <rect
              x="68"
              y="44"
              width="94"
              height="68"
              rx="10"
              fill="#FAF7F2"
              stroke="#D8C7B2"
              strokeWidth="1.25"
            />
            <rect x="92" y="58" width="56" height="4.5" rx="2.25" fill="#1F1F1C" fillOpacity="0.62" />
            <rect x="82" y="70" width="66" height="3.5" rx="1.75" fill="#D8C7B2" />
            <rect x="96" y="80" width="52" height="3.5" rx="1.75" fill="#E8DED2" />
            <rect x="88" y="90" width="60" height="3.5" rx="1.75" fill="#E8DED2" />

            {/* Protected Vault Shield / Lock Bar */}
            <rect
              x="68"
              y="120"
              width="94"
              height="26"
              rx="10"
              fill="#F5F1E8"
              stroke="#D97757"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
            {/* Miniature Lock Icon */}
            <rect x="139" y="131" width="11" height="8.5" rx="2.2" fill="#D97757" />
            <path
              d="M141.8 131 V128.8 C141.8 127.2 143 126 144.5 126 C146 126 147.2 127.2 147.2 128.8 V131"
              stroke="#D97757"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <rect x="82" y="131.5" width="46" height="4" rx="2" fill="#1F1F1C" fillOpacity="0.45" />
          </g>
        </svg>
      );
  }
};

/**
 * Architectural Heritage Geometric & Botanical Watermark (3.5% opacity)
 * For Station 3 — Trust Section backdrop
 */
export const HeritageArchitecturalWatermark: React.FC = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 overflow-hidden opacity-[0.04]"
  >
    <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern
          id="juthori-museum-arabesque"
          width="96"
          height="96"
          patternUnits="userSpaceOnUse"
        >
          {/* Delicate 8-point architectural star & botanical diamond */}
          <path
            d="M48 8 L56 40 L88 48 L56 56 L48 88 L40 56 L8 48 L40 40 Z"
            fill="none"
            stroke="#1F1F1C"
            strokeWidth="1.1"
          />
          <circle
            cx="48"
            cy="48"
            r="16"
            fill="none"
            stroke="#1F1F1C"
            strokeWidth="0.9"
          />
          <path
            d="M0 0 L24 24 M96 0 L72 24 M0 96 L24 72 M96 96 L72 72"
            stroke="#1F1F1C"
            strokeWidth="0.8"
          />
          <circle cx="48" cy="48" r="2.5" fill="#1F1F1C" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#juthori-museum-arabesque)" />
    </svg>
  </div>
);

/**
 * Concentric Tree-Rings & Heritage Roots Watermark
 * For Station 4 — Signature Invitation Card ("ابدأ من هنا")
 */
export const HeritageRootsRingsWatermark: React.FC<{
  strokeColor?: string;
  opacityClass?: string;
}> = ({ strokeColor = '#8C5A3C', opacityClass = 'opacity-[0.065]' }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 600 380"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`pointer-events-none absolute inset-0 w-full h-full object-cover ${opacityClass}`}
    preserveAspectRatio="xMidYMid slice"
  >
    {/* Concentric generational tree rings */}
    <circle cx="300" cy="190" r="64" stroke={strokeColor} strokeWidth="1.2" />
    <circle cx="300" cy="190" r="102" stroke={strokeColor} strokeWidth="1.1" strokeDasharray="6 6" />
    <circle cx="300" cy="190" r="144" stroke={strokeColor} strokeWidth="1" />
    <circle cx="300" cy="190" r="190" stroke={strokeColor} strokeWidth="0.9" strokeDasharray="3 7" />
    <circle cx="300" cy="190" r="242" stroke={strokeColor} strokeWidth="0.85" />
    {/* Graceful stylized trunk & symmetrical roots */}
    <path
      d="M300 54 V326 M300 132 C264 114 234 94 210 74 M300 132 C336 114 366 94 390 74 M300 248 C264 268 232 288 198 310 M300 248 C336 268 368 288 402 310 M300 190 C252 186 214 176 176 164 M300 190 C348 186 386 176 424 164"
      stroke={strokeColor}
      strokeWidth="1.2"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * Delicate Museum Plaque Corner Ornaments (pure CSS/SVG hairlines)
 */
export const MuseumCornerFlourishes: React.FC<{
  colorClass?: string;
  insetClass?: string;
}> = ({ colorClass = 'border-[#D8C7B2]', insetClass = 'inset-3' }) => (
  <div
    aria-hidden="true"
    className={`pointer-events-none absolute ${insetClass}`}
  >
    <span
      className={`absolute top-0 right-0 w-3.5 h-3.5 border-t border-r ${colorClass} rounded-tr-[4px]`}
    />
    <span
      className={`absolute top-0 left-0 w-3.5 h-3.5 border-t border-l ${colorClass} rounded-tl-[4px]`}
    />
    <span
      className={`absolute bottom-0 right-0 w-3.5 h-3.5 border-b border-r ${colorClass} rounded-br-[4px]`}
    />
    <span
      className={`absolute bottom-0 left-0 w-3.5 h-3.5 border-b border-l ${colorClass} rounded-bl-[4px]`}
    />
  </div>
);
