import React, { useState, useEffect } from 'react';
import { blurActiveInputElement } from '../utils/scrollToTop';
import {
  X,
  KeyRound,
  Mail,
  Loader2,
  CheckCircle2,
  Sparkles,
  Eye,
  EyeOff,
  User,
} from 'lucide-react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
} from 'firebase/auth';
import { auth } from '../services/firebase';
import {
  buildVerifiedLineageSnapshot,
  createUserProfileIfMissing,
  fetchUserProfile,
  fetchUserProfileByEmail,
  findTeamMemberByEmail,
  isCorporateStaffEmail,
  updateUserProfile,
  UserProfileData,
} from '../services/firestoreService';
import { AccountLegalType } from '../types/juthori';
import {
  PendingLineageHandoffPayload,
  PendingResearchTicketDraft,
  readPendingLineageHandoff,
  readPendingTicketDraft,
} from '../utils/handoffStorage';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartNewJourney?: () => void;
  contextBanner?: string;
  defaultRegisterMode?: boolean;
  onLoginSuccess: (payload: {
    uid?: string;
    email: string;
    firstName: string;
    fatherName: string;
    grandfatherName: string;
    familyName: string;
    originCountry: string;
    originRegion?: string;
    tribeName: string;
    branchName: string;
    accountType: AccountLegalType;
    subscriptionTier?: 'free' | 'basic_verified' | 'premium_annual';
    isRootUnlocked?: boolean;
    isNewRegistration?: boolean;
    profile?: UserProfileData | null;
  }) => void;
}

