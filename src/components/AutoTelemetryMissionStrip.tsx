import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Hourglass,
  Lock,
  Sparkles,
} from 'lucide-react';
import type { RoleKpiProfileKey } from '../services/executiveRoleKpiEngine';
import {
  EvaluateTelemetryChecklistResponse,
  TELEMETRY_CHECKLIST_SYNC_EVENT,
  TelemetryCadence,
  TelemetryChecklistItem,
  evaluateAutoTelemetryChecklist,
  getCurrentTelemetryYearMonth,
} from '../services/telemetryChecklistService';
import { ACCOUNTING_SYNC_EVENT } from '../services/accountingService';
import { ENTERPRISE_EXPANSION_SYNC_EVENT } from '../services/enterpriseExpansionService';

export interface AutoTelemetryMissionStripProps {
  roleProfileKey: RoleKpiProfileKey;
  memberId?: string;
  memberEmail?: string;
  memberName?: string;
  periodMonth?: string;
  /** Live signals computed from Firebase Firestore for this dashboard */
  firestoreSignals?: Record<string, number | boolean | string>;
  /** Optional changing token (number/string) to re-evaluate after dashboard mutations */
  refreshKey?: number | string;
  /** Navigate directly to the target operational dashboard when a RED mission card is clicked */
  onNavigateActionTab?: (actionTab: string | undefined, item: TelemetryChecklistItem) => void;
  className?: string;
}

const CADENCE_TABS: Array<{ key: TelemetryCadence; labelAr: string }> = [
  { key: 'DAILY', labelAr: 'المهام اليومية' },
  { key: 'WEEKLY', labelAr: 'الأسبوعية' },
  { key: 'MONTHLY', labelAr: 'الشهرية' },
];

