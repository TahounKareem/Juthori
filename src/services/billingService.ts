import {
  JUTHORI_BILLING_ADMIN_LEDGER_URL,
  JUTHORI_BILLING_REDEEM_INVITE_URL,
  JUTHORI_BILLING_STATUS_URL,
  JUTHORI_BILLING_VERIFY_STRIPE_RETURN_URL,
  fetchJuthoriWithTimeout,
  safeParseJsonResponse,
} from '../config/juthoriApiConfig';
import {
  BillingCycle,
  SUBSCRIPTION_PLANS,
  getPlanPriceUsd,
} from '../config/subscriptionPlans';

export type PaidPlanTier = 'basic' | 'premium';
export type BackendBillingCycle = 'monthly' | 'yearly';
export type ActivationChannel = 'STRIPE' | 'INVITE_CODE' | 'ADMIN';

/**
 * 4 Official Live Stripe Payment Links — single source of truth across the entire platform.
 */
export const OFFICIAL_STRIPE_PAYMENT_LINKS: Record<
  PaidPlanTier,
  Record<BackendBillingCycle, string>
> = {
  basic: {
    monthly: 'https://buy.stripe.com/6oU28s2IF5tL4s22578so06',
    yearly: 'https://buy.stripe.com/5kQbJ24QN5tL7EedNP8so07',
  },
  premium: {
    monthly: 'https://buy.stripe.com/3cI00k82Z3lD7Ee6ln8so08',
    yearly: 'https://buy.stripe.com/aFacN6cjf1dvaQq1138so09',
  },
};

export const PENDING_CHECKOUT_STORAGE_KEY = 'juthori_pending_checkout';

export interface PendingCheckoutContext {
  userId: string;
  userEmail?: string;
  userName?: string;
  familyName?: string;
  planTier: PaidPlanTier;
  billingCycle: BackendBillingCycle;
  ts: number;
}

export interface LiveBillingSubscription {
  active: boolean;
  planTier: PaidPlanTier;
  billingCycle: BackendBillingCycle;
  activationChannel: ActivationChannel;
  status: string;
  stripeSessionId?: string;
  referenceId?: string;
  amountUsd: number;
  activatedAt?: string;
  expiresAt?: string;
  userId?: string;
  userEmail?: string;
  userName?: string;
  familyName?: string;
}

export interface BillingApiResponse {
  ok: boolean;
  subscription?: LiveBillingSubscription | null;
  messageAr?: string;
  error?: string;
}

export interface AdminBillingLedgerRow {
  id: string;
  userId: string;
  userName: string;
  familyName: string;
  userEmail: string;
  planTier: PaidPlanTier;
  billingCycle: BackendBillingCycle;
  activationChannel: ActivationChannel;
  status: string;
  stripeSessionId?: string;
  inviteReference?: string;
  amountUsd: number;
  activatedAt?: string;
  expiresAt?: string;
}

export interface AdminBillingLedgerSummary {
  totalActiveSubscribers: number;
  stripePaidSubscribers: number;
  inviteCodeSubscribers: number;
  totalStripeRevenueUsd: number;
  breakdown: {
    basic_monthly: number;
    basic_yearly: number;
    premium_monthly: number;
    premium_yearly: number;
  };
}

export interface AdminBillingLedgerResponse {
  ok: boolean;
  summary: AdminBillingLedgerSummary;
  rows: AdminBillingLedgerRow[];
  subscribers?: AdminBillingLedgerRow[];
  recentTransactions?: AdminBillingLedgerRow[];
  error?: string;
}

export interface StripeReturnQueryParams {
  paymentReturn: 'stripe';
  sessionId: string;
  planTier?: PaidPlanTier;
  billingCycle?: BackendBillingCycle;
}

export function toBackendBillingCycle(
  cycle?: BillingCycle | BackendBillingCycle | string | null
): BackendBillingCycle {
  const clean = String(cycle || '')
    .trim()
    .toLowerCase();
  if (clean === 'annual' || clean === 'yearly' || clean === 'year') {
    return 'yearly';
  }
  return 'monthly';
}

export function toAppBillingCycle(
  cycle?: BillingCycle | BackendBillingCycle | string | null
): BillingCycle {
  return toBackendBillingCycle(cycle) === 'yearly' ? 'annual' : 'monthly';
}

