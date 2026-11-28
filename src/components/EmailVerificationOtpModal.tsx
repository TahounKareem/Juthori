import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Mail,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { updateUserProfile } from '../services/firestoreService';

interface EmailVerificationOtpModalProps {
  isOpen: boolean;
  userId: string;
  email: string;
  clientName?: string;
  familyName?: string;
  onVerified?: (verifiedAt: string) => void;
  onClose: () => void;
}

export const EmailVerificationOtpModal: React.FC<
  EmailVerificationOtpModalProps
> = ({
  isOpen,
  userId,
  email,
  clientName,
  familyName,
  onVerified,
  onClose,
}) => {
  const [otpCode, setOtpCode] = useState('');
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [verifiedSuccess, setVerifiedSuccess] = useState(false);
  const hasAutoSentKeyRef = useRef<string>('');

  const sendCode = useCallback(async () => {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail) return;

    setSending(true);
    setErrorMessage(null);
    setInfoMessage(null);
    try {
      const res = await fetch('/api/email/send-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          clientName: clientName || 'عضو جذوري',
          familyName: familyName || '',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 429 && typeof data.cooldownSeconds === 'number') {
        setCooldown(data.cooldownSeconds);
        setInfoMessage(
          data.message ||
            'تم إرسال رمز التحقق مؤخراً إلى بريدك الإلكتروني. يرجى مراجعة البريد الوارد أو الانتظار قبل إعادة الإرسال.'
        );
        return;
      }
      if (!res.ok || data.sent === false) {
        setErrorMessage(
          data.diagnosticAr ||
            data.message ||
            data.error ||
            'تعذّر إرسال رمز التوثيق حالياً. يمكنك إعادة المحاولة الآن أو التوثيق لاحقاً من إعدادات الحساب.'
        );
        return;
      }
      setCooldown(
        typeof data.cooldownSeconds === 'number' ? data.cooldownSeconds : 60
      );
      setInfoMessage(
        data.message ||
          'تم إرسال رمز توثيق مكوّن من 6 أرقام إلى بريدك الإلكتروني (صالح لمدة 15 دقيقة).'
      );
    } catch {
      setErrorMessage(
        'تعذّر الاتصال بخادم البريد حالياً. يمكنك إعادة المحاولة أو التوثيق لاحقاً من الإعدادات.'
      );
    } finally {
      setSending(false);
    }
  }, [email, clientName, familyName]);

  useEffect(() => {
    if (!isOpen) {
      hasAutoSentKeyRef.current = '';
      setOtpCode('');
      setErrorMessage(null);
      setInfoMessage(null);
      setVerifiedSuccess(false);
      return;
    }
    const cleanEmail = (email || '').trim().toLowerCase();
    const autoKey = `${userId}:${cleanEmail}`;
    if (cleanEmail && hasAutoSentKeyRef.current !== autoKey) {
      hasAutoSentKeyRef.current = autoKey;
      sendCode();
    }
  }, [isOpen, userId, email, sendCode]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  if (!isOpen) return null;

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = otpCode.replace(/\D/g, '').slice(0, 6);
    if (cleanCode.length !== 6) {
      setErrorMessage('يرجى إدخال رمز التوثيق المكوّن من 6 أرقام.');
      return;
    }

    const cleanEmail = (email || '').trim().toLowerCase();
    setVerifying(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/email/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          code: cleanCode,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || (!data.valid && !data.verified)) {
        setErrorMessage(
          data.message ||
            data.error ||
            'رمز التوثيق غير صحيح أو منتهي الصلاحية. يرجى التأكد والمحاولة مجدداً.'
        );
        return;
      }

      const verifiedAt =
        typeof data.verifiedAt === 'string' && data.verifiedAt
          ? data.verifiedAt
          : new Date().toISOString();

      if (userId) {
        await updateUserProfile(userId, {
          emailVerified: true,
          emailVerifiedAt: verifiedAt,
        }).catch(() => {});
      }

      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(
            `juthori_email_verified_v1_${cleanEmail}`,
            'true'
          );
        } catch {
          // Ignore storage quota
        }
        window.dispatchEvent(
          new CustomEvent('juthori:email-verified-sync', {
            detail: { email: cleanEmail, verifiedAt },
          })
        );
      }

      setVerifiedSuccess(true);
      onVerified?.(verifiedAt);
    } catch {
      setErrorMessage(
        'تعذّر التحقق من الرمز حالياً. يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="email-otp-modal-title"
      className="fixed inset-0 z-[105] bg-[#1F1F1C]/45 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-[460px] rounded-3xl bg-[#FDFBF7] border border-[#D8C7B2] p-5 sm:p-6 shadow-[0_24px_60px_-24px_rgba(31,31,28,0.28)] text-[#1F1F1C] space-y-4 my-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] text-[#D97757] flex items-center justify-center shrink-0">
              {verifiedSuccess ? (
                <CheckCircle2 className="w-5 h-5 text-[#2E5239]" />
              ) : (
                <Mail className="w-5 h-5" />
              )}
            </div>
            <div className="space-y-1">
              <h2
                id="email-otp-modal-title"
                className="text-lg font-display font-extrabold text-[#1F1F1C] leading-snug"
              >
                {verifiedSuccess
                  ? 'تم توثيق بريدك الإلكتروني بنجاح'
                  : 'تأكيد وتوثيق البريد الإلكتروني'}
              </h2>
              <p className="text-xs text-[#1F1F1C]/75 leading-relaxed">
                {verifiedSuccess
                  ? 'حسابك موثّق الآن وجاهز لحفظ شجرة عائلتك ومقتنيات خزانتك بأمان.'
                  : 'أرسلنا رمز تحقق مكوّن من 6 أرقام من بريد جذوري الرسمي لتفعيل وتوثيق حسابك.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C]/70 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Email display strip */}
        <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] px-3.5 py-2.5 flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-[#1F1F1C]/70">
            البريد الإلكتروني المسجّل
          </span>
          <span
            dir="ltr"
            className="text-xs font-mono font-bold text-[#1F1F1C] truncate"
          >
            {email}
          </span>
        </div>

        {verifiedSuccess ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#E8DED2]/65 border border-[#2E5239]/35 px-4 py-3 flex items-center gap-2.5 text-xs font-bold text-[#2E5239]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                تم تسجيل حالة التوثيق في ملفك السحابي بنجاح. يمكنك متابعة بناء شجرة عائلتك الآن.
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-2xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] font-display font-extrabold text-sm transition-colors cursor-pointer"
            >
              المتابعة إلى لوحة التحكم
            </button>
          </div>
        ) : (
          <form onSubmit={handleVerifySubmit} className="space-y-3.5" noValidate>
            {infoMessage && (
              <div className="rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3.5 py-2.5 text-xs text-[#1F1F1C]/85 leading-relaxed">
                {infoMessage}
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="rounded-xl bg-[#E8DED2] border border-[#D97757] px-3.5 py-2.5 text-xs font-bold text-[#1F1F1C] leading-relaxed"
              >
                {errorMessage}
              </div>
            )}

            <div>
              <label
                htmlFor="email-otp-code-input"
                className="block text-xs font-bold text-[#1F1F1C] mb-1.5"
              >
                رمز التوثيق (6 أرقام)
              </label>
              <input
                id="email-otp-code-input"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                dir="ltr"
                autoFocus
                value={otpCode}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/\D/g, '').slice(0, 6);
                  setOtpCode(cleaned);
                  setErrorMessage(null);
                }}
                placeholder="• • • • • •"
                className="w-full h-12 rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] px-4 text-center font-mono text-xl font-extrabold tracking-[0.45em] text-[#1F1F1C] placeholder:text-[#1F1F1C]/30 focus:outline-none focus:bg-[#FDFBF7] focus:border-[#D97757]"
              />
            </div>

            <button
              type="submit"
              disabled={verifying || otpCode.length !== 6}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-2xl bg-[#D97757] hover:bg-[#C46546] disabled:opacity-60 text-[#F5F1E8] font-display font-extrabold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {verifying ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري التحقق من الرمز...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تأكيد وتوثيق البريد الإلكتروني</span>
                </>
              )}
            </button>

            <div className="flex items-center justify-between gap-2 pt-1 text-xs">
              <button
                type="button"
                disabled={sending || cooldown > 0}
                onClick={sendCode}
                className="inline-flex items-center gap-1.5 font-display font-bold text-[#D97757] hover:underline disabled:opacity-55 disabled:no-underline cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${sending ? 'animate-spin' : ''}`}
                />
                <span>
                  {sending
                    ? 'جاري الإرسال...'
                    : cooldown > 0
                    ? `إعادة الإرسال بعد ${cooldown} ثانية`
                    : 'إعادة إرسال الرمز'}
                </span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="font-display font-semibold text-[#1F1F1C]/70 hover:text-[#1F1F1C] cursor-pointer"
              >
                التوثيق لاحقاً من الإعدادات
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
