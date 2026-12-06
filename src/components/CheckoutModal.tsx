import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Crown,
  ExternalLink,
  Lock,
  Loader2,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
  Copy,
  Check,
} from 'lucide-react';
import { CheckoutOrderRequest } from '../types/juthori';
import { generateWalletTransactionId } from '../services/firestoreService';
import {
  ANNUAL_BILLING_SAVINGS_PERCENT,
  BillingCycle,
  SUBSCRIPTION_PLANS,
  formatPlanPriceUsd,
  getPlanPriceUsd,
} from '../config/subscriptionPlans';
import {
  LiveBillingSubscription,
  PaidPlanTier,
  getPlanCycleArabicLabel,
  launchStripeCheckout,
} from '../services/billingService';
import {
  BillingUserContext,
  InviteCodeRedeemPanel,
} from './InviteCodeRedeemPanel';

export interface CheckoutExecutionResult {
  status: 'COMPLETED' | 'ALREADY_OWNED' | 'INSUFFICIENT_FUNDS';
  transactionId?: string;
  balanceAfter?: number;
  shortfallUsd?: number;
}

interface CheckoutModalProps {
  order: CheckoutOrderRequest | null;
  walletBalance?: number;
  userContext?: BillingUserContext | null;
  onClose: () => void;
  onSubscriptionActivated?: (
    subscription: LiveBillingSubscription,
    messageAr?: string
  ) => void;
  onExecutePayment?: (
    order: CheckoutOrderRequest,
    paymentMethod: 'wallet' | 'mada' | 'card' | 'apple_pay'
  ) => Promise<CheckoutExecutionResult>;
  onConfirmSuccess: (
    order: CheckoutOrderRequest,
    paymentMethod: 'wallet' | 'mada' | 'card' | 'apple_pay',
    invoiceNumber: string,
    alreadyExecutedAtomically?: boolean
  ) => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  order,
  walletBalance = 0,
  userContext,
  onClose,
  onSubscriptionActivated,
  onExecutePayment,
  onConfirmSuccess,
}) => {
  const isSubscriptionOrder = Boolean(
    order &&
      (order.type === 'upgrade_basic' ||
        order.type === 'upgrade_premium' ||
        order.type === 'upgrade_vip_60' ||
        order.type === 'unlock_root_5')
  );

  const initialPlanTier: PaidPlanTier =
    order?.targetPlanId === 'basic' ||
    order?.type === 'upgrade_basic' ||
    order?.type === 'unlock_root_5'
      ? 'basic'
      : 'premium';

  const initialCycle: BillingCycle =
    order?.billingCycle === 'monthly' ? 'monthly' : 'annual';

  const [selectedPlanTier, setSelectedPlanTier] =
    useState<PaidPlanTier>(initialPlanTier);
  const [selectedCycle, setSelectedCycle] = useState<BillingCycle>(initialCycle);
  const [isRedirectingStripe, setIsRedirectingStripe] = useState(false);

  // Legacy wallet-only micro-item state (for non-subscription capsule items)
  const [step, setStep] = useState<'summary' | 'processing' | 'receipt'>('summary');
  const [invoiceNumber, setInvoiceNumber] = useState(() =>
    generateWalletTransactionId()
  );
  const [isSubmittingWallet, setIsSubmittingWallet] = useState(false);
  const [alreadyOwnedNotice, setAlreadyOwnedNotice] = useState(false);
  const [executedAtomically, setExecutedAtomically] = useState(false);
  const [copiedReceiptRef, setCopiedReceiptRef] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  useEffect(() => {
    if (order) {
      setSelectedPlanTier(
        order.targetPlanId === 'basic' ||
          order.type === 'upgrade_basic' ||
          order.type === 'unlock_root_5'
          ? 'basic'
          : 'premium'
      );
      setSelectedCycle(order.billingCycle === 'monthly' ? 'monthly' : 'annual');
      setIsRedirectingStripe(false);
      setStep('summary');
      setInvoiceNumber(generateWalletTransactionId());
      setIsSubmittingWallet(false);
      setAlreadyOwnedNotice(false);
      setExecutedAtomically(false);
      setCopiedReceiptRef(false);
      setPaymentError(null);
    }
  }, [order?.id, order?.targetPlanId, order?.billingCycle, order?.type]);

  if (!order) return null;

  const activePlanDef = SUBSCRIPTION_PLANS[selectedPlanTier];
  const liveAmountUsd = isSubscriptionOrder
    ? getPlanPriceUsd(selectedPlanTier, selectedCycle)
    : order.amountUsd;

  const handleLaunchStripe = () => {
    if (isRedirectingStripe) return;
    setPaymentError(null);
    setIsRedirectingStripe(true);
    launchStripeCheckout({
      userId: userContext?.userId || userContext?.userEmail || 'guest',
      userEmail: userContext?.userEmail || '',
      userName: userContext?.userName || '',
      familyName: userContext?.familyName || '',
      planTier: selectedPlanTier,
      billingCycle: selectedCycle,
    });
  };

  const handleCopyInvoice = async () => {
    try {
      await navigator.clipboard.writeText(invoiceNumber);
      setCopiedReceiptRef(true);
      setTimeout(() => setCopiedReceiptRef(false), 2200);
    } catch {
      // Ignore clipboard restriction
    }
  };

  const handleWalletMicroPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingWallet || !onExecutePayment) return;
    setPaymentError(null);
    setIsSubmittingWallet(true);
    setStep('processing');

    try {
      const res = await onExecutePayment(order, 'wallet');
      if (res.status === 'INSUFFICIENT_FUNDS') {
        setPaymentError(
          `رصيد المحفظة الحالي ($${walletBalance.toFixed(2)}) غير كافٍ. يمكنك الترقية إلى الباقة المميزة لفتح كافة السلاسل.`
        );
        setStep('summary');
        return;
      }
      if (res.transactionId) {
        setInvoiceNumber(res.transactionId);
      }
      setAlreadyOwnedNotice(res.status === 'ALREADY_OWNED');
      setExecutedAtomically(true);
      setStep('receipt');
    } catch {
      setPaymentError('تعذّر إتمام العملية حالياً. يرجى المحاولة مرة أخرى.');
      setStep('summary');
    } finally {
      setIsSubmittingWallet(false);
    }
  };

  const handleFinishReceipt = () => {
    onConfirmSuccess(order, 'wallet', invoiceNumber, executedAtomically);
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[130] flex items-center justify-center bg-[#1F1F1C]/55 backdrop-blur-[2px] p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
    >
      <div className="w-full max-w-xl rounded-3xl bg-[#FDFBF7] border border-[#D8C7B2] shadow-2xl overflow-hidden my-auto">
        {/* Top Header */}
        <div className="bg-[#FAF7F2] text-[#1F1F1C] border-b border-[#D8C7B2] px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#D97757] text-[#F5F1E8] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="checkout-modal-title"
                className="text-sm sm:text-base font-display font-bold text-[#1F1F1C]"
              >
                {isSubscriptionOrder
                  ? 'إتمام الاشتراك الرسمي الآمن عبر Stripe — جذوري'
                  : 'تأكيد فتح الخدمة من رصيد الحساب — جذوري'}
              </h2>
              <p className="text-[11px] text-[#1F1F1C]/70">
                {isSubscriptionOrder
                  ? 'دفع مشفّر ومباشر عبر بوابة Stripe الرسمية مع عودة وتفعيل تلقائي في «مساحتي»'
                  : 'تفعيل فوري وموثّق في سجل حسابك'}
              </p>
            </div>
          </div>

          {!isRedirectingStripe && step !== 'processing' && (
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق نافذة الدفع"
              className="w-8 h-8 rounded-lg bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] flex items-center justify-center text-[#1F1F1C] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* LIVE STRIPE & INVITE CODE SUBSCRIPTION CHECKOUT */}
        {isSubscriptionOrder ? (
          <div className="p-6 sm:p-7 space-y-5 bg-[#F5F1E8]/60">
            {/* Plan & Billing Cycle Selector (All 4 Official Options) */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-display font-bold text-[#1F1F1C]">
                  الباقة ودورة الاشتراك المختارة:
                </span>
                <div
                  role="group"
                  aria-label="دورة الاشتراك"
                  className="inline-flex items-center p-1 rounded-xl bg-[#E8DED2] border border-[#D8C7B2]"
                >
                  <button
                    type="button"
                    disabled={isRedirectingStripe}
                    onClick={() => setSelectedCycle('monthly')}
                    className={`px-3 py-1 rounded-lg text-[11px] font-display font-bold transition-colors cursor-pointer ${
                      selectedCycle === 'monthly'
                        ? 'bg-[#FDFBF7] text-[#1F1F1C] border border-[#D8C7B2]'
                        : 'text-[#1F1F1C]/70 hover:text-[#1F1F1C]'
                    }`}
                  >
                    شهري
                  </button>
                  <button
                    type="button"
                    disabled={isRedirectingStripe}
                    onClick={() => setSelectedCycle('annual')}
                    className={`px-3 py-1 rounded-lg text-[11px] font-display font-bold transition-colors cursor-pointer ${
                      selectedCycle === 'annual'
                        ? 'bg-[#D97757] text-[#F5F1E8]'
                        : 'text-[#1F1F1C]/70 hover:text-[#1F1F1C]'
                    }`}
                  >
                    سنوي · وفّر {ANNUAL_BILLING_SAVINGS_PERCENT}%
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {(['basic', 'premium'] as PaidPlanTier[]).map((tier) => {
                  const def = SUBSCRIPTION_PLANS[tier];
                  const tierPrice = getPlanPriceUsd(tier, selectedCycle);
                  const isSelected = selectedPlanTier === tier;
                  return (
                    <button
                      key={tier}
                      type="button"
                      disabled={isRedirectingStripe}
                      onClick={() => setSelectedPlanTier(tier)}
                      className={`p-3.5 rounded-2xl border text-right transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                        isSelected
                          ? 'bg-[#FDFBF7] border-2 border-[#D97757] shadow-xs'
                          : 'bg-[#FAF7F2] border-[#D8C7B2] hover:border-[#D97757]/55'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-display font-extrabold text-[#1F1F1C]">
                          {tier === 'premium' ? (
                            <Crown className="w-3.5 h-3.5 text-[#D97757]" />
                          ) : (
                            <ScrollText className="w-3.5 h-3.5 text-[#D97757]" />
                          )}
                          <span>{def.nameAr}</span>
                        </span>
                        {isSelected && (
                          <Check className="w-4 h-4 text-[#D97757] shrink-0" />
                        )}
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span
                          dir="ltr"
                          className="text-lg font-display font-extrabold text-[#D97757] tabular-nums"
                        >
                          {formatPlanPriceUsd(tierPrice)}
                        </span>
                        <span className="text-[11px] text-[#1F1F1C]/65">
                          {selectedCycle === 'annual' ? '/ سنة' : '/ شهر'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Official Summary Card */}
            <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-4 sm:p-5 space-y-2.5 shadow-2xs">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-display font-bold text-[#D97757]">
                    ملخص الاشتراك الرسمي
                  </span>
                  <h3 className="text-base sm:text-lg font-display font-extrabold text-[#1F1F1C] mt-0.5">
                    {getPlanCycleArabicLabel(selectedPlanTier, selectedCycle)}
                  </h3>
                  <p className="text-xs text-[#1F1F1C]/75 mt-1 leading-relaxed">
                    {activePlanDef.taglineAr}
                  </p>
                </div>
                <div className="text-left shrink-0 bg-[#F5F1E8] border border-[#D8C7B2] px-3.5 py-2 rounded-xl">
                  <div className="text-[10px] text-[#1F1F1C]/65">المبلغ</div>
                  <div
                    dir="ltr"
                    className="text-xl font-display font-extrabold text-[#D97757] tabular-nums"
                  >
                    {formatPlanPriceUsd(liveAmountUsd)}
                  </div>
                </div>
              </div>

              <div className="pt-2.5 border-t border-[#D8C7B2]/65 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#1F1F1C]/75">
                <span className="inline-flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-[#2E5239]" />
                  <span>بوابة Stripe المشفّرة رسمياً (Visa · MasterCard · Apple Pay)</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#D97757]" />
                  <span>عودة تلقائية فورية وتفعيل مباشر في «مساحتي»</span>
                </span>
              </div>
            </div>

            {paymentError && (
              <div className="rounded-xl bg-[#FDFBF7] border border-[#C6432F]/45 px-3.5 py-2.5 text-xs font-bold text-[#A3301E]">
                {paymentError}
              </div>
            )}

            {/* Primary Live Stripe Checkout CTA */}
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                disabled={isRedirectingStripe}
                onClick={handleLaunchStripe}
                className="flex-1 py-3.5 px-5 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-sm font-display font-extrabold flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed"
              >
                {isRedirectingStripe ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جارٍ تحويلك إلى بوابة Stripe الآمنة...</span>
                  </>
                ) : (
                  <>
                    <CreditCard className="w-4 h-4" />
                    <span>
                      متابعة الدفع الآمن عبر Stripe ({formatPlanPriceUsd(liveAmountUsd)})
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 opacity-85" />
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={isRedirectingStripe}
                onClick={onClose}
                className="py-3.5 px-4 rounded-xl bg-[#E8DED2] hover:bg-[#D8C7B2]/70 text-[#1F1F1C] text-xs font-display font-bold cursor-pointer disabled:opacity-50"
              >
                إلغاء
              </button>
            </div>

            {/* Server-Verified Invite Code Section (Works with all 4 plan/cycle options) */}
            <InviteCodeRedeemPanel
              planTier={selectedPlanTier}
              billingCycle={selectedCycle}
              userContext={userContext}
              onSubscriptionActivated={(subscription, messageAr) => {
                if (onSubscriptionActivated) {
                  onSubscriptionActivated(subscription, messageAr);
                }
                onClose();
              }}
            />
          </div>
        ) : (
          <>
            {/* NON-SUBSCRIPTION MICRO-ITEM (WALLET ONLY — NO SIMULATED CARD FORM) */}
            {step === 'summary' && (
              <form
                onSubmit={handleWalletMicroPayment}
                className="p-6 sm:p-7 space-y-5 bg-[#F5F1E8]/60"
              >
                <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-4 sm:p-5 space-y-2 shadow-2xs">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-display font-bold text-[#D97757]">
                        ملخص الخدمة المختارة
                      </span>
                      <h3 className="text-base sm:text-lg font-display font-extrabold text-[#1F1F1C] mt-0.5">
                        {order.title}
                      </h3>
                      <p className="text-xs text-[#1F1F1C]/75 mt-1 leading-relaxed">
                        {order.subtitle}
                      </p>
                    </div>
                    <div className="text-left shrink-0 bg-[#F5F1E8] border border-[#D8C7B2] px-3.5 py-2 rounded-xl">
                      <div className="text-[10px] text-[#1F1F1C]/65">الإجمالي</div>
                      <div
                        dir="ltr"
                        className="text-xl font-display font-extrabold text-[#D97757] tabular-nums"
                      >
                        ${order.amountUsd.toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-4 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 font-display font-bold text-[#1F1F1C]">
                    <Wallet className="w-4 h-4 text-[#D97757]" />
                    <span>رصيد محفظة حسابك المتاح:</span>
                  </span>
                  <span dir="ltr" className="font-mono font-extrabold text-[#1F1F1C]">
                    ${walletBalance.toFixed(2)}
                  </span>
                </div>

                {paymentError && (
                  <div className="rounded-xl bg-[#FDFBF7] border border-[#C6432F]/45 px-3.5 py-2.5 text-xs font-bold text-[#A3301E]">
                    {paymentError}
                  </div>
                )}

                <div className="pt-1 flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="submit"
                    disabled={isSubmittingWallet}
                    className="flex-1 py-3.5 px-5 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-sm font-display font-extrabold flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    {isSubmittingWallet ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Lock className="w-4 h-4" />
                    )}
                    <span>
                      تأكيد التفعيل من رصيد المحفظة (${order.amountUsd.toFixed(2)})
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={isSubmittingWallet}
                    onClick={onClose}
                    className="py-3.5 px-4 rounded-xl bg-[#E8DED2] hover:bg-[#D8C7B2]/70 text-[#1F1F1C] text-xs font-display font-bold cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            )}

            {step === 'processing' && (
              <div className="p-10 sm:p-14 text-center space-y-5 bg-[#F5F1E8]/60">
                <div className="w-20 h-20 rounded-full bg-[#D97757]/15 border-2 border-[#D97757] text-[#D97757] flex items-center justify-center mx-auto shadow-inner">
                  <Loader2 className="w-10 h-10 animate-spin" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg sm:text-xl font-display font-extrabold text-[#1F1F1C]">
                    جاري تحديث صلاحيات حسابك...
                  </h3>
                </div>
              </div>
            )}

            {step === 'receipt' && (
              <div className="p-6 sm:p-8 text-center space-y-6 bg-[#F5F1E8]/60">
                <div className="w-20 h-20 rounded-full bg-[#D97757] text-[#F5F1E8] flex items-center justify-center mx-auto shadow-lg ring-8 ring-[#D97757]/20">
                  <CheckCircle2 className="w-11 h-11" />
                </div>
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E8DED2] border border-[#D8C7B2] text-xs font-mono font-bold text-[#D97757]">
                    <Sparkles className="w-3.5 h-3.5 text-[#D97757]" />
                    <span dir="ltr">{invoiceNumber}</span>
                    <button
                      type="button"
                      onClick={handleCopyInvoice}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FAF7F2] hover:bg-[#D97757] hover:text-[#F5F1E8] text-[#1F1F1C] text-[10px] font-sans font-bold transition-colors cursor-pointer"
                    >
                      {copiedReceiptRef ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>تم النسخ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>نسخ المرجع</span>
                        </>
                      )}
                    </button>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-display font-extrabold text-[#1F1F1C]">
                    {alreadyOwnedNotice
                      ? 'الخدمة مفعّلة مسبقاً في حسابك!'
                      : 'تم التفعيل بنجاح!'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={handleFinishReceipt}
                  className="w-full py-3.5 px-6 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-sm sm:text-base font-display font-extrabold flex items-center justify-center gap-2 transition-colors shadow-md cursor-pointer"
                >
                  <span>متابعة العمل في لوحة التحكم</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
