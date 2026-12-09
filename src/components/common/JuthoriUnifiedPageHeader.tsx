import React from 'react';

export interface UnifiedHeaderTabItem {
  id: string;
  label: string;
}

interface JuthoriUnifiedPageHeaderProps {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  tabs?: UnifiedHeaderTabItem[];
  activeTabId?: string;
  onTabChange?: (tabId: string) => void;
  actions?: React.ReactNode;
  className?: string;
}

/**
 * Single Institutional Page Header shared identically across all 16 internal
 * Juthori `/team` dashboards. Enforces a calm single-row geometry:
 * - Right: 40x40 terracotta icon container + clean title only (zero subtitles/dots/badges)
 * - Center (optional): recessed capsule segmented tabs (text only, terracotta active state)
 * - Left (optional): uniform h-10 rounded-xl functional action buttons
 */
export const JuthoriUnifiedPageHeader: React.FC<JuthoriUnifiedPageHeaderProps> = ({
  title,
  icon: Icon,
  tabs,
  activeTabId,
  onTabChange,
  actions,
  className = '',
}) => {
  return (
    <header
      dir="rtl"
      className={`bg-[#FCF9F4] border border-[#E2D5C3] rounded-2xl px-5 py-3 shadow-sm min-h-[68px] flex flex-wrap items-center justify-between gap-4 mb-4 ${className}`}
    >
      {/* Right: Icon Container + Pure Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-[#F4E6DC] border border-[#E5C9B6] text-[#C26D4A] flex items-center justify-center shrink-0">
          <Icon className="w-5 h-5" />
        </div>
        <h2 className="text-lg font-bold text-[#2C221E] font-display leading-snug whitespace-nowrap truncate">
          {title}
        </h2>
      </div>

      {/* Center: Recessed Capsule Segmented Tabs (Zero counts, zero badges) */}
      {tabs && tabs.length > 0 && onTabChange && (
        <nav
          aria-label={title}
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#EFE6D8]/90 border border-[#DFD1BE]"
        >
          {tabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`rounded-lg px-3.5 py-1.5 text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#C26D4A] text-[#FAF6EE] shadow-sm font-semibold'
                    : 'text-[#5C4736] hover:text-[#2C221E] hover:bg-white/60 font-medium'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      )}

      {/* Left: Uniform Functional Actions */}
      {actions ? (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
      ) : null}
    </header>
  );
};