export function normalizePaidPlanTier(raw?: string | null): PaidPlanTier | null {
  const clean = String(raw || '')
    .trim()
    .toLowerCase();
  if (
    clean === 'premium' ||
    clean === 'premium_annual' ||
    clean === 'vip' ||
    clean === 'annual_vip'
  ) {
    return 'premium';
  }
  if (
    clean === 'basic' ||
    clean === 'basic_verified' ||
    clean === 'paid_5_root'
  ) {
    return 'basic';
  }
  return null;
}

export function normalizeActivationChannel(raw?: string | null): ActivationChannel {
  const clean = String(raw || '')
    .trim()
    .toUpperCase();
  if (
    clean === 'INVITE_CODE' ||
    clean === 'INVITE' ||
    clean === 'PROMO' ||
    clean === 'FREE_INVITE' ||
    clean === 'COUPON'
  ) {
    return 'INVITE_CODE';
  }
  if (clean === 'ADMIN' || clean === 'MANUAL') {
    return 'ADMIN';
  }
  return 'STRIPE';
}

export function getPlanCycleArabicLabel(
  planTier: PaidPlanTier,
  cycle: BillingCycle | BackendBillingCycle
): string {
  const planName =
    planTier === 'premium'
      ? SUBSCRIPTION_PLANS.premium.nameAr
      : SUBSCRIPTION_PLANS.basic.nameAr;
  const cycleName = toBackendBillingCycle(cycle) === 'yearly' ? 'سنوي' : 'شهري';
  return `${planName} — ${cycleName}`;
}

export function buildStripeCheckoutUrl(params: {
  userId: string;
  userEmail?: string;
  planTier: PaidPlanTier;
  billingCycle: BillingCycle | BackendBillingCycle;
}): string {
  const backendCycle = toBackendBillingCycle(params.billingCycle);
  const stripeBaseLink = OFFICIAL_STRIPE_PAYMENT_LINKS[params.planTier][backendCycle];
  const safeUid = (params.userId || params.userEmail || 'guest').trim();
  const clientRef = `${safeUid}__${params.planTier}__${backendCycle}`;
  const query = new URLSearchParams();
  query.set('client_reference_id', clientRef);
  if (params.userEmail && params.userEmail.trim()) {
    query.set('prefilled_email', params.userEmail.trim());
  }
  return `${stripeBaseLink}?${query.toString()}`;
}

export function savePendingCheckout(context: {
  userId: string;
  userEmail?: string;
  userName?: string;
  familyName?: string;
  planTier: PaidPlanTier;
  billingCycle: BillingCycle | BackendBillingCycle;
}): PendingCheckoutContext {
  const payload: PendingCheckoutContext = {
    userId: (context.userId || '').trim(),
    userEmail: (context.userEmail || '').trim(),
    userName: (context.userName || '').trim(),
    familyName: (context.familyName || '').trim(),
    planTier: context.planTier,
    billingCycle: toBackendBillingCycle(context.billingCycle),
    ts: Date.now(),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        PENDING_CHECKOUT_STORAGE_KEY,
        JSON.stringify(payload)
      );
    } catch {
      // Ignore storage quota errors
    }
  }
  return payload;
}

export function readPendingCheckout(): PendingCheckoutContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PENDING_CHECKOUT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingCheckoutContext>;
    const tier = normalizePaidPlanTier(parsed.planTier);
    if (!tier) return null;
    // Expire pending checkout markers older than 24 hours
    if (typeof parsed.ts === 'number' && Date.now() - parsed.ts > 24 * 60 * 60 * 1000) {
      window.localStorage.removeItem(PENDING_CHECKOUT_STORAGE_KEY);
      return null;
    }
    return {
      userId: String(parsed.userId || '').trim(),
      userEmail: String(parsed.userEmail || '').trim(),
      userName: String(parsed.userName || '').trim(),
      familyName: String(parsed.familyName || '').trim(),
      planTier: tier,
      billingCycle: toBackendBillingCycle(parsed.billingCycle),
      ts: typeof parsed.ts === 'number' ? parsed.ts : Date.now(),
    };
  } catch {
    return null;
  }
}

