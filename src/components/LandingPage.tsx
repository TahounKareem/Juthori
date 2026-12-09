import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { forceScrollToTop } from '../utils/scrollToTop';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Languages,
  Loader2,
  Lock,
  Mail,
  Menu,
  ShieldCheck,
  Sparkles,
  Sprout,
  X,
} from 'lucide-react';
import { JuthoriLogo } from './JuthoriLogo';
import { ResilientImage } from './ResilientImage';
import {
  HeritageArchitecturalWatermark,
  HeritageRootsRingsWatermark,
  JourneyStepVignette,
  MuseumCornerFlourishes,
} from './LandingEditorialArt';
import { KnowledgeCenterView } from './KnowledgeCenterView';
import { HomepageFeaturedKnowledgeSection } from './HomepageFeaturedKnowledgeSection';
import { SupportAndHelpCenterView } from './SupportAndHelpCenterView';
import {
  LegalDocumentType,
  TermsAndPrivacyModal,
} from './TermsAndPrivacyModal';
import { JUTHORI_MEDIA } from '../assets/media';
import {
  ORIGIN_COUNTRY_OPTIONS,
  PORTAL_COUNTRY_SWITCHER_OPTIONS,
  REST_OF_WORLD_COUNTRY,
  getCountryInfoByName,
  normalizeCountryName,
} from '../data/arabCountries';
import {
  RegistrationFormState,
  SilentGeoMetadata,
} from '../types/juthori';
import {
  PASSWORD_POLICY_ERROR_AR,
  evaluatePasswordPolicy,
} from '../utils/passwordValidation';
import {
  BillingCycle,
  SUBSCRIPTION_PLANS,
  formatPlanPriceUsd,
  getPlanPriceUsd,
} from '../config/subscriptionPlans';
import {
  HOMEPAGE_FEATURED_ARTICLES_SYNC_EVENT,
  KnowledgeArticleRecord,
  resolveHomepageSelectedArticles,
} from '../services/firestoreService';
import {
  FOUNDATIONAL_KNOWLEDGE_ARTICLES,
  loadPublicKnowledgeCenterFeed,
} from '../services/publicCmsFeedService';

export interface SelectedPlanIntent {
  planId: 'basic' | 'premium';
  billingCycle: BillingCycle;
}

interface LandingPageProps {
  form: RegistrationFormState;
  onChangeForm: React.Dispatch<React.SetStateAction<RegistrationFormState>>;
  selectedPortalCountry: string;
  onSelectPortalCountry: (countryName: string) => void;
  onSubmitSearch: () => Promise<void>;
  onDirectFreeSignup?: (params: {
    email: string;
    password: string;
    selectedPlanIntent?: SelectedPlanIntent | null;
  }) => Promise<void>;
  onGoogleFreeSignup?: (
    selectedPlanIntent?: SelectedPlanIntent | null
  ) => Promise<void>;
  isSearching: boolean;
  searchStep: 1 | 2 | 3;
  onOpenLogin: () => void;
  onStartJourney?: () => void;
  isAuthenticated?: boolean;
  onOpenDashboardForPlan?: (intent: SelectedPlanIntent | null) => void;
  silentGeo: SilentGeoMetadata;
}

type PublicPageId =
  | 'home'
  | 'how-juthori-works'
  | 'knowledge-center'
  | 'support-center';

const PUBLIC_NAV_ITEMS: Array<{ id: PublicPageId; label: string }> = [
  { id: 'home', label: 'الرئيسية' },
  { id: 'how-juthori-works', label: 'كيف تعمل جذوري' },
  { id: 'knowledge-center', label: 'المركز المعرفي' },
  { id: 'support-center', label: 'التواصل والدعم' },
];

const SITE_LANGUAGE_OPTIONS: Array<{
  code: string;
  label: string;
  enabled: boolean;
}> = [
  { code: 'ar', label: 'العربية', enabled: true },
  { code: 'en', label: 'الانجليزية', enabled: false },
  { code: 'fr', label: 'الفرنسية', enabled: false },
  { code: 'es', label: 'الأسبانية', enabled: false },
  { code: 'ur', label: 'الأردو', enabled: false },
  { code: 'tr', label: 'التركية', enabled: false },
  { code: 'fa', label: 'الفارسية', enabled: false },
];

const JOURNEY_STEPS = [
  {
    number: '01',
    title: 'ابدأ بما تعرفه',
    description: 'ابنِ مشجرتك.',
  },
  {
    number: '02',
    title: 'دع جذوري تبحث عما لا تعرفه',
    description: 'ابحث عن اتصال موثوق بعمودك النسبي.',
  },
  {
    number: '03',
    title: 'وحين يظهر خيط موثوق، يصبح له معنى',
    description: 'تظهر علاقتك بالطبقات الأعلى من نسبك.',
  },
  {
    number: '04',
    title: 'ثم تبدأ الاكتشافات',
    description: 'معلومات ومصادر وقصص مرتبطة بعائلتك.',
  },
  {
    number: '05',
    title: 'واحفظ ما لا تريد أن يضيع',
    description: 'في خزانة عائلتك الرقمية.',
  },
] as const;

const TRUST_PILLARS = [
  {
    number: '01',
    title: 'قاعدة بيانات نسبية موثوقة',
    description:
      'ما لدى جذوري من بيانات نسبية مبنية على مصادر ومعلومات متاحة',
    icon: ShieldCheck,
  },
  {
    number: '02',
    title: 'التوثيق المرجعي',
    description: 'نربط المعلومات بمصادرها عندما تتوفر.',
    icon: BookOpenCheck,
  },
  {
    number: '03',
    title: 'الخصوصية والسيادة العائلية',
    description: 'بيانات عائلتك ليست مادة عامة.',
    icon: Lock,
  },
  {
    number: '04',
    title: 'ابدأ بما لديك',
    description: 'لا تحتاج أن تعرف كل شيء حتى تبدأ.',
    icon: Sprout,
  },
] as const;

