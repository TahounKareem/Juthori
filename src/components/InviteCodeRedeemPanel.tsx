import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Sparkles,
  Ticket,
} from 'lucide-react';
import { BillingCycle } from '../config/subscriptionPlans';
import {
  BackendBillingCycle,
  LiveBillingSubscription,
  PaidPlanTier,
  getPlanCycleArabicLabel,
  redeemInviteCode,
} from '../services/billingService';

export interface BillingUserContext {
  userId: string;
  userEmail: string;
  userName?: string;
  familyName?: string;
}

interface InviteCodeRedeemPanelProps {
  planTier: PaidPlanTier;
  billingCycle: BillingCycle | BackendBillingCycle;
  userContext?: BillingUserContext | null;
  onSubscriptionActivated?: (
    subscription: LiveBillingSubscription,
    messageAr?: string
  ) => void;
  onRequireAuth?: (planTier: PaidPlanTier, billingCycle: BillingCycle | BackendBillingCycle) => void;
  defaultExpanded?: boolean;
  compact?: boolean;
}

export const InviteCodeRedeemPanel: React.FC<InviteCodeRedeemPanelProps> = ({
  planTier,
  billingCycle,
  userContext,
  onSubscriptionActivated,
  onRequireAuth,
  defaultExpanded = false,
  compact = false,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [inviteCode, setInviteCode] = useState('');
  const [isRedeeming, setIsRedeeming] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const planCycleLabel = getPlanCycleArabicLabel(planTier, billingCycle);
  const isAuthenticated = Boolean(
    userContext && (userContext.userId?.trim() || userContext.userEmail?.trim())
  );

  const handleToggle = () => {
    if (!isAuthenticated && onRequireAuth) {
      onRequireAuth(planTier, billingCycle);
      return;
    }
    setExpanded((prev) => !prev);
    setErrorMessage(null);
  };

  const handleRedeem = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isRedeeming) return;

    if (!isAuthenticated || !userContext) {
      if (onRequireAuth) {
        onRequireAuth(planTier, billingCycle);
      } else {
        setErrorMessage('يرجى تسجيل الدخول أولاً لتفعيل كود الدعوة على حسابك.');
      }
      return;
    }

    const trimmed = inviteCode.trim();
    if (!trimmed) {
      setErrorMessage('يرجى إدخال كود الدعوة الخاص أولاً.');
      return;
    }

    setErrorMessage(null);
    setSuccessMessage(null);
    setIsRedeeming(true);

    try {
      const res = await redeemInviteCode({
        inviteCode: trimmed,
        userId: userContext.userId || userContext.userEmail,
        userEmail: userContext.userEmail,
        userName: userContext.userName || '',
        familyName: userContext.familyName || '',
        planTier,
        billingCycle,
      });

      if (!res.ok || !res.subscription) {
        setErrorMessage(
          res.error ||
            'كود الدعوة غير صالح أو منتهي الصلاحية. يرجى التأكد والمحاولة مجدداً.'
        );
        return;
      }

      const msg =
        res.messageAr ||
        `تم تفعيل ${getPlanCycleArabicLabel(
          res.subscription.planTier,
          res.subscription.billingCycle
        )} بنجاح عبر كود الدعوة الخاص!`;
      setSuccessMessage(msg);
      setInviteCode('');
      if (onSubscriptionActivated) {
        onSubscriptionActivated(res.subscription, msg);
      }
    } finally {
      setIsRedeeming(false);
    }
  };

  return (
    <div
      dir="rtl"
      className={`rounded-2xl border transition-colors ${
        expanded
          ? 'bg-[#FAF7F2] border-[#D97757]/55 shadow-2xs'
          : 'bg-[#F5F1E8]/80 border-[#D8C7B2] hover:border-[#D97757]/50'
      }`}
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={expanded}
        className={`w-full flex items-center justify-between gap-2 text-right cursor-pointer ${
          compact ? 'px-3.5 py-2.5' : 'px-4 py-3'
        }`}
      >
        <span className="inline-flex items-center gap-2 text-xs font-display font-bold text-[#1F1F1C]">
          <Ticket className="w-3.5 h-3.5 text-[#D97757] shrink-0" aria-hidden="true" />
          <span>🎟️ لديك كود دعوة خاص؟</span>
        </span>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-[#D97757] shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-4 h-4 text-[#1F1F1C]/60 shrink-0" aria-hidden="true" />
        )}
      </button>

      {expanded && (
        <div
          className={`${
            compact ? 'px-3.5 pb-3.5' : 'px-4 pb-4'
          } pt-1 space-y-2.5 border-t border-[#D8C7B2]/70`}
        >
          <p className="text-[11px] text-[#1F1F1C]/72 leading-relaxed">
            أدخل كود الدعوة المعتمد لتفعيل{' '}
            <strong className="font-bold text-[#1F1F1C]">{planCycleLabel}</strong>{' '}
            فوراً والانتقال مباشرةً إلى «مساحتي».
          </p>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              dir="ltr"
              value={inviteCode}
              onChange={(e) => {
                setInviteCode(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleRedeem();
                }
              }}
              placeholder="أدخل كود الدعوة الخاص..."
              disabled={isRedeeming}
              autoComplete="off"
              className="flex-1 min-w-0 rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] focus:border-[#D97757] focus:outline-none px-3 py-2 text-xs font-mono font-bold text-[#1F1F1C] placeholder:text-[#1F1F1C]/40 placeholder:font-sans text-center sm:text-left"
            />
            <button
              type="button"
              disabled={isRedeeming || !inviteCode.trim()}
              onClick={() => void handleRedeem()}
              className="px-4 py-2 rounded-xl bg-[#1F1F1C] hover:bg-[#D97757] text-[#F5F1E8] text-xs font-display font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0 whitespace-nowrap"
            >
              {isRedeeming ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>جارٍ التحقق...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>تفعيل فوري للباقة</span>
                </>
              )}
            </button>
          </div>

          {errorMessage && (
            <div className="rounded-xl bg-[#FDFBF7] border border-[#C6432F]/45 px-3 py-2 text-[11px] font-bold text-[#A3301E]">
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div className="rounded-xl bg-[#EEF5F0] border border-[#2E5239]/35 px-3 py-2 text-[11px] font-bold text-[#2E5239] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