export function clearPendingCheckout(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PENDING_CHECKOUT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Saves pending checkout context and redirects cleanly to the official Stripe Payment Link
 * without ever using `window.open`.
 */
export function launchStripeCheckout(params: {
  userId: string;
  userEmail?: string;
  userName?: string;
  familyName?: string;
  planTier: PaidPlanTier;
  billingCycle: BillingCycle | BackendBillingCycle;
}): string {
  savePendingCheckout(params);
  const checkoutUrl = buildStripeCheckoutUrl(params);

  if (typeof window !== 'undefined') {
    try {
      if (window.top && window.top !== window) {
        window.top.location.href = checkoutUrl;
      } else {
        window.location.assign(checkoutUrl);
      }
    } catch {
      window.location.assign(checkoutUrl);
    }
  }
  return checkoutUrl;
}

export function readStripeReturnParamsFromWindow(): StripeReturnQueryParams | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const paymentReturn = (params.get('payment_return') || '').trim().toLowerCase();
    const sessionId = (params.get('session_id') || '').trim();
    if (paymentReturn !== 'stripe' || !sessionId) {
      return null;
    }
    const planParam = normalizePaidPlanTier(
      params.get('plan') || params.get('plan_tier')
    );
    const rawCycle = params.get('cycle') || params.get('billing_cycle');
    const cycleParam = rawCycle ? toBackendBillingCycle(rawCycle) : undefined;
    return {
      paymentReturn: 'stripe',
      sessionId,
      planTier: planParam || undefined,
      billingCycle: cycleParam,
    };
  } catch {
    return null;
  }
}

export function cleanStripeReturnParamsFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    const keysToRemove = [
      'payment_return',
      'session_id',
      'plan',
      'plan_tier',
      'cycle',
      'billing_cycle',
    ];
    let changed = false;
    keysToRemove.forEach((k) => {
      if (url.searchParams.has(k)) {
        url.searchParams.delete(k);
        changed = true;
      }
    });
    if (changed) {
      const cleanQs = url.searchParams.toString();
      const nextUrl = `${url.pathname}${cleanQs ? `?${cleanQs}` : ''}${url.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  } catch {
    // Ignore history API restrictions
  }
}

function normalizeSubscriptionRecord(
  raw: Record<string, unknown> | null | undefined,
  fallback?: {
    planTier?: PaidPlanTier;
    billingCycle?: BackendBillingCycle;
    activationChannel?: ActivationChannel;
    stripeSessionId?: string;
    userId?: string;
    userEmail?: string;
    userName?: string;
    familyName?: string;
  }
): LiveBillingSubscription | null {
  if (!raw || typeof raw !== 'object') return null;

  const tier =
    normalizePaidPlanTier(
      String(raw.plan_tier ?? raw.planTier ?? raw.plan ?? raw.tier ?? '')
    ) || fallback?.planTier;
  if (!tier) return null;

  const statusRaw = String(raw.status ?? 'active')
    .trim()
    .toLowerCase();
  const isActive =
    raw.active === false
      ? false
      : statusRaw !== 'canceled' &&
        statusRaw !== 'cancelled' &&
        statusRaw !== 'expired' &&
        statusRaw !== 'inactive' &&
        statusRaw !== 'free';

  const backendCycle = toBackendBillingCycle(
    String(
      raw.billing_cycle ??
        raw.billingCycle ??
        raw.cycle ??
        fallback?.billingCycle ??
        'monthly'
    )
  );
  const channel = normalizeActivationChannel(
    String(
      raw.activation_channel ??
        raw.activationChannel ??
        raw.channel ??
        raw.source ??
        fallback?.activationChannel ??
        'STRIPE'
    )
  );

  const rawAmount = Number(
    raw.amount_usd ?? raw.amountUsd ?? raw.amount_paid_usd ?? raw.amount ?? NaN
  );
  const amountUsd = Number.isFinite(rawAmount) && rawAmount >= 0
    ? Number(rawAmount.toFixed(2))
    : channel === 'INVITE_CODE'
    ? 0
    : getPlanPriceUsd(tier, toAppBillingCycle(backendCycle));

  const stripeSessionId = String(
    raw.stripe_session_id ??
      raw.stripeSessionId ??
      raw.session_id ??
      fallback?.stripeSessionId ??
      ''
  ).trim() || undefined;

  const referenceId =
    String(
      raw.reference_id ??
        raw.referenceId ??
        raw.subscription_id ??
        raw.id ??
        stripeSessionId ??
        ''
    ).trim() || undefined;

  return {
    active: isActive,
    planTier: tier,
    billingCycle: backendCycle,
    activationChannel: channel,
    status: String(raw.status ?? 'active'),
    stripeSessionId,
    referenceId,
    amountUsd,
    activatedAt:
      String(
        raw.activated_at ?? raw.activatedAt ?? raw.created_at ?? raw.createdAt ?? ''
      ).trim() || undefined,
    expiresAt:
      String(
        raw.expires_at ??
          raw.expiresAt ??
          raw.current_period_end ??
          raw.renewal_at ??
          ''
      ).trim() || undefined,
    userId: String(raw.user_id ?? raw.userId ?? fallback?.userId ?? '').trim() || undefined,
    userEmail:
      String(raw.user_email ?? raw.userEmail ?? fallback?.userEmail ?? '').trim() ||
      undefined,
    userName:
      String(raw.user_name ?? raw.userName ?? fallback?.userName ?? '').trim() ||
      undefined,
    familyName:
      String(raw.family_name ?? raw.familyName ?? fallback?.familyName ?? '').trim() ||
      undefined,
  };
}

/**
 * Redeems a private invite code exclusively on the official German server.
 * Zero hardcoded invite codes exist in the frontend.
 */
export async function redeemInviteCode(params: {
  inviteCode: string;
  userId: string;
  userEmail: string;
  userName?: string;
  familyName?: string;
  planTier: PaidPlanTier;
  billingCycle: BillingCycle | BackendBillingCycle;
}): Promise<BillingApiResponse> {
  const cleanCode = params.inviteCode.trim();
  if (!cleanCode) {
    return {
      ok: false,
      error: 'يرجى إدخال كود الدعوة الخاص أولاً.',
    };
  }

  const backendCycle = toBackendBillingCycle(params.billingCycle);

  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_BILLING_REDEEM_INVITE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        invite_code: cleanCode,
        user_id: params.userId,
        user_email: params.userEmail,
        user_name: params.userName || '',
        family_name: params.familyName || '',
        plan_tier: params.planTier,
        billing_cycle: backendCycle,
      }),
      timeoutMs: 15000,
    });

    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    const data = parsed.data;

    if (!parsed.ok || !data || data.ok !== true) {
      const serverMsg =
        (data &&
          String(
            data.message_ar ??
              data.message ??
              data.detail ??
              data.error ??
              ''
          ).trim()) ||
        'كود الدعوة غير صحيح أو منتهي الصلاحية. يرجى التأكد والمحاولة مرة أخرى.';
      return {
        ok: false,
        error: serverMsg,
      };
    }

    const rawSub =
      (data.subscription as Record<string, unknown> | undefined) || data;
    const subscription = normalizeSubscriptionRecord(rawSub, {
      planTier: params.planTier,
      billingCycle: backendCycle,
      activationChannel: 'INVITE_CODE',
      userId: params.userId,
      userEmail: params.userEmail,
      userName: params.userName,
      familyName: params.familyName,
    });

    if (!subscription) {
      return {
        ok: false,
        error: 'تعذّر قراءة بيانات التفعيل من الخادم. يرجى المحاولة مرة أخرى.',
      };
    }

    return {
      ok: true,
      subscription,
      messageAr:
        String(data.message_ar ?? data.message ?? '').trim() ||
        `تم تفعيل ${getPlanCycleArabicLabel(
          subscription.planTier,
          subscription.billingCycle
        )} بنجاح عبر كود الدعوة الخاص!`,
    };
  } catch {
    return {
      ok: false,
      error:
        'تعذّر الاتصال بخادم التفعيل حالياً. يرجى التحقق من اتصالك بالإنترنت والمحاولة مجدداً.',
    };
  }
}

/**
 * Verifies a returning Stripe Checkout session on the official German server.
 */
export async function verifyStripeReturn(params: {
  sessionId: string;
  planTier?: PaidPlanTier;
  billingCycle?: BillingCycle | BackendBillingCycle;
  userId?: string;
  userEmail?: string;
  userName?: string;
  familyName?: string;
}): Promise<BillingApiResponse> {
  const cleanSessionId = params.sessionId.trim();
  if (!cleanSessionId) {
    return {
      ok: false,
      error: 'معرّف جلسة الدفع مفقود في رابط العودة.',
    };
  }

  const backendCycle = params.billingCycle
    ? toBackendBillingCycle(params.billingCycle)
    : undefined;

  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_BILLING_VERIFY_STRIPE_RETURN_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          session_id: cleanSessionId,
          plan_tier: params.planTier || '',
          billing_cycle: backendCycle || '',
          user_id: params.userId || '',
          user_email: params.userEmail || '',
          user_name: params.userName || '',
          family_name: params.familyName || '',
        }),
        timeoutMs: 18000,
      }
    );

    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    const data = parsed.data;

    if (!parsed.ok || !data || data.ok !== true) {
      const serverMsg =
        (data &&
          String(
            data.message_ar ??
              data.message ??
              data.detail ??
              data.error ??
              ''
          ).trim()) ||
        'لم نتمكن من تأكيد عملية الدفع عبر Stripe حتى الآن. يمكنك إعادة المحاولة خلال لحظات.';
      return {
        ok: false,
        error: serverMsg,
      };
    }

    const rawSub =
      (data.subscription as Record<string, unknown> | undefined) || data;
    const subscription = normalizeSubscriptionRecord(rawSub, {
      planTier: params.planTier,
      billingCycle: backendCycle,
      activationChannel: 'STRIPE',
      stripeSessionId: cleanSessionId,
      userId: params.userId,
      userEmail: params.userEmail,
      userName: params.userName,
      familyName: params.familyName,
    });

    if (!subscription) {
      return {
        ok: false,
        error: 'تم استلام رد غير مكتمل من خادم الاشتراكات.',
      };
    }

    return {
      ok: true,
      subscription,
      messageAr:
        String(data.message_ar ?? data.message ?? '').trim() ||
        `تم تأكيد اشتراكك بنجاح وتفعيل ${getPlanCycleArabicLabel(
          subscription.planTier,
          subscription.billingCycle
        )}!`,
    };
  } catch {
    return {
      ok: false,
      error:
        'تعذّر الوصول إلى خادم التحقق من الاشتراك مؤقتاً. يرجى الضغط على إعادة المحاولة.',
    };
  }
}

/**
 * Fetches the live subscription status for a user from the German backend
 * so Stripe Webhook updates synchronize automatically upon sign-in or dashboard load.
 */
export async function fetchLiveBillingStatus(params: {
  userId?: string;
  userEmail?: string;
}): Promise<BillingApiResponse> {
  const cleanUid = (params.userId || '').trim();
  const cleanEmail = (params.userEmail || '').trim();
  if (!cleanUid && !cleanEmail) {
    return { ok: false, subscription: null };
  }

  const qs = new URLSearchParams();
  if (cleanUid) qs.set('user_id', cleanUid);
  if (cleanEmail) qs.set('user_email', cleanEmail);

  try {
    const resp = await fetchJuthoriWithTimeout(
      `${JUTHORI_BILLING_STATUS_URL}?${qs.toString()}`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeoutMs: 10000,
      }
    );

    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    const data = parsed.data;
    if (!parsed.ok || !data) {
      return { ok: false, subscription: null };
    }

    const rawSub =
      (data.subscription as Record<string, unknown> | null | undefined) ??
      (data.active_subscription as Record<string, unknown> | null | undefined) ??
      (data.plan_tier || data.planTier ? data : null);

    const subscription = normalizeSubscriptionRecord(rawSub, {
      userId: cleanUid,
      userEmail: cleanEmail,
    });

    return {
      ok: true,
      subscription: subscription && subscription.active ? subscription : null,
    };
  } catch {
    return { ok: false, subscription: null };
  }
}

function normalizeRawBillingLedgerRow(
  item: Record<string, unknown>,
  idx: number,
  prefix = 'sub'
): AdminBillingLedgerRow {
  const tier =
    normalizePaidPlanTier(
      String(
        item.plan_tier ??
          item.planTier ??
          item.plan ??
          item.tier ??
          'basic'
      )
    ) || 'basic';
  const cycle = toBackendBillingCycle(
    String(
      item.billing_cycle ??
        item.billingCycle ??
        item.cycle ??
        item.interval ??
        'monthly'
    )
  );
  const rawInviteCode = String(
    item.invite_code ??
      item.inviteCode ??
      item.invite_code_used ??
      item.invite_code_label ??
      item.invite_code_masked ??
      item.invite_reference ??
      item.coupon_code ??
      item.reference_id ??
      ''
  ).trim();
  const rawChannelSource = String(
    item.activation_channel ??
      item.activationChannel ??
      item.channel ??
      item.payment_method ??
      item.source ??
      (rawInviteCode ? 'INVITE_CODE' : 'STRIPE')
  );
  const channel = normalizeActivationChannel(rawChannelSource);
  const rawAmount = Number(
    item.amount_usd ??
      item.amountUsd ??
      item.amount_paid_usd ??
      item.amount ??
      NaN
  );
  const amountUsd =
    Number.isFinite(rawAmount) && rawAmount >= 0
      ? Number(rawAmount.toFixed(2))
      : channel === 'INVITE_CODE'
      ? 0
      : getPlanPriceUsd(tier, toAppBillingCycle(cycle));

  return {
    id: String(
      item.id ??
        item.transaction_id ??
        item.subscription_id ??
        item.stripe_session_id ??
        `${prefix}_${idx}`
    ),
    userId: String(item.user_id ?? item.userId ?? '').trim(),
    userName: String(
      item.user_name ??
        item.userName ??
        item.full_name ??
        item.fullName ??
        item.customer_name ??
        'مشترك جذوري'
    ).trim(),
    familyName: String(
      item.family_name ?? item.familyName ?? '—'
    ).trim(),
    userEmail: String(
      item.user_email ??
        item.userEmail ??
        item.email ??
        item.customer_email ??
        '—'
    ).trim(),
    planTier: tier,
    billingCycle: cycle,
    activationChannel: channel,
    status: String(item.status ?? item.event_status ?? 'active').trim(),
    stripeSessionId:
      String(
        item.stripe_session_id ??
          item.stripeSessionId ??
          item.session_id ??
          ''
      ).trim() || undefined,
    inviteReference: rawInviteCode || undefined,
    amountUsd,
    activatedAt:
      String(
        item.activated_at ??
          item.activatedAt ??
          item.paid_at ??
          item.created_at ??
          item.createdAt ??
          item.timestamp ??
          ''
      ).trim() || undefined,
    expiresAt:
      String(
        item.expires_at ??
          item.expiresAt ??
          item.current_period_end ??
          item.renewal_at ??
          ''
      ).trim() || undefined,
  };
}

function applyLedgerRowFilters(
  list: AdminBillingLedgerRow[],
  params?: {
    channel?: 'ALL' | 'STRIPE' | 'INVITE_CODE';
    plan?: 'ALL' | 'basic' | 'premium';
    q?: string;
  }
): AdminBillingLedgerRow[] {
  const normChannel = String(params?.channel || 'ALL')
    .trim()
    .toUpperCase();
  const normPlan = String(params?.plan || 'ALL')
    .trim()
    .toLowerCase();
  const normQ = String(params?.q || '')
    .trim()
    .toLowerCase();

  return list.filter((row) => {
    if (normChannel && normChannel !== 'ALL') {
      if (row.activationChannel.toUpperCase() !== normChannel) {
        return false;
      }
    }
    if (normPlan && normPlan !== 'all') {
      if (row.planTier.toLowerCase() !== normPlan) {
        return false;
      }
    }
    if (normQ) {
      const haystack = [
        row.id,
        row.userId,
        row.userName,
        row.familyName,
        row.userEmail,
        row.stripeSessionId || '',
        row.inviteReference || '',
        row.planTier,
        row.billingCycle,
        row.activationChannel,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normQ)) {
        return false;
      }
    }
    return true;
  });
}

/**
 * Fetches live subscriptions & revenue ledger for the Admin Dashboard.
 */
export async function fetchAdminBillingLedger(params?: {
  channel?: 'ALL' | 'STRIPE' | 'INVITE_CODE';
  plan?: 'ALL' | 'basic' | 'premium';
  q?: string;
}): Promise<AdminBillingLedgerResponse> {
  const qs = new URLSearchParams();
  const requestedChannel = String(params?.channel || 'ALL')
    .trim()
    .toUpperCase();
  const requestedPlan = String(params?.plan || 'ALL')
    .trim()
    .toLowerCase();
  const requestedQ = String(params?.q || '').trim();

  // Only pass narrowing query params when not ALL so strict backends never reject "ALL"
  if (requestedChannel && requestedChannel !== 'ALL') {
    qs.set('channel', requestedChannel);
  }
  if (requestedPlan && requestedPlan !== 'all') {
    qs.set('plan', requestedPlan);
  }
  if (requestedQ) {
    qs.set('q', requestedQ);
  }

  const emptySummary: AdminBillingLedgerSummary = {
    totalActiveSubscribers: 0,
    stripePaidSubscribers: 0,
    inviteCodeSubscribers: 0,
    totalStripeRevenueUsd: 0,
    breakdown: {
      basic_monthly: 0,
      basic_yearly: 0,
      premium_monthly: 0,
      premium_yearly: 0,
    },
  };

  try {
    const querySuffix = qs.toString() ? `?${qs.toString()}` : '';
    const resp = await fetchJuthoriWithTimeout(
      `${JUTHORI_BILLING_ADMIN_LEDGER_URL}${querySuffix}`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeoutMs: 14000,
      }
    );

    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    const data = parsed.data;

    if (!parsed.ok || !data) {
      return {
        ok: false,
        summary: emptySummary,
        rows: [],
        subscribers: [],
        recentTransactions: [],
        error:
          parsed.error ||
          'تعذّر تحميل سجل الاشتراكات الحي من السيرفر حالياً.',
      };
    }

    const nestedData =
      data.data && typeof data.data === 'object' && !Array.isArray(data.data)
        ? (data.data as Record<string, unknown>)
        : null;
    const payload = nestedData || data;

    // Parse active subscribers array (supports `subscribers`, `items`, `subscriptions`, `rows`, `ledger`)
    const rawSubscribers = (
      Array.isArray(payload.subscribers)
        ? payload.subscribers
        : Array.isArray(data.subscribers)
        ? data.subscribers
        : Array.isArray(payload.items)
        ? payload.items
        : Array.isArray(payload.subscriptions)
        ? payload.subscriptions
        : Array.isArray(payload.rows)
        ? payload.rows
        : Array.isArray(payload.ledger)
        ? payload.ledger
        : []
    ) as Array<Record<string, unknown>>;

    // Parse recent transactions array (`recent_transactions`, `transactions`, `events`)
    const rawTransactions = (
      Array.isArray(payload.recent_transactions)
        ? payload.recent_transactions
        : Array.isArray(data.recent_transactions)
        ? data.recent_transactions
        : Array.isArray(payload.transactions)
        ? payload.transactions
        : Array.isArray(data.transactions)
        ? data.transactions
        : []
    ) as Array<Record<string, unknown>>;

    const allSubscribers = rawSubscribers.map((item, idx) =>
      normalizeRawBillingLedgerRow(item, idx, 'sub')
    );
    const allTransactions = rawTransactions.map((item, idx) =>
      normalizeRawBillingLedgerRow(item, idx, 'txn')
    );

    // Primary display rows: prefer subscribers, falling back to recent_transactions if subscribers is empty
    const primaryUnfiltered =
      allSubscribers.length > 0 ? allSubscribers : allTransactions;

    const filteredSubscribers = applyLedgerRowFilters(allSubscribers, params);
    const filteredTransactions = applyLedgerRowFilters(allTransactions, params);
    const rows =
      filteredSubscribers.length > 0 || allSubscribers.length > 0
        ? filteredSubscribers
        : filteredTransactions;

    const rawStats =
      (payload.kpis as Record<string, unknown> | undefined) ||
      (payload.summary as Record<string, unknown> | undefined) ||
      (payload.stats as Record<string, unknown> | undefined) ||
      (data.kpis as Record<string, unknown> | undefined) ||
      (data.summary as Record<string, unknown> | undefined) ||
      payload;

    const rawBreakdown =
      (rawStats.breakdown as Record<string, unknown> | undefined) ||
      (rawStats.plan_breakdown as Record<string, unknown> | undefined) ||
      (payload.breakdown as Record<string, unknown> | undefined) ||
      (data.breakdown as Record<string, unknown> | undefined) ||
      rawStats;

    const computedBreakdown = {
      basic_monthly: primaryUnfiltered.filter(
        (r) => r.planTier === 'basic' && r.billingCycle === 'monthly'
      ).length,
      basic_yearly: primaryUnfiltered.filter(
        (r) => r.planTier === 'basic' && r.billingCycle === 'yearly'
      ).length,
      premium_monthly: primaryUnfiltered.filter(
        (r) => r.planTier === 'premium' && r.billingCycle === 'monthly'
      ).length,
      premium_yearly: primaryUnfiltered.filter(
        (r) => r.planTier === 'premium' && r.billingCycle === 'yearly'
      ).length,
    };

    const pickCount = (
      obj: Record<string, unknown>,
      keys: string[],
      fallbackVal: number
    ): number => {
      for (const k of keys) {
        if (obj[k] === undefined || obj[k] === null || obj[k] === '') continue;
        const val = Number(obj[k]);
        if (Number.isFinite(val) && val >= 0) return val;
      }
      return fallbackVal;
    };

    const computedStripe = primaryUnfiltered.filter(
      (r) => r.activationChannel === 'STRIPE'
    );
    const computedInvite = primaryUnfiltered.filter(
      (r) => r.activationChannel === 'INVITE_CODE'
    );
    const computedRevenue = Number(
      computedStripe.reduce((acc, r) => acc + (r.amountUsd || 0), 0).toFixed(2)
    );

    const summary: AdminBillingLedgerSummary = {
      totalActiveSubscribers: pickCount(
        rawStats,
        [
          'total_active_subscribers',
          'active_subscribers',
          'total_subscribers',
          'totalActiveSubscribers',
        ],
        primaryUnfiltered.length
      ),
      stripePaidSubscribers: pickCount(
        rawStats,
        [
          'stripe_paid_subscribers',
          'stripe_subscribers',
          'stripePaidSubscribers',
          'paid_stripe_count',
        ],
        computedStripe.length
      ),
      inviteCodeSubscribers: pickCount(
        rawStats,
        [
          'invite_code_subscribers',
          'invite_subscribers',
          'inviteCodeSubscribers',
          'free_invite_count',
        ],
        computedInvite.length
      ),
      totalStripeRevenueUsd: pickCount(
        rawStats,
        [
          'total_stripe_revenue_usd',
          'stripe_revenue_usd',
          'total_revenue_usd',
          'totalStripeRevenueUsd',
        ],
        computedRevenue
      ),
      breakdown: {
        basic_monthly: pickCount(
          rawBreakdown,
          ['basic_monthly', 'basicMonthly', 'basic__monthly'],
          computedBreakdown.basic_monthly
        ),
        basic_yearly: pickCount(
          rawBreakdown,
          ['basic_yearly', 'basic_annual', 'basicYearly', 'basic__yearly'],
          computedBreakdown.basic_yearly
        ),
        premium_monthly: pickCount(
          rawBreakdown,
          ['premium_monthly', 'premiumMonthly', 'premium__monthly'],
          computedBreakdown.premium_monthly
        ),
        premium_yearly: pickCount(
          rawBreakdown,
          ['premium_yearly', 'premium_annual', 'premiumYearly', 'premium__yearly'],
          computedBreakdown.premium_yearly
        ),
      },
    };

    return {
      ok: true,
      summary,
      rows,
      subscribers: filteredSubscribers,
      recentTransactions: filteredTransactions,
    };
  } catch {
    return {
      ok: false,
      summary: emptySummary,
      rows: [],
      subscribers: [],
      recentTransactions: [],
      error: 'تعذّر الاتصال بسجل الاشتراكات الحي على الخادم.',
    };
  }
}