export const LandingPage: React.FC<LandingPageProps> = ({
  form,
  onChangeForm,
  selectedPortalCountry,
  onSelectPortalCountry,
  onSubmitSearch,
  onDirectFreeSignup,
  onGoogleFreeSignup,
  isSearching,
  onOpenLogin,
  onStartJourney,
  isAuthenticated = false,
  onOpenDashboardForPlan,
}) => {
  const [activePublicPage, setActivePublicPage] =
    useState<PublicPageId>('home');
  const [startJourneyModalOpen, setStartJourneyModalOpen] = useState(false);
  const [showOptionalDetails, setShowOptionalDetails] = useState(false);
  const [validationErrors, setValidationErrors] = useState<
    Partial<Record<keyof RegistrationFormState | 'general', string>>
  >({});
  const [isSubmittingFreeSignup, setIsSubmittingFreeSignup] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [activeLegalModal, setActiveLegalModal] =
    useState<LegalDocumentType | null>(null);
  const [selectedPlanIntent, setSelectedPlanIntent] =
    useState<SelectedPlanIntent | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false);
  const languageMenuRef = useRef<HTMLDivElement | null>(null);
  const firstNameInputRef = useRef<HTMLInputElement | null>(null);
  const [publishedArticles, setPublishedArticles] = useState<
    KnowledgeArticleRecord[]
  >(() => [...FOUNDATIONAL_KNOWLEDGE_ARTICLES]);
  const [featuredHomeArticleIds, setFeaturedHomeArticleIds] = useState<string[]>(
    []
  );
  const [serverFeaturedArticles, setServerFeaturedArticles] = useState<
    KnowledgeArticleRecord[]
  >([]);
  const [initialKnowledgeArticleId, setInitialKnowledgeArticleId] = useState<
    string | null
  >(null);

  useEffect(() => {
    if (activePublicPage !== 'how-juthori-works') {
      forceScrollToTop();
    }
  }, [activePublicPage]);

  useEffect(() => {
    if (!mobileMenuOpen || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleEsc);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    let active = true;
    const loadPublicCms = () => {
      void loadPublicKnowledgeCenterFeed()
        .then((feed) => {
          if (!active) return;
          setPublishedArticles(feed.publishedArticles);
          setFeaturedHomeArticleIds(feed.featuredIds);
          setServerFeaturedArticles(feed.featuredArticles);
        })
        .catch(() => {
          // Keep foundational fallback articles intact
        });
    };
    loadPublicCms();
    if (typeof window !== 'undefined') {
      window.addEventListener(
        'juthori-knowledge-articles-updated',
        loadPublicCms
      );
      window.addEventListener(
        HOMEPAGE_FEATURED_ARTICLES_SYNC_EVENT,
        loadPublicCms
      );
      return () => {
        active = false;
        window.removeEventListener(
          'juthori-knowledge-articles-updated',
          loadPublicCms
        );
        window.removeEventListener(
          HOMEPAGE_FEATURED_ARTICLES_SYNC_EVENT,
          loadPublicCms
        );
      };
    }
    return () => {
      active = false;
    };
  }, [activePublicPage]);

  const homepageFeaturedArticles = React.useMemo(() => {
    if (serverFeaturedArticles.length > 0) {
      return serverFeaturedArticles.slice(0, 3);
    }
    const resolved = resolveHomepageSelectedArticles(
      publishedArticles,
      featuredHomeArticleIds
    );
    return resolved.length > 0
      ? resolved
      : FOUNDATIONAL_KNOWLEDGE_ARTICLES.slice(0, 3);
  }, [serverFeaturedArticles, publishedArticles, featuredHomeArticleIds]);

  const openKnowledgeArticleFromHome = (article: KnowledgeArticleRecord) => {
    setInitialKnowledgeArticleId(article.id);
    setActivePublicPage('knowledge-center');
    forceScrollToTop({ blurActive: true });
  };

  useEffect(() => {
    if (!languageMenuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        languageMenuRef.current &&
        !languageMenuRef.current.contains(e.target as Node)
      ) {
        setLanguageMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLanguageMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [languageMenuOpen]);

  useEffect(() => {
    if (!startJourneyModalOpen) return;
    const timer = window.setTimeout(() => {
      firstNameInputRef.current?.focus({ preventScroll: true });
    }, 120);
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !activeLegalModal) {
        setStartJourneyModalOpen(false);
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [startJourneyModalOpen, activeLegalModal]);

  const countryInfo = getCountryInfoByName(selectedPortalCountry);

  const scrollToHowItWorks = () => {
    if (
      activePublicPage !== 'home' &&
      activePublicPage !== 'how-juthori-works'
    ) {
      setActivePublicPage('how-juthori-works');
    }
    window.setTimeout(() => {
      const el = document.getElementById('how-juthori-works');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
  };

  const navigatePublicPage = (pageId: PublicPageId) => {
    setMobileMenuOpen(false);
    setLanguageMenuOpen(false);
    if (pageId === 'how-juthori-works') {
      setActivePublicPage('how-juthori-works');
      window.setTimeout(() => {
        const el = document.getElementById('how-juthori-works');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 60);
      return;
    }
    setActivePublicPage(pageId);
    forceScrollToTop({ blurActive: true });
  };

  const openStartJourney = (intent: SelectedPlanIntent | null = null) => {
    if (isAuthenticated && onOpenDashboardForPlan) {
      onOpenDashboardForPlan(intent);
      return;
    }
    if (onStartJourney) {
      onStartJourney();
      return;
    }
    setSelectedPlanIntent(intent);
    setValidationErrors({});
    setStartJourneyModalOpen(true);
  };

  const handleFieldChange = <K extends keyof RegistrationFormState>(
    key: K,
    value: RegistrationFormState[K]
  ) => {
    onChangeForm((prev) => ({ ...prev, [key]: value }));
    setValidationErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      delete next.general;
      return next;
    });
  };

  const handleFreeSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Partial<
      Record<keyof RegistrationFormState | 'general', string>
    > = {};

    if (!form.firstName.trim()) {
      errors.firstName = 'يرجى إدخال الاسم الأول لبدء رحلة عائلتك.';
    }
    if (!form.familyName.trim()) {
      errors.familyName = 'يرجى إدخال اسم العائلة.';
    }
    const cleanEmail = (form.email || '').trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      errors.email = 'يرجى إدخال بريد إلكتروني صحيح.';
    }
    if (!evaluatePasswordPolicy(form.password || '').isValid) {
      errors.password = PASSWORD_POLICY_ERROR_AR;
    }
    if (!form.agreedToTerms) {
      errors.agreedToTerms =
        'يرجى تأكيد الموافقة على شروط الاستخدام وسياسة الخصوصية وعقد تقديم الخدمة للمتابعة.';
    }

    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      return;
    }

    setValidationErrors({});
    if (onDirectFreeSignup) {
      setIsSubmittingFreeSignup(true);
      try {
        await onDirectFreeSignup({
          email: cleanEmail,
          password: form.password,
          selectedPlanIntent,
        });
        setStartJourneyModalOpen(false);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'TEAM_ACCOUNT_ISOLATED') {
          setValidationErrors({
            general:
              'عذراً، هذا البريد الإلكتروني مسجل ضمن حسابات فريق العمل والإدارة. يرجى الدخول عبر بوابة فريق العمل (/team).',
          });
        } else if (msg === 'WRONG_PASSWORD_EXISTING') {
          setValidationErrors({
            general:
              'هذا البريد مسجل بالفعل بكلمة مرور مختلفة. يرجى الضغط على «تسجيل الدخول» للدخول إلى حسابك.',
          });
        } else {
          setValidationErrors({
            general:
              'تعذر إتمام إنشاء الحساب حالياً. يرجى المحاولة مجدداً أو المتابعة بحساب Google.',
          });
        }
      } finally {
        setIsSubmittingFreeSignup(false);
      }
      return;
    }

    await onSubmitSearch();
  };

  const handleGoogleQuickStart = async () => {
    if (!onGoogleFreeSignup) {
      setStartJourneyModalOpen(false);
      onOpenLogin();
      return;
    }
    setValidationErrors({});
    setIsGoogleLoading(true);
    try {
      await onGoogleFreeSignup(selectedPlanIntent);
      setStartJourneyModalOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'TEAM_ACCOUNT_ISOLATED') {
        setValidationErrors({
          general:
            'عذراً، هذا البريد مسجل ضمن حسابات فريق العمل والإدارة. يرجى الدخول عبر بوابة (/team).',
        });
      } else if (!msg.includes('popup-closed-by-user')) {
        setValidationErrors({
          general:
            'تعذر التسجيل عبر Google في هذه النافذة. يمكنك المتابعة بالبريد الإلكتروني أعلاه.',
        });
      }
    } finally {
      setIsGoogleLoading(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen w-full max-w-full bg-[#F5F1E8] text-[#1F1F1C] flex flex-col justify-between overflow-x-clip"
    >
      {/* Top Navigation Bar (Warm Heritage Ivory · Clean 3-Zone Contract) */}
      <header className="sticky top-0 z-40 bg-[#F5F1E8]/95 backdrop-blur-xs border-b border-[#D8C7B2]">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <div className="min-w-0 shrink">
            <JuthoriLogo
              size="md"
              onClick={() => navigatePublicPage('home')}
            />
          </div>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden lg:flex items-center gap-6 text-sm font-display font-bold"
          >
            {PUBLIC_NAV_ITEMS.map((item) => {
              const isActive = activePublicPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigatePublicPage(item.id)}
                  className={`py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    isActive
                      ? 'text-[#D97757] border-[#D97757]'
                      : 'text-[#1F1F1C]/80 border-transparent hover:text-[#1F1F1C] hover:border-[#D8C7B2]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Country + Language + Login / Mobile Menu */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="relative">
              <label htmlFor="portal-country-switcher" className="sr-only">
                اختر الدولة العربية
              </label>
              <select
                id="portal-country-switcher"
                aria-label="بوابة الدول العربية"
                value={selectedPortalCountry}
                onChange={(e) => {
                  const nextCountry = e.target.value;
                  onSelectPortalCountry(nextCountry);
                  handleFieldChange('originCountry', nextCountry);
                }}
                className="appearance-none rounded-xl bg-[#E8DED2] border border-[#D8C7B2] pr-2.5 sm:pr-3.5 pl-6 sm:pl-8 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-[#1F1F1C] max-w-[104px] min-[400px]:max-w-[132px] sm:max-w-[185px] truncate focus:outline-none focus:border-[#D97757] cursor-pointer"
              >
                {PORTAL_COUNTRY_SWITCHER_OPTIONS.map((country) => (
                  <option key={country.code} value={country.name}>
                    {country.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#1F1F1C]/70 pointer-events-none absolute left-2 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
            </div>

            <div className="relative" ref={languageMenuRef}>
              <button
                type="button"
                onClick={() => setLanguageMenuOpen((v) => !v)}
                aria-label="اختيار لغة الموقع"
                aria-expanded={languageMenuOpen}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E8DED2] hover:bg-[#D8C7B2]/60 border border-[#D8C7B2] px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm font-display font-bold text-[#1F1F1C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Languages
                  className="w-4 h-4 text-[#D97757] shrink-0"
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">العربية</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#1F1F1C]/70 transition-transform ${
                    languageMenuOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              <AnimatePresence>
                {languageMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.15 }}
                    className="absolute left-0 mt-2 w-48 rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] shadow-xl py-2 z-50"
                    role="menu"
                    aria-label="قائمة لغات الموقع"
                  >
                    <div className="px-3.5 py-1.5 border-b border-[#D8C7B2]/70 text-[11px] font-display font-bold text-[#D97757]">
                      لغة الموقع
                    </div>
                    <div className="py-1">
                      {SITE_LANGUAGE_OPTIONS.map((lang) => (
                        <button
                          key={lang.code}
                          type="button"
                          disabled={!lang.enabled}
                          onClick={() => {
                            if (lang.enabled) {
                              setLanguageMenuOpen(false);
                            }
                          }}
                          className={`w-full px-3.5 py-2 text-right text-xs font-display flex items-center justify-between transition-colors ${
                            lang.enabled
                              ? 'bg-[#E8DED2]/70 text-[#1F1F1C] font-extrabold cursor-pointer'
                              : 'text-[#1F1F1C]/40 cursor-not-allowed'
                          }`}
                        >
                          <span>{lang.label}</span>
                          {lang.enabled ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#D97757]" />
                          ) : (
                            <span className="text-[10px] text-[#1F1F1C]/45 font-normal">
                              قريباً
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={onOpenLogin}
              className="hidden lg:inline-flex px-4 py-2 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-xs sm:text-sm font-display font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              تسجيل الدخول
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden w-10 h-10 rounded-xl bg-[#E8DED2] border border-[#D8C7B2] flex items-center justify-center text-[#1F1F1C] cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-over Drawer rendered via Portal to document.body so header backdrop-blur never clips fixed positioning */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {mobileMenuOpen && (
              <div dir="rtl" className="lg:hidden">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={() => setMobileMenuOpen(false)}
                  className="fixed inset-0 z-[90] bg-[#1F1F1C]/45 backdrop-blur-xs"
                />
                <motion.aside
                  initial={{ x: '-100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '-100%' }}
                  transition={{ type: 'spring', damping: 28, stiffness: 280 }}
                  aria-label="القائمة الجانبية للجوال"
                  className="fixed top-0 left-0 bottom-0 h-[100dvh] z-[100] w-[84vw] max-w-[330px] bg-[#F5F1E8] border-r border-[#D8C7B2] shadow-2xl p-5 pb-safe flex flex-col justify-between overflow-y-auto"
                >
                  <div className="space-y-4">
                    <div className="pb-3.5 border-b border-[#D8C7B2] flex items-center justify-between gap-2">
                      <span className="text-sm font-display font-extrabold text-[#D97757]">
                        تصفح جذوري
                      </span>
                      <button
                        type="button"
                        onClick={() => setMobileMenuOpen(false)}
                        className="w-9 h-9 rounded-xl bg-[#E8DED2] hover:bg-[#D8C7B2]/70 border border-[#D8C7B2] text-[#1F1F1C] flex items-center justify-center cursor-pointer"
                        aria-label="إغلاق القائمة"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <nav className="flex flex-col gap-1.5 text-sm font-display font-bold">
                      {PUBLIC_NAV_ITEMS.map((item) => {
                        const isActive = activePublicPage === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => navigatePublicPage(item.id)}
                            className={`min-h-[44px] py-3 px-4 rounded-xl text-right transition-colors cursor-pointer flex items-center justify-between ${
                              isActive
                                ? 'bg-[#D97757] text-[#F5F1E8]'
                                : 'text-[#1F1F1C] hover:bg-[#E8DED2]'
                            }`}
                          >
                            <span>{item.label}</span>
                          </button>
                        );
                      })}
                    </nav>

                    <div className="pt-3 border-t border-[#D8C7B2] space-y-1.5">
                      <label
                        htmlFor="mobile-country-switcher"
                        className="block text-xs font-bold text-[#1F1F1C]/80"
                      >
                        اختر الدولة:
                      </label>
                      <select
                        id="mobile-country-switcher"
                        value={selectedPortalCountry}
                        onChange={(e) => {
                          onSelectPortalCountry(e.target.value);
                          handleFieldChange('originCountry', e.target.value);
                        }}
                        className="w-full rounded-xl bg-[#E8DED2] border border-[#D8C7B2] px-3 py-2.5 text-base sm:text-sm font-semibold text-[#1F1F1C]"
                      >
                        {PORTAL_COUNTRY_SWITCHER_OPTIONS.map((c) => (
                          <option key={c.code} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="pt-4 mt-4 border-t border-[#D8C7B2] space-y-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        openStartJourney(null);
                      }}
                      className="w-full min-h-[46px] py-3 px-4 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-sm font-display font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>ابدأ مجانًا</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onOpenLogin();
                      }}
                      className="w-full min-h-[46px] py-3 px-4 rounded-xl bg-[#E8DED2] hover:bg-[#D8C7B2]/70 border border-[#D8C7B2] text-[#1F1F1C] text-sm font-display font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>تسجيل الدخول</span>
                    </button>
                  </div>
                </motion.aside>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}

      <main className="flex-1">
        {activePublicPage === 'knowledge-center' ? (
          <section
            id="knowledge-center"
            className="py-10 sm:py-14 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
          >
            <KnowledgeCenterView
              articles={publishedArticles}
              onBackHome={() => navigatePublicPage('home')}
              initialArticleId={initialKnowledgeArticleId}
              onConsumeInitialArticle={() => setInitialKnowledgeArticleId(null)}
            />
          </section>
        ) : activePublicPage === 'support-center' ? (
          <section
            id="support-center-page"
            className="py-8 sm:py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
          >
            <SupportAndHelpCenterView
              onBackHome={() => navigatePublicPage('home')}
              onOpenKnowledgeCenter={() =>
                navigatePublicPage('knowledge-center')
              }
            />
          </section>
        ) : (
          <>
            {/* ==============================================================
                STATION 1 — CURIOSITY (HERO SECTION · CINEMATIC FRAMED PLATE)
            ============================================================== */}
            <section
              id="hero-portal"
              className="scroll-mt-20 relative w-full min-h-[68vh] sm:min-h-[82vh] flex items-center justify-center overflow-hidden pt-16 pb-24 sm:py-32 lg:py-36 border-b border-[#D8C7B2]"
            >
              {/* Dynamic Country Heritage Photograph with Subtle Slow Cinematic Scale */}
              <div className="absolute inset-0 z-0 bg-[#3B2A1E] overflow-hidden">
                <AnimatePresence mode="sync">
                  <motion.div
                    key={`${countryInfo.code}-${countryInfo.heroImageUrl}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.7 }}
                    className="absolute inset-0 juthori-hero-kenburns"
                  >
                    <ResilientImage
                      src={
                        countryInfo.heroImageUrl ||
                        JUTHORI_MEDIA.heritageCourtyard
                      }
                      fallbackSrc={JUTHORI_MEDIA.heritageCourtyard}
                      loading="eager"
                      alt={`التراث المعماري الأصيل — ${countryInfo.name}`}
                      className="w-full h-full object-cover object-center"
                    />
                  </motion.div>
                </AnimatePresence>
                {/* Measured Warm Bronze / Amber Contrast Scrim */}
                <div className="absolute inset-0 bg-gradient-to-b from-[#2B1D13]/72 via-[#332216]/64 to-[#24170E]/82 pointer-events-none" />
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(217,119,87,0.16)_0%,transparent_64%)] pointer-events-none" />
              </div>

              {/* Museum Gallery Framed Inset Hairline Border */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-3.5 sm:inset-6 lg:inset-8 z-[5] rounded-2xl sm:rounded-3xl border border-[#F5F1E8]/20"
              >
                <MuseumCornerFlourishes
                  colorClass="border-[#F5F1E8]/45"
                  insetClass="inset-2.5 sm:inset-3.5"
                />
              </div>

              {/* Centered, Majestic, Pure Storytelling Focal Anchor */}
              <div className="relative z-10 max-w-7xl mx-auto px-6 sm:px-10 lg:px-12 w-full">
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                  className="max-w-3xl mx-auto text-center space-y-7"
                >
                  <h1 className="text-3xl sm:text-5xl lg:text-[62px] font-display font-extrabold text-[#FAF7F2] leading-[1.2] tracking-tight text-balance drop-shadow-[0_4px_20px_rgba(24,14,8,0.48)]">
                    اكتشف أين يبدأ نسب عائلتك.
                  </h1>

                  <p className="text-base sm:text-xl lg:text-[22px] font-display font-medium text-[#F5F1E8]/92 leading-relaxed max-w-2xl mx-auto text-balance">
                    ابدأ بما تعرفه، ودع جذوري تساعدك على اكتشاف ما لا تعرفه
                  </p>

                  <div className="pt-3 flex flex-col sm:flex-row items-center justify-center gap-3.5 sm:gap-4">
                    <button
                      type="button"
                      onClick={() => openStartJourney(null)}
                      className="w-full sm:w-auto min-h-[54px] px-9 py-3.5 rounded-2xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-base font-display font-extrabold transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer shadow-[0_14px_34px_-10px_rgba(217,119,87,0.72)]"
                    >
                      ابدأ مجانًا
                    </button>

                    <button
                      type="button"
                      onClick={scrollToHowItWorks}
                      className="w-full sm:w-auto min-h-[54px] px-7 py-3.5 rounded-2xl bg-[#FAF7F2]/12 hover:bg-[#FAF7F2]/22 border border-[#F5F1E8]/45 text-[#FAF7F2] text-sm sm:text-base font-display font-bold backdrop-blur-xs transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      كيف تعمل جذوري؟
                    </button>
                  </div>
                </motion.div>
              </div>

              {/* Subtle Architectural Bottom Scroll Cue */}
              <button
                type="button"
                onClick={scrollToHowItWorks}
                aria-label="الانتقال إلى رحلتك في جذوري"
                className="absolute bottom-7 sm:bottom-10 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1.5 text-[#FAF7F2]/80 hover:text-[#FAF7F2] transition-colors cursor-pointer group"
              >
                <span className="w-px h-7 bg-gradient-to-b from-transparent via-[#F5F1E8]/55 to-[#F5F1E8]/90" />
                <span className="w-8 h-8 rounded-full border border-[#F5F1E8]/35 bg-[#FAF7F2]/10 backdrop-blur-xs flex items-center justify-center group-hover:border-[#F5F1E8]/65 transition-colors juthori-scroll-cue">
                  <ArrowDown className="w-3.5 h-3.5 stroke-[2.2]" aria-hidden="true" />
                </span>
              </button>
            </section>

            {/* ==============================================================
                STATION 2 — WHAT WILL HAPPEN TO ME? (5-CARD RTL HORIZONTAL JOURNEY)
            ============================================================== */}
            <section
              id="how-juthori-works"
              className="scroll-mt-20 relative bg-[#F5F1E8] py-16 sm:py-22 lg:py-24 overflow-hidden"
            >
              {/* Soft Ambient Parchment Lighting */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-[#E8DED2]/40 to-transparent"
              />

              <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className="max-w-2xl mx-auto text-center space-y-3 mb-11 sm:mb-14"
                >
                  {/* Quiet Ornamental Heritage Hairline */}
                  <div
                    aria-hidden="true"
                    className="flex items-center justify-center gap-3 pb-0.5"
                  >
                    <span className="h-px w-10 bg-gradient-to-l from-[#D97757]/60 to-transparent" />
                    <span className="w-2 h-2 rotate-45 bg-[#D97757]/80" />
                    <span className="h-px w-10 bg-gradient-to-r from-[#D97757]/60 to-transparent" />
                  </div>

                  <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-display font-extrabold text-[#1F1F1C] leading-tight text-balance">
                    رحلتك في جذوري
                  </h2>
                  <p className="text-base sm:text-lg text-[#1F1F1C]/72 leading-relaxed text-balance">
                    خمس خطوات متصلة، من أول ما تعرفه عن عائلتك إلى ما قد تكتشفه
                    عنها.
                  </p>
                </motion.div>

                {/* Horizontal RTL 5-Stage Progression (5 Unified Cards Total) */}
                <div className="relative">
                  {/* Desktop RTL Continuous Horizontal Spine behind top medallions */}
                  <div
                    aria-hidden="true"
                    className="hidden lg:block pointer-events-none absolute top-[22px] right-[10%] left-[10%] h-[1.5px] bg-gradient-to-l from-[#D97757]/75 via-[#D8C7B2] to-[#D97757]/75"
                  />

                  <ol className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-5 lg:gap-4 xl:gap-5 items-stretch">
                    {JOURNEY_STEPS.map((step, index) => {
                      const isLast = index === JOURNEY_STEPS.length - 1;
                      return (
                        <motion.li
                          key={step.number}
                          initial={{ opacity: 0, y: 18 }}
                          whileInView={{ opacity: 1, y: 0 }}
                          viewport={{ once: true, amount: 0.2 }}
                          transition={{
                            duration: 0.45,
                            delay: index * 0.06,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                          className="group relative flex flex-col"
                        >
                          {/* Desktop Top Numbered Medallion + RTL Direction Cue */}
                          <div className="hidden lg:flex items-center justify-center relative mb-4">
                            <div
                              aria-hidden="true"
                              className="relative z-10 w-11 h-11 rounded-full bg-[#FAF7F2] border border-[#D8C7B2] p-1 shadow-[0_6px_16px_-10px_rgba(31,31,28,0.22)] transition-all duration-300 group-hover:scale-105 group-hover:border-[#D97757]"
                            >
                              <div className="w-full h-full rounded-full bg-gradient-to-br from-[#F5F1E8] to-[#E8DED2] flex items-center justify-center">
                                <span className="font-mono text-xs font-extrabold text-[#D97757] tabular-nums">
                                  {step.number}
                                </span>
                              </div>
                            </div>

                            {!isLast && (
                              <span
                                aria-hidden="true"
                                className="absolute top-1/2 -left-[18px] xl:-left-[20px] -translate-y-1/2 z-10 w-5 h-5 rounded-full bg-[#F5F1E8] border border-[#D8C7B2]/90 flex items-center justify-center text-[#D97757]/80"
                              >
                                <ChevronLeft className="w-3 h-3 stroke-[2.2]" />
                              </span>
                            )}
                          </div>

                          {/* Single Unified Heritage Card (Illustration + Copy Together) */}
                          <article className="relative flex-1 flex flex-col rounded-[24px] bg-[#FAF7F2] border border-[#D8C7B2]/90 overflow-hidden shadow-[0_12px_30px_-22px_rgba(31,31,28,0.14)] transition-all duration-300 group-hover:-translate-y-1.5 group-hover:border-[#D97757]/60 group-hover:shadow-[0_22px_40px_-22px_rgba(31,31,28,0.2)]">
                            {/* Visual Vignette Band */}
                            <div className="relative bg-gradient-to-b from-[#FDFBF7] via-[#F7F1E7] to-[#EFE6D8]/75 border-b border-[#E8DED2]/90 px-3 pt-4 pb-3">
                              {/* Mobile / Tablet Step Number (hidden on desktop where rail shows it) */}
                              <div
                                aria-hidden="true"
                                className="lg:hidden absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-[#FAF7F2]/95 border border-[#D8C7B2] flex items-center justify-center shadow-xs"
                              >
                                <span className="font-mono text-[11px] font-extrabold text-[#D97757] tabular-nums">
                                  {step.number}
                                </span>
                              </div>

                              <JourneyStepVignette
                                stepNumber={step.number}
                                className="w-full h-auto max-w-[240px] lg:max-w-none mx-auto select-none transition-transform duration-300 group-hover:scale-[1.03]"
                              />
                            </div>

                            {/* Step Text Content */}
                            <div className="flex-1 flex flex-col items-center justify-start px-5 pt-4 pb-5 text-center space-y-2">
                              <h3 className="text-[17px] lg:text-[15.5px] xl:text-[16.5px] font-display font-extrabold text-[#1F1F1C] leading-snug text-balance">
                                {step.title}
                              </h3>
                              <p className="text-sm lg:text-[13px] xl:text-[13.5px] text-[#1F1F1C]/72 leading-relaxed text-balance">
                                {step.description}
                              </p>
                            </div>
                          </article>
                        </motion.li>
                      );
                    })}
                  </ol>
                </div>
              </div>
            </section>

            {/* ==============================================================
                STATION 3 — BUILDING TRUST (MUSEUM PLAQUES + ARCHITECTURAL PATTERN)
            ============================================================== */}
            <section
              id="trust-pillars"
              className="scroll-mt-20 relative bg-[#EFE7DA] border-y border-[#D8C7B2] py-22 sm:py-28 lg:py-36 overflow-hidden"
            >
              {/* Soft Architectural Light Veil & Repeating Heritage Geometric/Botanical Watermark */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(253,251,247,0.72)_0%,transparent_68%)]"
              />
              <HeritageArchitecturalWatermark />

              <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className="max-w-3xl mx-auto text-center space-y-3.5 mb-14 sm:mb-18"
                >
                  <div
                    aria-hidden="true"
                    className="flex items-center justify-center gap-3 pb-1"
                  >
                    <span className="h-px w-10 bg-gradient-to-l from-[#D97757]/60 to-transparent" />
                    <span className="w-2 h-2 rotate-45 bg-[#D97757]/80" />
                    <span className="h-px w-10 bg-gradient-to-r from-[#D97757]/60 to-transparent" />
                  </div>

                  <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-display font-extrabold text-[#1F1F1C] leading-tight text-balance">
                    رحلة عائلية تحتاج إلى ما يمكن الوثوق به.
                  </h2>
                </motion.div>

                <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-7">
                  {TRUST_PILLARS.map((pillar, idx) => {
                    const Icon = pillar.icon;
                    return (
                      <motion.article
                        key={pillar.number}
                        initial={{ opacity: 0, y: 18 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.25 }}
                        transition={{
                          duration: 0.45,
                          delay: idx * 0.06,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        className="group relative rounded-3xl bg-[#FAF7F2] border border-[#D8C7B2] p-7 sm:p-9 shadow-[0_12px_30px_-22px_rgba(31,31,28,0.12)] transition-all duration-300 hover:-translate-y-1 hover:border-[#D97757]/60 hover:shadow-[0_22px_44px_-24px_rgba(31,31,28,0.18)]"
                      >
                        {/* Inner Museum Hairline Frame + Corner Flourishes */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-2.5 rounded-[20px] border border-[#E8DED2]/90 transition-colors duration-300 group-hover:border-[#D8C7B2]"
                        />
                        <MuseumCornerFlourishes
                          colorClass="border-[#D8C7B2]/80 group-hover:border-[#D97757]/55 transition-colors duration-300"
                          insetClass="inset-4"
                        />

                        <div className="relative z-10 flex items-start gap-5 sm:gap-6">
                          {/* Sculpted Warm-Gradient Icon Emblem */}
                          <div className="relative w-14 h-14 sm:w-15 sm:h-15 rounded-2xl bg-gradient-to-br from-[#FDFBF7] via-[#F2E9DC] to-[#E5D6C3] border border-[#D8C7B2] text-[#D97757] flex items-center justify-center shrink-0 mt-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_6px_16px_-10px_rgba(31,31,28,0.2)] transition-transform duration-300 group-hover:scale-105">
                            <span
                              aria-hidden="true"
                              className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rotate-45 bg-[#D97757]/45"
                            />
                            <Icon className="w-6 h-6 stroke-[1.9]" aria-hidden="true" />
                          </div>

                          <div className="space-y-2.5 min-w-0 text-right">
                            <h3 className="text-lg sm:text-xl font-display font-extrabold text-[#1F1F1C] leading-snug">
                              {pillar.title}
                            </h3>
                            <p className="text-sm sm:text-base text-[#1F1F1C]/76 leading-relaxed">
                              {pillar.description}
                            </p>
                          </div>
                        </div>
                      </motion.article>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* ==============================================================
                STATION 3B — مختارات من المركز المعرفي (EDITORIAL SHOWCASE)
            ============================================================== */}
            <HomepageFeaturedKnowledgeSection
              articles={homepageFeaturedArticles}
              onOpenArticle={openKnowledgeArticleFromHome}
              onOpenKnowledgeCenter={() => {
                setInitialKnowledgeArticleId(null);
                navigatePublicPage('knowledge-center');
              }}
            />

            {/* ==============================================================
                STATION 4 — COMPACT PREMIUM SIGNATURE INVITATION ("ابدأ من هنا")
            ============================================================== */}
            <section
              id="start-here"
              className="scroll-mt-20 bg-[#F5F1E8] py-12 sm:py-16"
            >
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <motion.div
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className="relative max-w-4xl mx-auto rounded-[26px] bg-gradient-to-br from-[#24211D] via-[#1C1B18] to-[#27201A] border border-[#D8C7B2]/25 px-6 sm:px-10 lg:px-12 py-8 sm:py-9 overflow-hidden shadow-[0_24px_54px_-24px_rgba(28,25,21,0.52)]"
                >
                  {/* Warm Ambient Terracotta & Brass Lighting */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_88%_18%,rgba(217,119,87,0.2)_0%,transparent_54%),radial-gradient(ellipse_at_12%_88%,rgba(216,180,128,0.12)_0%,transparent_50%)]"
                  />

                  {/* Concentric Tree-Rings & Roots Heritage Watermark in Warm Brass */}
                  <HeritageRootsRingsWatermark
                    strokeColor="#DFC092"
                    opacityClass="opacity-[0.09]"
                  />

                  {/* Crisp Inner Hairline + Delicate Museum Corner Flourishes */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-2.5 rounded-[19px] border border-[#DFC092]/18"
                  />
                  <MuseumCornerFlourishes
                    colorClass="border-[#D97757]/60"
                    insetClass="inset-4"
                  />

                  <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6 md:gap-8 text-center md:text-right">
                    <div className="space-y-2.5 max-w-xl">
                      {/* Quiet Heritage Crest Line */}
                      <div
                        aria-hidden="true"
                        className="flex items-center justify-center md:justify-start gap-2.5"
                      >
                        <span className="w-2 h-2 rotate-45 bg-[#D97757]" />
                        <span className="h-px w-12 bg-gradient-to-l from-[#DFC092]/55 to-transparent" />
                      </div>

                      <h2 className="text-2xl sm:text-3xl lg:text-[32px] font-display font-extrabold text-[#FAF7F2] leading-tight">
                        ابدأ من هنا
                      </h2>

                      <p className="text-sm sm:text-base text-[#E8DED2]/82 leading-relaxed">
                        ما تعرفه عن عائلتك هو كل ما تحتاجه لتبدأ.
                      </p>
                    </div>

                    <div className="shrink-0">
                      <button
                        type="button"
                        onClick={() => openStartJourney(null)}
                        className="group inline-flex items-center justify-center gap-2.5 min-h-[50px] px-8 py-3.5 rounded-xl bg-[#D97757] hover:bg-[#E18363] text-[#FAF7F2] text-base font-display font-extrabold transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer shadow-[0_14px_30px_-10px_rgba(217,119,87,0.62)] hover:shadow-[0_18px_36px_-10px_rgba(217,119,87,0.75)]"
                      >
                        <span>ابدأ مجانًا</span>
                        <ArrowLeft
                          className="w-4 h-4 stroke-[2.2] transition-transform duration-200 group-hover:-translate-x-1"
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </div>
                </motion.div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#D8C7B2] bg-[#E8DED2]/70 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-center text-center space-y-4">
            <JuthoriLogo
              size="sm"
              onClick={() => navigatePublicPage('home')}
            />

            <p className="text-sm sm:text-base font-display font-bold text-[#1F1F1C] pt-1">
              ما لا يُوثق اليوم… قد يصبح مجرد رواية غامضة غدًا.
            </p>

            <p className="text-xs sm:text-sm text-[#1F1F1C]/80 leading-relaxed font-sans">
              تعمل المنصة من خلال شركة جينيا لاب - الولايات المتحدة الأمريكية.
            </p>

            <p
              className="text-xs sm:text-sm text-[#1F1F1C]/75 font-sans"
              dir="rtl"
            >
              منصة الأنساب والإرث العائلي العربي — juthori.com
            </p>

            <p className="text-xs text-[#1F1F1C]/70 font-sans" dir="rtl">
              جميع الحقوق محفوظة. جذوري © 2026
            </p>
          </div>
        </div>
      </footer>

      {/* Start Journey Modal (Opens when clicking "ابدأ مجانًا") */}
      <AnimatePresence>
        {startJourneyModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setStartJourneyModalOpen(false)}
            className="fixed inset-0 z-50 bg-[#1F1F1C]/45 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-labelledby="start-journey-modal-title"
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-[#FDFBF7] border border-[#D8C7B2] p-5 sm:p-7 shadow-[0_24px_60px_-24px_rgba(31,31,28,0.28)] text-[#1F1F1C] space-y-5 my-auto relative"
            >
              <button
                type="button"
                onClick={() => setStartJourneyModalOpen(false)}
                aria-label="إغلاق النافذة"
                className="absolute top-5 left-5 w-9 h-9 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="space-y-1.5 pl-10">
                <h2
                  id="start-journey-modal-title"
                  className="text-xl sm:text-2xl font-display font-extrabold text-[#1F1F1C] leading-snug"
                >
                  لنبدأ بما تعرفه عن عائلتك
                </h2>
                <p className="text-xs sm:text-sm text-[#1F1F1C]/70 leading-relaxed">
                  لا تحتاج أن تعرف كل شيء حتى تبدأ — أدخل البيانات الأساسية
                  وسنبدأ معك فوراً.
                </p>
              </div>

              {selectedPlanIntent && (
                <div className="rounded-2xl bg-[#E8DED2] border border-[#D97757]/50 px-3.5 py-2.5 flex items-start justify-between gap-2 text-xs">
                  <div className="flex items-start gap-2">
                    <Sparkles className="w-4 h-4 text-[#D97757] shrink-0 mt-0.5" />
                    <div className="leading-snug">
                      <span className="font-display font-extrabold text-[#1F1F1C]">
                        تم اختيار{' '}
                        {SUBSCRIPTION_PLANS[selectedPlanIntent.planId].nameAr} (
                        {formatPlanPriceUsd(
                          getPlanPriceUsd(
                            selectedPlanIntent.planId,
                            selectedPlanIntent.billingCycle
                          )
                        )}
                        {selectedPlanIntent.billingCycle === 'annual'
                          ? '/سنة'
                          : '/شهر'}
                        )
                      </span>
                      <span className="block text-[11px] text-[#1F1F1C]/75 mt-0.5">
                        أكمل بيانات البداية الآن لتنتقل مباشرة إلى تفعيل الباقة
                        داخل مساحتك.
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPlanIntent(null)}
                    aria-label="إلغاء اختيار الباقة"
                    className="p-1 rounded-lg hover:bg-[#F5F1E8] text-[#1F1F1C]/60 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <form
                onSubmit={handleFreeSignupSubmit}
                className="space-y-3.5"
                noValidate
              >
                <div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label
                        htmlFor="input-first-name"
                        className="block text-[11px] font-bold text-[#1F1F1C] mb-1 truncate"
                      >
                        الاسم الأول *
                      </label>
                      <input
                        ref={firstNameInputRef}
                        id="input-first-name"
                        type="text"
                        value={form.firstName}
                        onChange={(e) =>
                          handleFieldChange('firstName', e.target.value)
                        }
                        aria-invalid={Boolean(validationErrors.firstName)}
                        className={`w-full h-10 rounded-xl border px-3 text-sm text-[#1F1F1C] focus:outline-none ${
                          validationErrors.firstName
                            ? 'bg-[#FFF8F7] border-[#C8372D] focus:border-[#C8372D]'
                            : 'bg-[#F5F1E8] border-[#D8C7B2] focus:bg-[#FDFBF7] focus:border-[#D97757]'
                        }`}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="input-father-name"
                        className="block text-[11px] font-bold text-[#1F1F1C] mb-1 truncate"
                      >
                        اسم الأب
                      </label>
                      <input
                        id="input-father-name"
                        type="text"
                        value={form.fatherName}
                        onChange={(e) =>
                          handleFieldChange('fatherName', e.target.value)
                        }
                        className="w-full h-10 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 text-sm text-[#1F1F1C] focus:outline-none focus:bg-[#FDFBF7] focus:border-[#D97757]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="input-grandfather-name"
                        className="block text-[11px] font-bold text-[#1F1F1C] mb-1 truncate"
                      >
                        اسم الجد
                      </label>
                      <input
                        id="input-grandfather-name"
                        type="text"
                        value={form.grandfatherName}
                        onChange={(e) =>
                          handleFieldChange('grandfatherName', e.target.value)
                        }
                        className="w-full h-10 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 text-sm text-[#1F1F1C] focus:outline-none focus:bg-[#FDFBF7] focus:border-[#D97757]"
                      />
                    </div>
                  </div>
                  {validationErrors.firstName && (
                    <p className="mt-1 text-[11px] text-[#C8372D] font-semibold">
                      {validationErrors.firstName}
                    </p>
                  )}
                </div>

                <div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor="input-family-name"
                        className="block text-[11px] font-bold text-[#1F1F1C] mb-1 truncate"
                      >
                        اسم العائلة *
                      </label>
                      <input
                        id="input-family-name"
                        type="text"
                        value={form.familyName}
                        onChange={(e) =>
                          handleFieldChange('familyName', e.target.value)
                        }
                        aria-invalid={Boolean(validationErrors.familyName)}
                        className={`w-full h-10 rounded-xl border px-3 text-sm text-[#1F1F1C] focus:outline-none ${
                          validationErrors.familyName
                            ? 'bg-[#FFF8F7] border-[#C8372D] focus:border-[#C8372D]'
                            : 'bg-[#F5F1E8] border-[#D8C7B2] focus:bg-[#FDFBF7] focus:border-[#D97757]'
                        }`}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="input-origin-country"
                        className="block text-[11px] font-bold text-[#1F1F1C] mb-1 truncate"
                      >
                        الدولة
                      </label>
                      <div className="relative">
                        <select
                          id="input-origin-country"
                          value={
                            ORIGIN_COUNTRY_OPTIONS.includes(
                              normalizeCountryName(
                                form.originCountry || selectedPortalCountry
                              )
                            )
                              ? normalizeCountryName(
                                  form.originCountry || selectedPortalCountry
                                )
                              : REST_OF_WORLD_COUNTRY
                          }
                          onChange={(e) => {
                            const normalizedVal =
                              normalizeCountryName(e.target.value) ||
                              REST_OF_WORLD_COUNTRY;
                            handleFieldChange('originCountry', normalizedVal);
                            onSelectPortalCountry(normalizedVal);
                          }}
                          className="w-full h-10 appearance-none rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] pr-3 pl-7 text-xs sm:text-sm text-[#1F1F1C] focus:outline-none focus:bg-[#FDFBF7] focus:border-[#D97757] cursor-pointer"
                        >
                          {ORIGIN_COUNTRY_OPTIONS.map((country) => (
                            <option key={country} value={country}>
                              {country}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="w-3.5 h-3.5 text-[#1F1F1C]/65 pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </div>
                  {validationErrors.familyName && (
                    <p className="mt-1 text-[11px] text-[#C8372D] font-semibold">
                      {validationErrors.familyName}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="input-signup-email"
                      className="block text-[11px] font-bold text-[#1F1F1C] mb-1"
                    >
                      البريد الإلكتروني *
                    </label>
                    <div className="relative">
                      <input
                        id="input-signup-email"
                        type="email"
                        dir="ltr"
                        value={form.email}
                        onChange={(e) =>
                          handleFieldChange('email', e.target.value)
                        }
                        placeholder="name@example.com"
                        aria-invalid={Boolean(validationErrors.email)}
                        className={`w-full h-10 rounded-xl border px-3 pl-8 text-right text-xs sm:text-sm text-[#1F1F1C] placeholder:text-[#1F1F1C]/35 focus:outline-none ${
                          validationErrors.email
                            ? 'bg-[#FFF8F7] border-[#C8372D] focus:border-[#C8372D]'
                            : 'bg-[#F5F1E8] border-[#D8C7B2] focus:bg-[#FDFBF7] focus:border-[#D97757]'
                        }`}
                      />
                      <Mail
                        className="w-3.5 h-3.5 text-[#D97757] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                    </div>
                    {validationErrors.email && (
                      <p className="mt-1 text-[11px] text-[#C8372D] font-semibold">
                        {validationErrors.email}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="input-signup-password"
                      className="block text-[11px] font-bold text-[#1F1F1C] mb-1"
                    >
                      كلمة المرور *
                    </label>
                    <div className="relative">
                      <input
                        id="input-signup-password"
                        type="password"
                        dir="ltr"
                        value={form.password}
                        onChange={(e) =>
                          handleFieldChange('password', e.target.value)
                        }
                        placeholder="8+ أحرف (كبير، صغير، رقم، رمز)"
                        aria-invalid={Boolean(validationErrors.password)}
                        className={`w-full h-10 rounded-xl border px-3 pl-8 text-right text-xs sm:text-sm text-[#1F1F1C] placeholder:text-[#1F1F1C]/35 focus:outline-none ${
                          validationErrors.password
                            ? 'bg-[#FFF8F7] border-[#C8372D] focus:border-[#C8372D]'
                            : 'bg-[#F5F1E8] border-[#D8C7B2] focus:bg-[#FDFBF7] focus:border-[#D97757]'
                        }`}
                      />
                      <Lock
                        className="w-3.5 h-3.5 text-[#D97757] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                    </div>
                    {validationErrors.password && (
                      <p className="mt-1 text-[11px] text-[#C8372D] font-semibold">
                        {validationErrors.password}
                      </p>
                    )}
                  </div>
                </div>

                {/* Optional Region / Tribe */}
                <div className="rounded-xl border border-[#D8C7B2] bg-[#FAF7F2] overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={showOptionalDetails}
                    onClick={() => setShowOptionalDetails((prev) => !prev)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between text-right text-xs font-display font-bold text-[#1F1F1C] hover:bg-[#E8DED2]/60 transition-colors cursor-pointer"
                  >
                    <span>تفاصيل إضافية اختيارية (المنطقة أو القبيلة)</span>
                    {showOptionalDetails ? (
                      <ChevronUp
                        className="w-3.5 h-3.5 text-[#D97757]"
                        aria-hidden="true"
                      />
                    ) : (
                      <ChevronDown
                        className="w-3.5 h-3.5 text-[#D97757]"
                        aria-hidden="true"
                      />
                    )}
                  </button>

                  <AnimatePresence initial={false}>
                    {showOptionalDetails && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.15 }}
                        className="px-3.5 pb-3.5 pt-2.5 border-t border-[#D8C7B2]/70 space-y-2.5"
                      >
                        <div>
                          <label
                            htmlFor="input-origin-region"
                            className="block text-[11px] font-bold text-[#1F1F1C] mb-1"
                          >
                            أصل العائلة / المنطقة
                          </label>
                          <input
                            id="input-origin-region"
                            type="text"
                            value={form.originRegion || ''}
                            onChange={(e) =>
                              handleFieldChange('originRegion', e.target.value)
                            }
                            placeholder="الموطن الأصلي لعائلتك قد يختلف عن دولة إقامتك"
                            className="w-full h-9 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 text-xs text-[#1F1F1C] placeholder:text-[#1F1F1C]/40 focus:outline-none focus:bg-[#FDFBF7] focus:border-[#D97757]"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label
                              htmlFor="input-tribe-name"
                              className="block text-[11px] font-bold text-[#1F1F1C] mb-1"
                            >
                              القبيلة
                            </label>
                            <input
                              id="input-tribe-name"
                              type="text"
                              value={form.tribeName}
                              onChange={(e) =>
                                handleFieldChange('tribeName', e.target.value)
                              }
                              className="w-full h-9 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 text-xs text-[#1F1F1C] focus:outline-none focus:bg-[#FDFBF7] focus:border-[#D97757]"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="input-branch-name"
                              className="block text-[11px] font-bold text-[#1F1F1C] mb-1"
                            >
                              الفرع / الفخذ
                            </label>
                            <input
                              id="input-branch-name"
                              type="text"
                              value={form.branchName}
                              onChange={(e) =>
                                handleFieldChange('branchName', e.target.value)
                              }
                              className="w-full h-9 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 text-xs text-[#1F1F1C] focus:outline-none focus:bg-[#FDFBF7] focus:border-[#D97757]"
                            />
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Mandatory Terms & Privacy Consent */}
                <div className="space-y-1">
                  <label
                    className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 cursor-pointer select-none ${
                      validationErrors.agreedToTerms
                        ? 'bg-[#FFF8F7] border-[#C8372D]'
                        : 'bg-[#F5F1E8] border-[#D8C7B2]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(form.agreedToTerms)}
                      onChange={(e) =>
                        handleFieldChange('agreedToTerms', e.target.checked)
                      }
                      className="mt-0.5 w-4 h-4 rounded accent-[#D97757] shrink-0 cursor-pointer"
                    />
                    <span className="text-[11px] leading-relaxed text-[#1F1F1C]/85">
                      أوافق على{' '}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setActiveLegalModal('terms');
                        }}
                        className="font-display font-bold text-[#D97757] underline underline-offset-2 hover:text-[#C46546] cursor-pointer"
                      >
                        شروط الاستخدام
                      </button>{' '}
                      و
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setActiveLegalModal('privacy');
                        }}
                        className="font-display font-bold text-[#D97757] underline underline-offset-2 hover:text-[#C46546] cursor-pointer"
                      >
                        سياسة الخصوصية
                      </button>{' '}
                      و
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setActiveLegalModal('contract');
                        }}
                        className="font-display font-bold text-[#D97757] underline underline-offset-2 hover:text-[#C46546] cursor-pointer"
                      >
                        عقد تقديم الخدمة
                      </button>
                      .
                    </span>
                  </label>
                  {validationErrors.agreedToTerms && (
                    <p className="text-[11px] text-[#C8372D] font-semibold">
                      {validationErrors.agreedToTerms}
                    </p>
                  )}
                </div>

                {validationErrors.general && (
                  <div
                    role="alert"
                    className="rounded-xl bg-[#E8DED2] border border-[#D97757] px-3 py-2 text-[11.5px] font-bold text-[#1F1F1C]"
                  >
                    {validationErrors.general}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmittingFreeSignup || isSearching}
                  className="w-full min-h-[48px] py-3 px-4 rounded-2xl bg-[#D97757] hover:bg-[#C46546] disabled:opacity-70 text-[#F5F1E8] font-display font-extrabold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
                >
                  {isSubmittingFreeSignup || isSearching ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري بدء رحلتك...</span>
                    </>
                  ) : (
                    <span>ابدأ رحلتي</span>
                  )}
                </button>
              </form>

              <div className="flex items-center gap-3">
                <div className="flex-1 h-px bg-[#D8C7B2]" />
                <span className="text-[11px] font-medium text-[#1F1F1C]/55">
                  أو
                </span>
                <div className="flex-1 h-px bg-[#D8C7B2]" />
              </div>

              <button
                type="button"
                onClick={handleGoogleQuickStart}
                disabled={isGoogleLoading || isSubmittingFreeSignup}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] font-display font-bold text-xs sm:text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                {isGoogleLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#D97757]" />
                ) : (
                  <svg
                    className="w-4 h-4 shrink-0"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      fill="#D97757"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                    />
                    <path
                      fill="#D97757"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
                    />
                    <path
                      fill="#D8C7B2"
                      d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.98 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
                    />
                    <path
                      fill="#D97757"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                    />
                  </svg>
                )}
                <span>المتابعة السريعة بحساب Google</span>
              </button>

              <div className="pt-2 border-t border-[#D8C7B2]/70 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setStartJourneyModalOpen(false);
                    onOpenLogin();
                  }}
                  className="text-xs font-display font-bold text-[#D97757] hover:underline cursor-pointer"
                >
                  لديك حساب بالفعل؟ تسجيل الدخول الآن
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <TermsAndPrivacyModal
        isOpen={Boolean(activeLegalModal)}
        documentType={activeLegalModal || 'terms'}
        onClose={() => setActiveLegalModal(null)}
        onAgree={() => handleFieldChange('agreedToTerms', true)}
      />
    </div>
  );
};