export const AutoTelemetryMissionStrip: React.FC<AutoTelemetryMissionStripProps> = ({
  roleProfileKey,
  memberId,
  memberEmail,
  memberName,
  periodMonth,
  firestoreSignals,
  refreshKey,
  onNavigateActionTab,
  className = '',
}) => {
  const [data, setData] = useState<EvaluateTelemetryChecklistResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeCadence, setActiveCadence] = useState<TelemetryCadence>('DAILY');
  const [collapsed, setCollapsed] = useState<boolean>(false);
  const requestSeqRef = useRef<number>(0);

  const effectivePeriodMonth = periodMonth || getCurrentTelemetryYearMonth();
  const effectiveEmail = (memberEmail || '').trim().toLowerCase();
  const effectiveMemberId =
    (memberId || '').trim() ||
    effectiveEmail ||
    `staff_${roleProfileKey.toLowerCase()}`;
  const effectiveMemberName = (memberName || '').trim() || 'عضو الفريق';

  // Stable serialized key for firestoreSignals so we only re-evaluate when values genuinely change
  const signalsJson = useMemo(() => {
    if (!firestoreSignals) return '{}';
    const sorted: Record<string, number | boolean | string> = {};
    for (const k of Object.keys(firestoreSignals).sort()) {
      const val = firestoreSignals[k];
      if (val !== undefined && val !== null) {
        sorted[k] = val;
      }
    }
    return JSON.stringify(sorted);
  }, [firestoreSignals]);

  const runEvaluation = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    let parsedSignals: Record<string, number | boolean | string> = {};
    try {
      parsedSignals = JSON.parse(signalsJson);
    } catch {
      parsedSignals = {};
    }

    const res = await evaluateAutoTelemetryChecklist({
      member_id: effectiveMemberId,
      member_email: effectiveEmail,
      member_name: effectiveMemberName,
      role_profile_key: roleProfileKey,
      period_month: effectivePeriodMonth,
      firestore_signals: parsedSignals,
    });

    if (seq !== requestSeqRef.current) return;
    setData(res);
    setLoading(false);
  }, [
    effectiveMemberId,
    effectiveEmail,
    effectiveMemberName,
    roleProfileKey,
    effectivePeriodMonth,
    signalsJson,
  ]);

  // Debounced auto-evaluation on mount & whenever live Firestore signals or refreshKey change
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void runEvaluation();
    }, 320);
    return () => window.clearTimeout(timer);
  }, [runEvaluation, refreshKey]);

  // Auto re-evaluate when accounting, enterprise modules, or sovereign waivers emit sync events
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleSync = () => {
      void runEvaluation();
    };
    window.addEventListener(TELEMETRY_CHECKLIST_SYNC_EVENT, handleSync);
    window.addEventListener(ACCOUNTING_SYNC_EVENT, handleSync);
    window.addEventListener(ENTERPRISE_EXPANSION_SYNC_EVENT, handleSync);
    return () => {
      window.removeEventListener(TELEMETRY_CHECKLIST_SYNC_EVENT, handleSync);
      window.removeEventListener(ACCOUNTING_SYNC_EVENT, handleSync);
      window.removeEventListener(ENTERPRISE_EXPANSION_SYNC_EVENT, handleSync);
    };
  }, [runEvaluation]);

  const items = data?.items || [];
  const summary = data?.summary;

  const countsByCadence = useMemo(() => {
    const counts: Record<TelemetryCadence, { total: number; red: number; green: number }> = {
      DAILY: { total: 0, red: 0, green: 0 },
      WEEKLY: { total: 0, red: 0, green: 0 },
      MONTHLY: { total: 0, red: 0, green: 0 },
    };
    for (const item of items) {
      const bucket = counts[item.cadence];
      if (!bucket) continue;
      bucket.total += 1;
      if (item.status === 'RED') bucket.red += 1;
      if (item.status === 'GREEN') bucket.green += 1;
    }
    return counts;
  }, [items]);

  // Ensure active cadence has items if DAILY happens to be empty
  useEffect(() => {
    if (items.length === 0) return;
    if (countsByCadence[activeCadence].total === 0) {
      const firstAvailable = CADENCE_TABS.find(
        (t) => countsByCadence[t.key].total > 0
      );
      if (firstAvailable) setActiveCadence(firstAvailable.key);
    }
  }, [items.length, countsByCadence, activeCadence]);

  const visibleItems: TelemetryChecklistItem[] = useMemo(() => {
    const filtered = items.filter((item) => item.cadence === activeCadence);
    // Surface RED items first, then IN_PROGRESS, then GREEN for crisp operational clarity
    const order: Record<TelemetryChecklistItem['status'], number> = {
      RED: 0,
      IN_PROGRESS: 1,
      GREEN: 2,
    };
    return [...filtered].sort((a, b) => order[a.status] - order[b.status]);
  }, [items, activeCadence]);

  const completionPct = summary?.completion_pct ?? 0;
  const liveXpPulse = summary?.live_xp_pulse ?? 0;
  const redCount = summary?.red_count ?? 0;
  const greenCount = summary?.green_count ?? 0;
  const totalCount = summary?.total_count ?? items.length;

  const progressFillClass =
    redCount > 0
      ? 'bg-[#C85A44]'
      : completionPct >= 100
      ? 'bg-[#5B8C6A]'
      : 'bg-[#C26D4A]';

  const xpTextClass =
    liveXpPulse > 0
      ? 'text-[#264E33] bg-[#EDF5F0] border-[#C5DEC9]'
      : liveXpPulse < 0
      ? 'text-[#963624] bg-[#FCEEEB] border-[#EABCB2]'
      : 'text-[#5C4736] bg-[#F7F1E7] border-[#E2D5C3]';

  return (
    <section
      dir="rtl"
      aria-label="مهام الانضباط والأداء التلقائي"
      className={`rounded-2xl bg-[#FAF6EE] border border-[#E3D5C3] px-4 py-3.5 sm:px-5 sm:py-4 ${className}`}
    >
      {/* Compact Header Row */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Right: Title + Lock Notice */}
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h3 className="text-sm sm:text-[15px] font-display font-extrabold text-[#2C221E] tracking-tight">
              مهام الانضباط والأداء التلقائي
            </h3>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6B5A4E]">
              <Lock className="w-3 h-3 text-[#C26D4A] shrink-0" />
              <span>يُحدَّث آلياً من قواعد البيانات ويُسمّع مباشرةً في التقييم التنفيذي</span>
            </span>
          </div>

          {/* Progress Bar + Live XP Pulse */}
          <div className="flex flex-wrap items-center gap-3 pt-0.5">
            <div className="flex items-center gap-2.5 min-w-[190px] sm:min-w-[230px]">
              <div className="flex-1 h-2 rounded-full bg-[#EAE0D2] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${progressFillClass}`}
                  style={{ width: `${Math.max(4, Math.min(100, completionPct))}%` }}
                />
              </div>
              <span className="text-xs font-mono font-bold tabular-nums text-[#2C221E] whitespace-nowrap">
                {completionPct}%
              </span>
            </div>

            <span className="text-[11px] text-[#6B5A4E] font-mono tabular-nums whitespace-nowrap">
              {greenCount} / {totalCount} متحقق
              {redCount > 0 ? ` · ${redCount} يتطلب إجراءً` : ''}
            </span>

            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-mono font-bold tabular-nums whitespace-nowrap ${xpTextClass}`}
            >
              <Sparkles className="w-3 h-3 shrink-0" />
              <span>
                {liveXpPulse >= 0 ? `+${liveXpPulse}` : `${liveXpPulse}`} XP
              </span>
            </span>
          </div>
        </div>

        {/* Left: 3 Cadence Filter Buttons + Collapse Toggle */}
        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
          <div
            role="tablist"
            aria-label="تصنيف دورية المهام التلقائية"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F0E7DA] border border-[#E2D4C1]"
          >
            {CADENCE_TABS.map((tab) => {
              const bucket = countsByCadence[tab.key];
              const isActive = activeCadence === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setActiveCadence(tab.key);
                    if (collapsed) setCollapsed(false);
                  }}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-display font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-[#2C221E] text-[#FAF6EE]'
                      : 'text-[#5C4736] hover:text-[#2C221E] hover:bg-[#FAF6EE]/70'
                  }`}
                >
                  <span>{tab.labelAr}</span>
                  {bucket.total > 0 && (
                    <span
                      className={`font-mono tabular-nums text-[10px] ${
                        bucket.red > 0
                          ? isActive
                            ? 'text-[#F6B8A8]'
                            : 'text-[#963624] font-extrabold'
                          : isActive
                          ? 'text-[#FAF6EE]/75'
                          : 'text-[#7A6656]'
                      }`}
                    >
                      ({bucket.green}/{bucket.total})
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? 'إظهار بطاقات المهام' : 'طي بطاقات المهام'}
            className="p-1.5 rounded-lg border border-[#E2D4C1] bg-[#FCF9F4] text-[#5C4736] hover:text-[#2C221E] hover:bg-[#F3EAE0] transition-colors cursor-pointer shrink-0"
          >
            {collapsed ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronUp className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Mission Cards Grid — Strictly System-Locked Read-Only (No Manual Checkboxes) */}
      {!collapsed && (
        <div className="mt-3 pt-3 border-t border-[#E8DCCB]">
          {loading && !data ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {[0, 1, 2].map((skeletonIdx) => (
                <div
                  key={skeletonIdx}
                  className="h-[78px] rounded-xl bg-[#F3ECE1] border border-[#E5D8C6] animate-pulse"
                />
              ))}
            </div>
          ) : !data?.connected && items.length === 0 ? (
            <div className="rounded-xl bg-[#FCF9F4] border border-[#E2D5C3] px-4 py-3 text-xs text-[#6B5A4E] flex items-center justify-between gap-3">
              <span>
                تعذر قراءة قائمة التحقق التلقائية من الخادم حالياً — سيتم التحديث تلقائياً فور استعادة الاتصال.
              </span>
              <button
                type="button"
                onClick={() => void runEvaluation()}
                className="px-3 py-1.5 rounded-lg bg-[#2C221E] text-[#FAF6EE] text-[11px] font-display font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                إعادة المحاولة
              </button>
            </div>
          ) : visibleItems.length === 0 ? (
            <p className="text-xs text-[#7A6656] py-1">
              لا توجد مهام مجدولة ضمن هذا التصنيف الزمني حالياً.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {visibleItems.map((item) => {
                const isGreen = item.status === 'GREEN';
                const isRed = item.status === 'RED';

                const cardClasses = isGreen
                  ? 'bg-[#EDF5F0] border-[#C5DEC9] text-[#264E33]'
                  : isRed
                  ? 'bg-[#FCEEEB] border-[#EABCB2] text-[#963624]'
                  : 'bg-[#FCF9F4] border-[#E2D5C3] text-[#5C4736]';

                const metricClasses = isGreen
                  ? 'text-[#1F4A2E] bg-[#DFF0E5]'
                  : isRed
                  ? 'text-[#87291A] bg-[#F7DDD7]'
                  : 'text-[#5C4736] bg-[#F1E8DA]';

                const statusLabelAr = isGreen
                  ? 'متحقق آلياً'
                  : isRed
                  ? 'يتطلب إنجازاً'
                  : 'قيد الإنجاز';

                const isClickableRed = Boolean(isRed && onNavigateActionTab);

                return (
                  <div
                    key={item.item_id}
                    role={isClickableRed ? 'button' : undefined}
                    tabIndex={isClickableRed ? 0 : undefined}
                    onClick={
                      isClickableRed
                        ? () => onNavigateActionTab?.(item.action_tab, item)
                        : undefined
                    }
                    onKeyDown={
                      isClickableRed
                        ? (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onNavigateActionTab?.(item.action_tab, item);
                            }
                          }
                        : undefined
                    }
                    title={
                      isClickableRed
                        ? 'اضغط للانتقال المباشر إلى اللوحة المختصة لإنجاز هذه المهمة'
                        : undefined
                    }
                    className={`rounded-xl border px-3.5 py-2.5 flex flex-col justify-between gap-2 transition-all ${cardClasses} ${
                      isClickableRed
                        ? 'cursor-pointer hover:border-[#B5422D] hover:bg-[#F9E3DE] hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C26D4A]/60 group'
                        : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2 min-w-0">
                        <span className="mt-0.5 shrink-0" aria-hidden="true">
                          {isGreen ? (
                            <CheckCircle2 className="w-4 h-4 text-[#2F6B43]" />
                          ) : isRed ? (
                            <AlertCircle className="w-4 h-4 text-[#B5422D]" />
                          ) : (
                            <Hourglass className="w-4 h-4 text-[#9E7B46]" />
                          )}
                        </span>
                        <p className="text-xs font-bold leading-relaxed">
                          {item.title_ar}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <span className="text-[10.5px] font-medium opacity-80">
                        {statusLabelAr}
                      </span>
                      {item.metric_badge && (
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-bold tabular-nums whitespace-nowrap ${metricClasses}`}
                        >
                          {item.metric_badge}
                        </span>
                      )}
                    </div>

                    {isRed && (item.fix_hint_ar || isClickableRed) && (
                      <div className="border-t border-[#EABCB2]/70 pt-1.5 flex items-center justify-between gap-2">
                        <p className="text-[11px] leading-snug text-[#87291A] font-medium">
                          {item.fix_hint_ar
                            ? `الإصلاح الفوري: ${item.fix_hint_ar}`
                            : 'اضغط للانتقال إلى اللوحة المختصة لإنجاز المهمة'}
                        </p>
                        {isClickableRed && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#963624] shrink-0 whitespace-nowrap">
                            <span>فتح اللوحة</span>
                            <ArrowLeft
                              className="w-3 h-3 transition-transform duration-200 group-hover:-translate-x-0.5"
                              aria-hidden="true"
                            />
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