function inferArabicNameFromEmailOrDisplay(
  email: string,
  displayName?: string | null
): {
  fullName: string;
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  familyName: string;
} {
  const cleanDisplay = (displayName || '').trim();
  if (cleanDisplay && cleanDisplay.includes(' ')) {
    const parts = cleanDisplay.split(/\s+/).filter(Boolean);
    return {
      fullName: cleanDisplay,
      firstName: parts[0] || 'مستخدم',
      fatherName: parts.length > 2 ? parts[1] : '',
      grandfatherName: parts.length > 3 ? parts[2] : '',
      familyName:
        parts.length > 3
          ? parts.slice(3).join(' ')
          : parts.length > 1
          ? parts.slice(1).join(' ')
          : parts[0] || '',
    };
  }

  const localPart = (email.split('@')[0] || '').toLowerCase();
  if (localPart === 'snosi') {
    return {
      fullName: 'كريم شريف خيري السنوسي',
      firstName: 'كريم',
      fatherName: 'شريف',
      grandfatherName: 'خيري',
      familyName: 'السنوسي',
    };
  }
  if (localPart.includes('tahoun') && localPart.includes('kareem')) {
    return {
      fullName: 'كريم شريف طاحون',
      firstName: 'كريم',
      fatherName: 'شريف',
      grandfatherName: '',
      familyName: 'طاحون',
    };
  }

  const hasArabicDisplay = /[\u0600-\u06FF]/.test(cleanDisplay);
  const fallbackName = hasArabicDisplay ? cleanDisplay : 'مستخدم';
  return {
    fullName: fallbackName,
    firstName: fallbackName,
    fatherName: '',
    grandfatherName: '',
    familyName: hasArabicDisplay ? cleanDisplay : '',
  };
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  onStartNewJourney,
  contextBanner,
  defaultRegisterMode,
  onLoginSuccess,
}) => {
  const [isRegisterMode, setIsRegisterMode] = useState(Boolean(defaultRegisterMode));
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [error, setError] = useState('');
  const [resetNotice, setResetNotice] = useState('');
  const [pendingHandoff, setPendingHandoff] =
    useState<PendingLineageHandoffPayload | null>(null);
  const [pendingTicket, setPendingTicket] =
    useState<PendingResearchTicketDraft | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setShowPassword(false);
    if (typeof defaultRegisterMode === 'boolean') {
      setIsRegisterMode(defaultRegisterMode);
    }
    const handoff = readPendingLineageHandoff();
    const ticket = readPendingTicketDraft();
    setPendingHandoff(handoff);
    setPendingTicket(ticket);
    if (!fullName.trim()) {
      const candidateFull =
        ticket?.fullName ||
        (handoff
          ? [
              handoff.firstName,
              handoff.fatherName,
              handoff.grandfatherName,
              handoff.familyName,
            ]
              .filter(Boolean)
              .join(' ')
          : '');
      if (candidateFull) {
        setFullName(candidateFull);
      }
    }
  }, [isOpen, defaultRegisterMode]);

  if (!isOpen) return null;

  const checkStaffIsolationBlock = async (
    candidateEmail: string
  ): Promise<string | null> => {
    const normalized = (candidateEmail || '').trim().toLowerCase();
    if (!normalized) return null;
    if (isCorporateStaffEmail(normalized)) {
      return 'عذراً، هذا البريد الإلكتروني مسجل ضمن حسابات الإدارة وفريق العمل. يوجد فصل تام بين حسابات الإدارة وحسابات العملاء — يرجى الدخول عبر بوابة فريق العمل المخصصة (/team).';
    }
    const teamMember = await findTeamMemberByEmail(normalized);
    if (teamMember) {
      const roleNote = teamMember.role ? ` بصلاحية «${teamMember.role}»` : '';
      return `عذراً، هذا البريد الإلكتروني مسجل ضمن حسابات الإدارة وفريق العمل${roleNote}. يوجد فصل تام بين حسابات الإدارة وحسابات العملاء — يرجى الدخول عبر بوابة فريق العمل المخصصة (/team).`;
    }
    return null;
  };

  const handleForgotPassword = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('يرجى كتابة بريدك الإلكتروني في الحقل أعلاه أولاً لإرسال رابط استعادة كلمة المرور.');
      return;
    }
    setIsSendingReset(true);
    setError('');
    setResetNotice('');
    try {
      const staffBlockMsg = await checkStaffIsolationBlock(cleanEmail);
      if (staffBlockMsg) {
        setError(staffBlockMsg);
        return;
      }
      await sendPasswordResetEmail(auth, cleanEmail);
      setResetNotice(
        `تم إرسال رابط إعادة تعيين كلمة المرور بنجاح إلى (${cleanEmail}). يرجى فتح بريدك الإلكتروني وتعيين كلمة المرور الجديدة ثم تسجيل الدخول هنا مباشرًة.`
      );
    } catch {
      setError('تعذر إرسال بريد استعادة كلمة المرور. يرجى التأكد من صحة البريد الإلكتروني المدخل.');
    } finally {
      setIsSendingReset(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    blurActiveInputElement();
    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('يرجى إدخال بريد إلكتروني صحيح');
      return;
    }
    if (!password || password.length < 6) {
      setError('يرجى إدخال كلمة المرور (6 خانات على الأقل)');
      return;
    }

    setIsLoading(true);
    setError('');
    setResetNotice('');

    // Fast synchronous corporate staff check first (0ms)
    if (isCorporateStaffEmail(cleanEmail)) {
      await signOut(auth).catch(() => {});
      setError(
        'عذراً، هذا البريد الإلكتروني مسجل ضمن حسابات الإدارة وفريق العمل. يوجد فصل تام بين حسابات الإدارة وحسابات العملاء — يرجى الدخول عبر بوابة فريق العمل المخصصة (/team).'
      );
      setIsLoading(false);
      return;
    }

    let uid = '';
    let authDisplayName = '';
    let authenticatedViaFirebaseAuth = false;
    let profileByEmail: UserProfileData | null = null;
    const typedFullName = fullName.trim();

    if (isRegisterMode) {
      const staffBlockMsg = await checkStaffIsolationBlock(cleanEmail);
      if (staffBlockMsg) {
        await signOut(auth).catch(() => {});
        setError(staffBlockMsg);
        setIsLoading(false);
        return;
      }

      try {
        const userCred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        uid = userCred.user.uid;
        authDisplayName = userCred.user.displayName || '';
        authenticatedViaFirebaseAuth = true;
      } catch (regErr: unknown) {
        const regMsg = regErr instanceof Error ? regErr.message : String(regErr);
        if (regMsg.includes('email-already-in-use')) {
          try {
            const signCred = await signInWithEmailAndPassword(auth, cleanEmail, password);
            uid = signCred.user.uid;
            authDisplayName = signCred.user.displayName || '';
            authenticatedViaFirebaseAuth = true;
          } catch {
            setError(
              'هذا البريد الإلكتروني مسجل بالفعل. يرجى التبديل إلى «تسجيل الدخول» أو الضغط على «نسيت كلمة المرور؟» لاستعادتها.'
            );
            setIsLoading(false);
            return;
          }
        } else {
          profileByEmail = await fetchUserProfileByEmail(cleanEmail);
          uid = profileByEmail?.userId || `usr_${Date.now()}`;
        }
      }
    } else {
      // Login Mode: Run Firebase Auth sign-in AND staff isolation check in parallel (no pre-auth full-collection scan!)
      const [staffCheckRes, signInRes] = await Promise.allSettled([
        checkStaffIsolationBlock(cleanEmail),
        signInWithEmailAndPassword(auth, cleanEmail, password),
      ]);

      const staffBlockMsg =
        staffCheckRes.status === 'fulfilled' ? staffCheckRes.value : null;
      if (staffBlockMsg) {
        await signOut(auth).catch(() => {});
        setError(staffBlockMsg);
        setIsLoading(false);
        return;
      }

      if (signInRes.status === 'fulfilled') {
        uid = signInRes.value.user.uid;
        authDisplayName = signInRes.value.user.displayName || '';
        authenticatedViaFirebaseAuth = true;
      } else {
        const signErr = signInRes.reason;
        const signMsg = signErr instanceof Error ? signErr.message : String(signErr);
        // Only query by email if Firebase Auth sign-in failed (e.g. legacy OTP account not yet in Firebase Auth)
        profileByEmail = await fetchUserProfileByEmail(cleanEmail);
        if (profileByEmail) {
          try {
            const created = await createUserWithEmailAndPassword(auth, cleanEmail, password);
            uid = created.user.uid;
            authDisplayName = created.user.displayName || '';
            authenticatedViaFirebaseAuth = true;
          } catch (createErr: unknown) {
            const createMsg = createErr instanceof Error ? createErr.message : String(createErr);
            if (
              createMsg.includes('email-already-in-use') ||
              signMsg.includes('wrong-password') ||
              signMsg.includes('invalid-credential')
            ) {
              setError(
                'كلمة المرور غير صحيحة. إذا قمت بتغييرها مؤخراً أو نسيتها، اضغط على «نسيت كلمة المرور؟» أدناه لإرسال رابط الاستعادة لبريدك.'
              );
              setIsLoading(false);
              return;
            }
            uid = profileByEmail.userId || `usr_${Date.now()}`;
          }
        } else {
          if (signMsg.includes('wrong-password') || signMsg.includes('invalid-credential')) {
            setError(
              'كلمة المرور غير صحيحة أو الحساب غير مسجل بعد. يمكنك الضغط على «نسيت كلمة المرور؟» لاستعادتها عبر البريد، أو إنشاء حساب جديد.'
            );
          } else {
            setError(
              'لا يوجد حساب عميل مسجل بهذا البريد الإلكتروني. يمكنك الضغط على «إنشاء حساب جديد» أدناه للتسجيل فوراً.'
            );
          }
          setIsLoading(false);
          return;
        }
      }
    }

    const safeUid = uid || profileByEmail?.userId || `usr_${Date.now()}`;
    const profileByUid = await fetchUserProfile(safeUid);

    // Only query by email if the direct O(1) UID document didn't already carry the user's familyName
    if (!profileByUid?.familyName && !profileByEmail) {
      profileByEmail = await fetchUserProfileByEmail(cleanEmail);
    }

    // Prefer the profile that actually has the user's registered familyName
    const storedProfile =
      (profileByUid?.familyName ? profileByUid : null) ||
      (profileByEmail?.familyName ? profileByEmail : null) ||
      profileByUid ||
      profileByEmail;

    if (!isRegisterMode && !storedProfile && !authenticatedViaFirebaseAuth) {
      setError('لا يوجد حساب عميل مسجل بهذا البريد الإلكتروني في قاعدة البيانات.');
      setIsLoading(false);
      return;
    }

    const activeHandoff = readPendingLineageHandoff();
    const storedHasArabicFamily =
      Boolean(storedProfile?.familyName) &&
      /[\u0600-\u06FF]/.test(storedProfile?.familyName || '') &&
      storedProfile?.familyName !== 'مستخدم';
    const shouldMigrateGuestHandoff =
      Boolean(activeHandoff) && (isRegisterMode || !storedHasArabicFamily);

    const inferredFromIdentity = inferArabicNameFromEmailOrDisplay(
      cleanEmail,
      typedFullName || storedProfile?.fullName || authDisplayName
    );

    const handoffFullName = activeHandoff
      ? [
          activeHandoff.firstName,
          activeHandoff.fatherName,
          activeHandoff.grandfatherName,
          activeHandoff.familyName,
        ]
          .filter(Boolean)
          .join(' ')
      : '';

    const effectiveFullName =
      (shouldMigrateGuestHandoff && handoffFullName ? handoffFullName : '') ||
      typedFullName ||
      storedProfile?.fullName ||
      authDisplayName ||
      inferredFromIdentity.fullName;

    const nameParts = effectiveFullName.split(' ').filter(Boolean);

    const resolvedFirstName =
      (shouldMigrateGuestHandoff ? activeHandoff?.firstName : '') ||
      (isRegisterMode && typedFullName ? nameParts[0] : storedProfile?.firstName) ||
      nameParts[0] ||
      inferredFromIdentity.firstName;

    const resolvedFatherName =
      (shouldMigrateGuestHandoff ? activeHandoff?.fatherName : '') ||
      (isRegisterMode && typedFullName && nameParts.length > 2
        ? nameParts[1]
        : storedProfile?.fatherName) ||
      (nameParts.length > 2 ? nameParts[1] : '') ||
      inferredFromIdentity.fatherName ||
      '';

    const resolvedGrandfatherName =
      (shouldMigrateGuestHandoff ? activeHandoff?.grandfatherName : '') ||
      (isRegisterMode && typedFullName && nameParts.length > 3
        ? nameParts[2]
        : storedProfile?.grandfatherName) ||
      (nameParts.length > 3 ? nameParts[2] : '') ||
      inferredFromIdentity.grandfatherName ||
      '';

    const resolvedFamilyName =
      (shouldMigrateGuestHandoff ? activeHandoff?.familyName : '') ||
      (isRegisterMode && typedFullName && nameParts.length > 1
        ? nameParts.length > 3
          ? nameParts.slice(3).join(' ')
          : nameParts.slice(1).join(' ')
        : storedProfile?.familyName) ||
      (nameParts.length > 3
        ? nameParts.slice(3).join(' ')
        : nameParts.length > 1
        ? nameParts.slice(1).join(' ')
        : inferredFromIdentity.familyName || resolvedFirstName);

    const resolvedCountry =
      (shouldMigrateGuestHandoff ? activeHandoff?.originCountry : '') ||
      storedProfile?.originCountry ||
      'السعودية';
    const resolvedRegion =
      (shouldMigrateGuestHandoff ? activeHandoff?.originRegion : '') ||
      storedProfile?.originRegion ||
      '';
    const resolvedTribe =
      (shouldMigrateGuestHandoff ? activeHandoff?.tribeName : '') ||
      storedProfile?.tribeName ||
      '';
    const resolvedBranch =
      (shouldMigrateGuestHandoff ? activeHandoff?.branchName : '') ||
      storedProfile?.familyBranch ||
      '';
    const resolvedAccountType =
      storedProfile?.accountType === 'record_keeper' ||
      storedProfile?.recordKeeperCharterSigned === true ||
      (shouldMigrateGuestHandoff &&
        activeHandoff?.accountType === AccountLegalType.RecordKeeper)
        ? AccountLegalType.RecordKeeper
        : AccountLegalType.Individual;

    const handoffSnapshot =
      shouldMigrateGuestHandoff && activeHandoff
        ? buildVerifiedLineageSnapshot(
            activeHandoff.result,
            activeHandoff.disambiguation_choice_id
          )
        : undefined;

    const profileSaveTask = createUserProfileIfMissing(
      {
        uid: safeUid,
        email: cleanEmail,
        displayName:
          (shouldMigrateGuestHandoff && handoffFullName ? handoffFullName : '') ||
          storedProfile?.fullName ||
          [resolvedFirstName, resolvedFatherName, resolvedGrandfatherName, resolvedFamilyName]
            .filter(Boolean)
            .join(' '),
      },
      {
        fullName:
          (shouldMigrateGuestHandoff && handoffFullName ? handoffFullName : '') ||
          storedProfile?.fullName ||
          [resolvedFirstName, resolvedFatherName, resolvedGrandfatherName, resolvedFamilyName]
            .filter(Boolean)
            .join(' '),
        firstName: resolvedFirstName,
        fatherName: resolvedFatherName,
        grandfatherName: resolvedGrandfatherName,
        familyName: resolvedFamilyName,
        email: cleanEmail,
        phone: storedProfile?.phone || '',
        avatarUrl: storedProfile?.avatarUrl || '',
        defaultCountry: storedProfile?.defaultCountry || resolvedCountry,
        originCountry: resolvedCountry,
        originRegion: resolvedRegion,
        tribeName: resolvedTribe,
        familyBranch: resolvedBranch,
        accountType:
          resolvedAccountType === AccountLegalType.RecordKeeper
            ? 'record_keeper'
            : 'individual',
        subscriptionTier: storedProfile?.subscriptionTier || 'free',
        walletBalance: storedProfile?.walletBalance ?? 0,
        isRootUnlocked: storedProfile?.isRootUnlocked ?? false,
        disambiguationChoiceId:
          (shouldMigrateGuestHandoff
            ? activeHandoff?.disambiguation_choice_id
            : undefined) || storedProfile?.disambiguationChoiceId,
        verifiedLineageSnapshot:
          storedProfile?.verifiedLineageSnapshot || handoffSnapshot,
        lineageSnapshot:
          storedProfile?.lineageSnapshot || handoffSnapshot,
        emailVerified: storedProfile?.emailVerified ?? false,
        emailVerifiedAt: storedProfile?.emailVerifiedAt,
      },
      {
        knownExistingProfile: profileByUid,
        skipTeamCheck: true,
      }
    );

    let finalProfile: UserProfileData;
    if (storedHasArabicFamily && !shouldMigrateGuestHandoff && profileByUid) {
      profileSaveTask.catch(() => {});
      finalProfile = storedProfile!;
    } else {
      finalProfile = await profileSaveTask;
    }

    onLoginSuccess({
      uid: safeUid,
      email: cleanEmail,
      firstName: resolvedFirstName,
      fatherName: resolvedFatherName,
      grandfatherName: resolvedGrandfatherName,
      familyName: resolvedFamilyName,
      originCountry: resolvedCountry,
      originRegion: resolvedRegion,
      tribeName: resolvedTribe,
      branchName: resolvedBranch,
      accountType: resolvedAccountType,
      subscriptionTier: finalProfile.subscriptionTier ?? storedProfile?.subscriptionTier,
      isRootUnlocked: finalProfile.isRootUnlocked ?? storedProfile?.isRootUnlocked,
      isNewRegistration: isRegisterMode || !storedHasArabicFamily,
      profile: {
        ...finalProfile,
        phone: finalProfile.phone || storedProfile?.phone || '',
        defaultCountry:
          finalProfile.defaultCountry ||
          storedProfile?.defaultCountry ||
          resolvedCountry,
        avatarUrl: finalProfile.avatarUrl || storedProfile?.avatarUrl || '',
      },
    });
    setIsLoading(false);
    onClose();
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1F1C]/45 backdrop-blur-xs p-4 overflow-y-auto selection:bg-[#D97757]/20 selection:text-[#1F1F1C]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
    >
      <div className="relative overflow-hidden w-full max-w-md rounded-3xl bg-[#FDFBF7] border border-[#D8C7B2] p-6 sm:p-9 shadow-[0_28px_70px_-30px_rgba(31,31,28,0.26)] my-auto">
        {/* Manuscript Framing: Delicate Heritage Geometric Corner Ornaments */}
        <svg
          aria-hidden="true"
          className="pointer-events-none select-none absolute top-3.5 right-3.5 w-7 h-7 text-[#D97757]/35"
          viewBox="0 0 28 28"
          fill="none"
        >
          <path
            d="M27 1H8C4.134 1 1 4.134 1 8V27"
            stroke="currentColor"
            strokeWidth="1"
            transform="scale(-1,1) translate(-28,0)"
          />
          <path
            d="M23 5H10C7.239 5 5 7.239 5 10V23"
            stroke="currentColor"
            strokeWidth="0.75"
            strokeOpacity="0.55"
            transform="scale(-1,1) translate(-28,0)"
          />
        </svg>
        <svg
          aria-hidden="true"
          className="pointer-events-none select-none absolute top-3.5 left-3.5 w-7 h-7 text-[#D97757]/35"
          viewBox="0 0 28 28"
          fill="none"
        >
          <path
            d="M27 1H8C4.134 1 1 4.134 1 8V27"
            stroke="currentColor"
            strokeWidth="1"
          />
          <path
            d="M23 5H10C7.239 5 5 7.239 5 10V23"
            stroke="currentColor"
            strokeWidth="0.75"
            strokeOpacity="0.55"
          />
        </svg>
        <svg
          aria-hidden="true"
          className="pointer-events-none select-none absolute bottom-3.5 right-3.5 w-7 h-7 text-[#D97757]/25"
          viewBox="0 0 28 28"
          fill="none"
        >
          <path
            d="M27 1H8C4.134 1 1 4.134 1 8V27"
            stroke="currentColor"
            strokeWidth="1"
            transform="scale(-1,-1) translate(-28,-28)"
          />
        </svg>
        <svg
          aria-hidden="true"
          className="pointer-events-none select-none absolute bottom-3.5 left-3.5 w-7 h-7 text-[#D97757]/25"
          viewBox="0 0 28 28"
          fill="none"
        >
          <path
            d="M27 1H8C4.134 1 1 4.134 1 8V27"
            stroke="currentColor"
            strokeWidth="1"
            transform="scale(1,-1) translate(0,-28)"
          />
        </svg>

        {/* Subtle Lineage Tree Watermark (2.5% Opacity) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 240 200"
          fill="none"
          className="pointer-events-none select-none absolute -top-6 left-3 w-48 sm:w-56 h-auto text-[#1F1F1C] opacity-[0.025]"
        >
          <path
            d="M120 185V88M120 128C96 120 74 106 58 84M120 128C144 120 166 106 182 84M120 100C102 88 88 70 80 48M120 100C138 88 152 70 160 48M120 88V30"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M120 185C100 178 82 179 64 190M120 185C140 178 158 179 176 190M120 185C112 192 106 196 100 198M120 185C128 192 134 196 140 198"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="120" cy="24" r="7" stroke="currentColor" strokeWidth="2" />
          <circle cx="80" cy="44" r="5.5" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="160" cy="44" r="5.5" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="56" cy="80" r="5" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="184" cy="80" r="5" stroke="currentColor" strokeWidth="1.8" />
        </svg>

        {/* Editorial Header */}
        <div className="relative flex items-start justify-between gap-4 mb-6">
          <div className="space-y-1.5 text-right">
            <h2
              id="login-modal-title"
              className="text-xl sm:text-2xl font-display font-extrabold text-[#1F1F1C] leading-snug"
            >
              {isRegisterMode ? 'إنشاء حساب جديد في جذوري' : 'تسجيل الدخول إلى جذوري'}
            </h2>
            <p className="text-xs sm:text-sm text-[#1F1F1C]/72 leading-relaxed">
              {isRegisterMode
                ? 'أنشئ حسابك لحفظ شجرة عائلتك ومتابعة رحلتك في مساحتي.'
                : 'ادخل إلى مساحتك الخاصة وعمود نسبك وسجل عائلتك الموثّق.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة تسجيل الدخول"
            className="w-9 h-9 rounded-xl bg-[#FAF7F2] border border-[#D8C7B2]/85 flex items-center justify-center text-[#1F1F1C]/65 hover:bg-[#E8DED2]/70 hover:text-[#1F1F1C] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={1.8} />
          </button>
        </div>

        {contextBanner && (
          <div className="relative mb-5 rounded-2xl bg-[#F5F1E8]/90 text-[#1F1F1C] border border-[#D97757]/40 p-3.5 text-right flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-[#D97757] shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed font-medium text-[#1F1F1C]">
              {contextBanner}
            </p>
          </div>
        )}

        {(pendingTicket || pendingHandoff) && (
          <div className="relative mb-5 rounded-2xl bg-[#F5F1E8]/90 text-[#1F1F1C] border border-[#D8C7B2] p-3.5 text-right flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-[#D97757] shrink-0 mt-0.5" />
            <div className="space-y-0.5 text-xs leading-relaxed">
              {pendingTicket ? (
                <>
                  <div className="font-display font-bold text-[#D97757]">
                    تذكرتك البحثية لعائلة ({pendingTicket.familyName}) جاهزة للفتح باسمك
                  </div>
                  <p className="text-[#1F1F1C]/78">
                    بمجرد تسجيل الدخول أو إنشاء الحساب، ستُفتح لك نافذة التذكرة في «مرصد البحوث» معبأةً تلقائياً بكافة بياناتك.
                  </p>
                </>
              ) : pendingHandoff ? (
                <>
                  <div className="font-display font-bold text-[#D97757]">
                    سيتم ترحيل نتيجة فحص عائلة ({pendingHandoff.familyName}) تلقائياً لحسابك
                  </div>
                  <p className="text-[#1F1F1C]/78">
                    ادخل أو أنشئ حسابك لتنتقل مباشرةً إلى تبويب «عمود نسبي» دون الحاجة لإعادة البحث.
                  </p>
                </>
              ) : null}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="relative space-y-4" noValidate>
          {isRegisterMode && (
            <div className="space-y-1.5">
              <label
                htmlFor="reg-name"
                className="block text-xs sm:text-sm font-display font-bold text-[#1F1F1C]"
              >
                الاسم الكامل
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none w-4 h-4 text-[#1F1F1C]/42 absolute right-3.5 top-1/2 -translate-y-1/2"
                  strokeWidth={1.65}
                  aria-hidden="true"
                />
                <input
                  id="reg-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] focus:bg-[#FDFBF7] focus:border-[#D97757] focus:ring-2 focus:ring-[#D97757]/15 focus:outline-none pr-10 pl-4 py-3 text-sm text-[#1F1F1C] transition-all duration-150"
                />
              </div>
            </div>
          )}

          {/* البريد الإلكتروني */}
          <div className="space-y-1.5">
            <label
              htmlFor="login-email"
              className="block text-xs sm:text-sm font-display font-bold text-[#1F1F1C]"
            >
              البريد الإلكتروني
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none w-4 h-4 text-[#1F1F1C]/42 absolute right-3.5 top-1/2 -translate-y-1/2"
                strokeWidth={1.65}
                aria-hidden="true"
              />
              <input
                id="login-email"
                type="email"
                dir="ltr"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] focus:bg-[#FDFBF7] focus:border-[#D97757] focus:ring-2 focus:ring-[#D97757]/15 focus:outline-none pr-10 pl-4 py-3 text-sm text-[#1F1F1C] placeholder:text-[#1F1F1C]/38 transition-all duration-150 text-left"
                placeholder="name@example.com"
              />
            </div>
          </div>

          {/* كلمة المرور */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="login-password"
                className="block text-xs sm:text-sm font-display font-bold text-[#1F1F1C]"
              >
                كلمة المرور
              </label>
              {!isRegisterMode && (
                <button
                  type="button"
                  disabled={isSendingReset}
                  onClick={handleForgotPassword}
                  className="text-xs font-display font-bold text-[#D97757] hover:underline cursor-pointer disabled:opacity-50"
                >
                  {isSendingReset ? 'جاري إرسال الرابط...' : 'نسيت كلمة المرور؟'}
                </button>
              )}
            </div>
            <div className="relative">
              <KeyRound
                className="pointer-events-none w-4 h-4 text-[#1F1F1C]/42 absolute right-3.5 top-1/2 -translate-y-1/2"
                strokeWidth={1.65}
                aria-hidden="true"
              />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                autoComplete={isRegisterMode ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] focus:bg-[#FDFBF7] focus:border-[#D97757] focus:ring-2 focus:ring-[#D97757]/15 focus:outline-none pl-10 pr-10 py-3 text-sm text-[#1F1F1C] placeholder:text-[#1F1F1C]/38 transition-all duration-150 text-left"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#1F1F1C]/50 hover:text-[#1F1F1C] transition-colors cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" strokeWidth={1.65} />
                ) : (
                  <Eye className="w-4 h-4" strokeWidth={1.65} />
                )}
              </button>
            </div>
          </div>

          {resetNotice && (
            <p
              role="status"
              className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] px-4 py-3 text-xs font-medium text-[#1F1F1C] leading-relaxed flex items-start gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-[#D97757] shrink-0 mt-0.5" />
              <span>{resetNotice}</span>
            </p>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-2xl bg-[#D97757]/10 border border-[#D97757]/45 px-4 py-3 text-xs font-display font-bold text-[#9A3F25] leading-relaxed"
            >
              {error}
            </p>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={isLoading}
              className="w-full min-h-[52px] rounded-2xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-base font-display font-extrabold flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer shadow-[0_12px_26px_-12px_rgba(217,119,87,0.65)] disabled:opacity-55"
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <span>{isRegisterMode ? 'إتمام إنشاء الحساب' : 'الدخول إلى مساحتي'}</span>
              )}
            </button>
          </div>
        </form>

        {/* Subtle Unified Footer Link */}
        <div className="relative mt-6 pt-4 border-t border-[#D8C7B2]/60 text-center">
          <button
            type="button"
            onClick={() => {
              if (!isRegisterMode && onStartNewJourney) {
                onClose();
                onStartNewJourney();
                return;
              }
              setIsRegisterMode(!isRegisterMode);
              setError('');
              setResetNotice('');
            }}
            className="text-xs sm:text-sm text-[#1F1F1C]/62 hover:text-[#1F1F1C] transition-colors cursor-pointer"
          >
            {isRegisterMode ? (
              <>
                لديك حساب بالفعل؟{' '}
                <span className="font-display font-bold text-[#D97757]">
                  تسجيل الدخول
                </span>
              </>
            ) : (
              <>
                ليس لديك حساب بعد؟{' '}
                <span className="font-display font-bold text-[#D97757]">
                  {onStartNewJourney ? 'ابدأ رحلتك الآن' : 'إنشاء حساب جديد'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

