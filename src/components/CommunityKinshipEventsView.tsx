import React, { useMemo } from 'react';
import {
  ArrowUpLeft,
  Calendar,
  CheckCircle2,
  MapPin,
  Share2,
  XCircle,
} from 'lucide-react';
import {
  KinshipCircleDoc,
  PublicMicrositeData,
  RawTreePersonForPublicProjection,
} from '../services/priority4Service';
import { DashboardTab } from '../types/juthori';
import { resolveClientPublicAppBaseUrl } from '../config/referralAndSiteConfig';
import type { UpgradePromptRequest } from './UpgradeToPremiumModal';

interface CommunityKinshipEventsViewProps {
  familyName: string;
  activeSiteSlug?: string;
  ownerMicrosite: PublicMicrositeData | null;
  circle: KinshipCircleDoc;
  rawTreeMembers: RawTreePersonForPublicProjection[];
  isAuthorizedOwner?: boolean;
  onRequirePremiumAction?: (req: UpgradePromptRequest) => void;
  onNavigateTab?: (tab: DashboardTab) => void;
}

export const CommunityKinshipEventsView: React.FC<
  CommunityKinshipEventsViewProps
> = ({
  familyName,
  activeSiteSlug,
  ownerMicrosite,
  circle,
  rawTreeMembers,
  isAuthorizedOwner = true,
  onRequirePremiumAction,
  onNavigateTab,
}) => {
  const handleCreateOrManageEvent = () => {
    if (!isAuthorizedOwner && onRequirePremiumAction) {
      onRequirePremiumAction({
        feature: 'community_event',
        requiredTier: 'basic',
        onAuthorizedContinue: () => onNavigateTab?.(DashboardTab.MySite),
      });
      return;
    }
    onNavigateTab?.(DashboardTab.MySite);
  };
  const realEvents = useMemo(
    () => ownerMicrosite?.cmsModules?.eventsModule?.items || [],
    [ownerMicrosite]
  );

  const activePublicOrigin = resolveClientPublicAppBaseUrl();
  const cleanPortalUrl = activeSiteSlug
    ? `${activePublicOrigin}/${activeSiteSlug}`
    : activePublicOrigin;

  const formatCountdownLabel = (isoDate: string): {
    label: string;
    isPast: boolean;
  } => {
    const targetMs = new Date(isoDate).getTime();
    if (!Number.isFinite(targetMs)) {
      return { label: 'موعد محدد في البوابة', isPast: false };
    }
    const diffDays = Math.ceil((targetMs - Date.now()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return { label: 'مناسبة سابقة', isPast: true };
    if (diffDays === 0) return { label: 'اليوم ✦', isPast: false };
    if (diffDays === 1) return { label: 'غداً', isPast: false };
    return { label: `متبقي ${diffDays} يوماً`, isPast: false };
  };

  return (
    <div className="space-y-6">
      {/* Section 1: Real Family Events & RSVP Tracker (Wired to «موقعي») */}
      <div className="rounded-2xl bg-[#F5F1E8] border border-[#D97757]/35 overflow-hidden">
        <div className="px-6 py-4 border-b border-[#D97757]/25 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#F5F1E8] text-[#D97757] flex items-center justify-center shrink-0">
              <Calendar className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-display font-bold text-[#1F1F1C]">
                متابعة مناسبات العائلة وتأكيد الحضور
              </h3>
              <p className="text-[11px] text-[#1F1F1C]/60">
                مرتبطة لحظياً بالمناسبات المسجّلة في بوابة عائلة {familyName} «موقعي»
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCreateOrManageEvent}
            className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-xs font-display font-bold text-[#D97757] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>إدارة المناسبات في «موقعي»</span>
            <ArrowUpLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-6">
          {realEvents.length === 0 ? (
            <div className="rounded-2xl bg-[#FAF7F2] border border-dashed border-[#D8C7B2] p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#E8DED2] border border-[#D8C7B2] mx-auto flex items-center justify-center text-[#D97757]">
                <Calendar className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-md mx-auto">
                <h4 className="text-sm font-display font-bold text-[#1F1F1C]">
                  لا توجد مناسبات عائلية مجدولة حالياً
                </h4>
                <p className="text-xs text-[#1F1F1C]/65 leading-relaxed">
                  أضف ملتقى العائلة السنوي، أو مأدبة عيد، أو اجتماع صلة الرحم عبر قسم المناسبات في «موقعي» ليتمكن أقاربك من تأكيد حضورهم ومتابعة الأعداد هنا تلقائياً.
                </p>
              </div>
              {onNavigateTab && (
                <button
                  type="button"
                  onClick={handleCreateOrManageEvent}
                  className="mt-1 px-5 py-2.5 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-xs font-display font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <span>إنشاء مناسبة عائلية رسمية</span>
                  <ArrowUpLeft className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {realEvents.map((ev) => {
                const rsvps = Array.isArray(ev.rsvps) ? ev.rsvps : [];
                const attending = rsvps.filter((r) => r.status === 'attending');
                const apologizing = rsvps.filter(
                  (r) => r.status === 'apologizing'
                );
                const totalGuests = attending.reduce(
                  (sum, r) => sum + 1 + Number(r.companionsCount || 0),
                  0
                );
                const countdown = formatCountdownLabel(ev.eventDateIso);
                const dateFormatted = ev.eventDateIso
                  ? new Date(ev.eventDateIso).toLocaleDateString('ar-SA', {
                      weekday: 'short',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })
                  : 'تاريخ غير محدد';

                const whatsappEventText = `السلام عليكم أحبتي أبناء عائلة ${familyName} الكرام ✦\nتذكير بمناسبة: «${ev.title}»\nالتاريخ: ${dateFormatted}\nالموقع: ${ev.locationLabel || 'يُحدد عبر البوابة'}\n${
                  ev.hostNote ? `ملاحظة الداعي: ${ev.hostNote}\n` : ''
                }يرجى تأكيد حضوركم وعدد المرافقين عبر بوابة العائلة:\n${cleanPortalUrl}`;

                return (
                  <div
                    key={ev.id}
                    className="rounded-2xl bg-[#F5F1E8] border border-[#D97757]/35 p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <h4 className="text-base font-display font-bold text-[#1F1F1C] leading-snug">
                            {ev.title}
                          </h4>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#1F1F1C]/70">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5 text-[#D97757]" />
                              {dateFormatted}
                            </span>
                            {ev.locationLabel && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5 text-[#D97757]" />
                                {ev.locationLabel}
                              </span>
                            )}
                          </div>
                        </div>

                        <span
                          className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-display font-bold tabular-nums ${
                            countdown.isPast
                              ? 'bg-[#1F1F1C]/10 text-[#1F1F1C]/65'
                              : 'bg-[#D97757]/15 text-[#D97757]'
                          }`}
                        >
                          {countdown.label}
                        </span>
                      </div>

                      {ev.hostNote && (
                        <p className="text-xs text-[#1F1F1C]/70 bg-[#F5F1E8]/80 rounded-xl px-3.5 py-2.5 border border-[#D97757]/20">
                          {ev.hostNote}
                        </p>
                      )}

                      {/* Real RSVP Breakdown */}
                      <div className="grid grid-cols-3 gap-2 pt-1">
                        <div className="rounded-xl bg-[#F5F1E8] border border-[#D97757]/25 px-3 py-2.5 text-center">
                          <div className="text-[10px] text-[#1F1F1C]/60">
                            مؤكدون للحضور
                          </div>
                          <div className="text-lg font-display font-bold text-[#1F1F1C] tabular-nums mt-0.5">
                            {attending.length}
                          </div>
                        </div>
                        <div className="rounded-xl bg-[#F5F1E8] border border-[#D97757]/25 px-3 py-2.5 text-center">
                          <div className="text-[10px] text-[#1F1F1C]/60">
                            إجمالي الضيوف
                          </div>
                          <div className="text-lg font-display font-bold text-[#1F1F1C] tabular-nums mt-0.5">
                            {totalGuests}
                          </div>
                        </div>
                        <div className="rounded-xl bg-[#F5F1E8] border border-[#D97757]/25 px-3 py-2.5 text-center">
                          <div className="text-[10px] text-[#1F1F1C]/60">
                            معتذرون
                          </div>
                          <div className="text-lg font-display font-bold text-[#D97757] tabular-nums mt-0.5">
                            {apologizing.length}
                          </div>
                        </div>
                      </div>

                      {/* Real Attendee Names List */}
                      {rsvps.length > 0 ? (
                        <div className="space-y-1.5 pt-1">
                          <div className="text-[11px] font-semibold text-[#1F1F1C]/65">
                            أحدث ردود الحضور المسجّلة:
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {rsvps.slice(0, 10).map((r) => (
                              <span
                                key={r.id}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border ${
                                  r.status === 'attending'
                                    ? 'bg-[#1F1F1C]/5 border-[#1F1F1C]/15 text-[#1F1F1C]'
                                    : 'bg-[#1F1F1C]/5 border-[#1F1F1C]/15 text-[#D97757]'
                                }`}
                              >
                                {r.status === 'attending' ? (
                                  <CheckCircle2 className="w-3 h-3 text-[#D97757]" />
                                ) : (
                                  <XCircle className="w-3 h-3 text-[#D97757]" />
                                )}
                                <span>{r.attendeeName}</span>
                                {r.status === 'attending' &&
                                  Number(r.companionsCount || 0) > 0 && (
                                    <span className="text-[10px] opacity-75 tabular-nums">
                                      (+{r.companionsCount})
                                    </span>
                                  )}
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="text-[11px] text-[#1F1F1C]/55 italic">
                          لم تُسجّل تأكيدات حضور لهذه المناسبة بعد. شارك التذكير عبر واتساب لتحفيز الأقارب.
                        </div>
                      )}
                    </div>

                    <div className="pt-2 border-t border-[#D97757]/20 flex items-center justify-between gap-2">
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(
                          whatsappEventText
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full px-4 py-2.5 rounded-xl bg-[#D97757] hover:bg-[#D97757]/90 text-[#F5F1E8] text-xs font-display font-bold inline-flex items-center justify-center gap-2 transition-colors"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>مشاركة تذكير المناسبة عبر واتساب</span>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
