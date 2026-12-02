import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Compass,
  Crown,
  ExternalLink,
  FileSearch,
  History,
  Loader2,
  MapPin,
  Plus,
  ScrollText,
  Sparkles,
} from 'lucide-react';
import { UnifiedWorkspaceHeader } from './UnifiedWorkspaceHeader';
import { JUTHORI_SERVICE_ICONS } from '../config/serviceIcons';
import type { UpgradePromptRequest } from './UpgradeToPremiumModal';
import {
  AccountLegalType,
  DashboardAccessCapabilities,
  DashboardTab,
  KashafiDiscoveryCategory,
  KashafiDiscoveryClue,
  KashafiDiscoveryClueType,
  LineageSearchResult,
} from '../types/juthori';
import {
  appendKashafiDiscoveryClue,
  canonicalCustomerEmailUid,
  fetchKashafiDiscoveryClues,
} from '../services/firestoreService';
import {
  KashafiItemRecord,
  fetchCustomerKashafiItems,
  markKashafiItemRead,
} from '../services/kashafiService';
import { auth } from '../services/firebase';

interface KashafiHubViewProps {
  result: LineageSearchResult;
  accountType: AccountLegalType;
  caps: DashboardAccessCapabilities;
  walletBalance: number;
  userId?: string;
  userEmail: string;
  userPhone?: string;
  onNavigateTab: (tab: DashboardTab) => void;
  onOpenWalletDrawer: () => void;
  onUpgradeAnnualVip: () => void;
  onRequirePremiumAction?: (req: UpgradePromptRequest) => void;
  onWalletBalanceUpdated?: (nextBalance: number) => void;
  onLogActivity: (action: string, detail: string) => void;
  onAdoptResolvedLineage?: (enrichedResult: LineageSearchResult) => void;
  onTicketsStatusChange?: (status: {
    hasAnyTicket: boolean;
    hasResearcherReplyWaiting: boolean;
  }) => void;
  onKashafiUnreadCountChange?: (count: number) => void;
}

const CLUE_OPTIONS: Array<{
  type: KashafiDiscoveryClueType;
  labelAr: string;
  promptAr: string;
}> = [
  {
    type: 'old_epithet',
    labelAr: 'لقب أو اسم قديم عُرفت به العائلة',
    promptAr: 'اكتب اللقب أو الشهرة القديمة المتداولة في الأسرة أو لدى الأجداد',
  },
  {
    type: 'migration_town',
    labelAr: 'بلدة قديمة أو محطة هجرة سابقة',
    promptAr: 'اذكر اسم البلدة أو القرية أو الحاضرة التي قدمت منها الأسرة سابقاً',
  },
  {
    type: 'oral_tradition',
    labelAr: 'رواية شفهية أو اسم علم قديم في الأسرة',
    promptAr: 'شارك أي رواية محفوظة أو اسم جدٍّ أو عالم أو شخصية بارزة في ذاكرة العائلة',
  },
];

interface ContextualHeritageReading {
  realmLabel: string;
  headline: string;
  narrative: string;
  sourceTraditions: string[];
}

function buildContextualHeritageInsight(
  result: LineageSearchResult
): ContextualHeritageReading {
  const rawGeo = [
    result.originRegion,
    result.originCountry,
    result.rootTribeName,
    result.rootBranchName,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  const familyTitle = result.familyName || 'العائلة';

  if (
    /نجد|الرياض|القصيم|سدير|الوشم|حائل|العارض|الزلفي|شقراء|بريدة|عنيزة|الأفلاج|الخرج|الدواسر/.test(
      rawGeo
    )
  ) {
    return {
      realmLabel: 'المجال التاريخي: نجد ووسط الجزيرة العربية',
      headline: `ذاكرة الأسر والحواضر النجدية ومصادرها التاريخية`,
      narrative: `تتميز الأسر المنتسبة إلى حواضر وبلدات نجد ووسط الجزيرة بحضور لافت في حوليّات المؤرخين النجديين، ووثائق الأوقاف والوصايا، وسجلات القضاة والرحّالة. وغالباً ما ترتبط خيوط البحث في هذا المجال بالبلدة الأولى التي استقر فيها الجد الجامع، وبالتحالفات أو الجوار التاريخي بين الأسر المتحضّرة وأصولها القبلية.`,
      sourceTraditions: [
        'حوليّات مؤرخي نجد (ابن بشر، ابن عيسى، الفاخري)',
        'معاجم الأسر المتحضرة والأنساب النجدية',
        'صكوك الأوقاف والمبايعات والوثائق المحلية',
      ],
    };
  }

  if (
    /الحجاز|مكة|المدينة|جدة|الطائف|ينبع|رابغ|الليث|القنفذة/.test(rawGeo)
  ) {
    return {
      realmLabel: 'المجال التاريخي: الحجاز والحرمين الشريفين',
      headline: `سجلات الحجاز والأسر العلمية والبيوتات العريقة`,
      narrative: `يُعدّ الحجاز من أغنى الأقاليم العربية بالسجلات التوثيقية المتصلة عبر القرون، حيث حفظت كتب تراجم علماء مكة والمدينة، ودفاتر المحاكم الشرعية، وسجلات الأوقاف والبيوتات التجارية ذكراً دقيقاً للأسر المستوطنة والوافدة. وتبرز أهمية الألقاب العلمية أو المهنية والمحلات القديمة في تتبع امتداد عائلة ${familyTitle}.`,
      sourceTraditions: [
        'كتب تراجم علماء وأعيان مكة والمدينة',
        'سجلات الأوقاف الحجازية والمشجرات الموثقة',
        'مدوّنات الرحّالة وكتب البيوتات الحجازية',
      ],
    };
  }

  if (
    /عسير|أبها|جازان|نجران|الباحة|بيشة|تهامة|اليمن|حضرموت|صنعاء|تعز|عدن|الجنوب/.test(
      rawGeo
    )
  ) {
    return {
      realmLabel: 'المجال التاريخي: جنوب الجزيرة العربية واليمن',
      headline: `موسوعات الأنساب اليمانية والوثائق القبلية الجنوبية`,
      narrative: `تستند أنساب أسر جنوب الجزيرة وعسير وتهامة واليمن إلى تقليد عريق في تدوين البطون والمخاليف والوديان، بدءاً من مصنفات الهمداني وكتب التراجم اليمنية، وصولاً إلى الوثائق المحلية والمشجرات العائلية المحفوظة في القرى والحصون. وتشكّل أسماء الأودية والقرى القديمة مفتاحاً رئيسياً لتمييز الفروع المتشابهة.`,
      sourceTraditions: [
        'موسوعات الأنساب والبلدان (الإكليل وصفة جزيرة العرب)',
        'كتب التراجم والبيوتات العلمية في عسير وتهامة وحضرموت',
        'الوثائق القبلية والمواثيق المحلية القديمة',
      ],
    };
  }

  if (
    /الخليج|الكويت|البحرين|قطر|الإمارات|عمان|الأحساء|القطيف|الشرقية|الدمام|دبي|أبوظبي|مسقط/.test(
      rawGeo
    )
  ) {
    return {
      realmLabel: 'المجال التاريخي: الخليج العربي والأحساء وعُمان',
      headline: `تاريخ الحواضر الخليجية وهجرات الساحل والداخل`,
      narrative: `تجمع أسر الخليج العربي والأحساء وعُمان بين الامتداد القبلي العريق والنشاط البحري والتجاري والعلمي بين الموانئ والواحات. وتعتمد مصادر التوثيق في هذا المجال على دفاتر النواخذة والأسر التجارية، ووثائق الأحساء والبحرين وعُمان، وسجلات الهجرات المتبادلة بين نجد والساحل الشرقي.`,
      sourceTraditions: [
        'تواريخ الخليج العربي وسجلات الأسر والحواضر الساحلية',
        'كتب التراجم والأدب في الأحساء والبحرين وعُمان',
        'وثائق الأوقاف والمراسلات التجارية التاريخية',
      ],
    };
  }

  if (
    /الشام|سوريا|دمشق|حلب|حمص|حماة|الأردن|عمان|السلط|الكرك|فلسطين|القدس|نابلس|الخليل|غزة|لبنان|بيروت|طرابلس/.test(
      rawGeo
    )
  ) {
    return {
      realmLabel: 'المجال التاريخي: بلاد الشام وحواضرها',
      headline: `سجلات المحاكم الشرعية ومعاجم الأسر الشامية`,
      narrative: `تحتفظ بلاد الشام بأحد أقدم وأدق الأرشيفات الوثائقية للأسر والعائلات، من خلال سجلات المحاكم الشرعية في دمشق وحلب والقدس ونابلس وطرابلس، ومعاجم الأسر والعشائر الشامية والأردنية والفلسطينية. وغالباً ما يكشف اسم المحلّة القديمة أو اللقب الأسري الأول عن صلة مباشرة بجذور الأسرة وتنقلاتها.`,
      sourceTraditions: [
        'سجلات المحاكم الشرعية ودفاتر الأوقاف الشامية',
        'كتب تراجم الأعيان والعلماء ومعاجم العشائر',
        'المدونات البلدانية وتواريخ المدن الشامية',
      ],
    };
  }

  if (/العراق|بغداد|البصرة|الموصل|النجف|كربلاء|الأنبار|ديالى|بابل/.test(rawGeo)) {
    return {
      realmLabel: 'المجال التاريخي: بلاد الرافدين والعراق',
      headline: `موسوعات عشائر العراق والبيوتات البغدادية والموصلية`,
      narrative: `تُوثّق أنساب الأسر العراقية عبر تلاقي مدرستين عريقتين: موسوعات العشائر والبطون العربية الممتدة في الفرات ودجلة والبادية، وكتب البيوتات العلمية والأدبية في بغداد والموصل والبصرة. وتفيد معرفة المحلّة أو العشيرة الأم واللقب القديم في ربط السجل الأسري بالمصادر التاريخية.`,
      sourceTraditions: [
        'موسوعات عشائر العراق وكتب الأنساب المعتمدة',
        'كتب تراجم البيوتات العلمية في بغداد والموصل والبصرة',
        'السجلات الشرعية ووثائق الأوقاف التاريخية',
      ],
    };
  }

  if (/مصر|القاهرة|الإسكندرية|الصعيد|الدلتا|الشرقية|أسيوط|سوهاج|المنيا|قنا|الجيزة|الفيوم/.test(rawGeo)) {
    return {
      realmLabel: 'المجال التاريخي: مصر وحواضرها وأقاليمها',
      headline: `سجلات القبائل العربية والبيوتات المصرية العريقة`,
      narrative: `تزخر المصادر المصرية بتوثيق واسع للقبائل العربية التي استقرت في الدلتا والصعيد والفيوم، إلى جانب خطط المدن وكتب التراجم ودفاتر الالتزام والأوقاف. وتُعدّ القرية أو المركز القديم والجد الجامع من أهم المفاتيح التي تقود إلى الإشارات التاريخية لعائلة ${familyTitle}.`,
      sourceTraditions: [
        'كتب الخطط التوفيقية وتواريخ الأقاليم والقرى المصرية',
        'مصنفات القبائل العربية في مصر والصعيد والدلتا',
        'كتب التراجم وسجلات الأوقاف والمحاكم الشرعية',
      ],
    };
  }

  if (/المغرب|الجزائر|تونس|ليبيا|موريتانيا|السودان|فاس|مراكش|القيروان|طرابلس|الخرطوم/.test(rawGeo)) {
    return {
      realmLabel: 'المجال التاريخي: المغرب العربي ووادي النيل',
      headline: `تراث التقييدات النسبية وكتب التراجم المغاربية`,
      narrative: `تشتهر حواضر وبوادي المغرب العربي وليبيا وموريتانيا والسودان بعناية فائقة بتقييد الأنساب والبيوتات في كتب التراجم والطبقات، وتقاييد الزوايا والقبائل والرحلات الحجّية. وتساعد أسماء المدن العتيقة والألقاب الأسرية القديمة في تتبع امتداد عائلة ${familyTitle} عبر المصادر الموثقة.`,
      sourceTraditions: [
        'كتب الطبقات والتراجم وتقاييد البيوتات والزوايا',
        'معاجم القبائل والحواضر في المغرب العربي والسودان',
        'كتب الرحلات الحجّية والوثائق العدلية التاريخية',
      ],
    };
  }

  return {
    realmLabel: 'المجال التاريخي: التراث العربي والإسلامي العام',
    headline: `كيف توثّق المصادر التاريخية ذاكرة الأسر والبيوتات`,
    narrative: `تتوزع الإشارات التاريخية للأسر العربية بين كتب الأنساب الكلاسيكية، ومعاجم البلدان والتراجم، ووثائق الأوقاف والمحاكم الشرعية، والمشجرات العائلية المتوارثة. وكلما توفّرت خيوط أدق حول الموطن الأول أو اللقب القديم لعائلة ${familyTitle}، اتسعت دائرة التقاطعات الموثقة في الفهارس التاريخية.`,
    sourceTraditions: [
      'أمهات كتب الأنساب ومعاجم القبائل والأسر العربية',
      'كتب التراجم والأعيان والمدونات البلدانية',
      'الوثائق الأرشيفية وسجلات الأوقاف والمشجرات الموثقة',
    ],
  };
}

function getReadableCategoryBadge(category: KashafiDiscoveryCategory): string {
  switch (category) {
    case 'sources':
      return 'مرجع تاريخي';
    case 'documents':
      return 'وثيقة أرشيفية';
    case 'stories':
      return 'سيرة وتاريخ';
    case 'ongoing':
      return 'إضاءة بحثية';
    default:
      return 'مرجع تاريخي';
  }
}

function getCategoryIcon(category: KashafiDiscoveryCategory) {
  switch (category) {
    case 'sources':
      return BookOpen;
    case 'documents':
      return FileSearch;
    case 'stories':
      return History;
    case 'ongoing':
    default:
      return ScrollText;
  }
}

export const KashafiHubView: React.FC<KashafiHubViewProps> = ({
  result,
  caps,
  userId,
  userEmail,
  onUpgradeAnnualVip,
  onRequirePremiumAction,
  onLogActivity,
  onKashafiUnreadCountChange,
}) => {
  const resolvedUid =
    userId ||
    auth.currentUser?.uid ||
    canonicalCustomerEmailUid(userEmail) ||
    `usr_${userEmail.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

  const [kashafiItems, setKashafiItems] = useState<KashafiItemRecord[]>([]);
  const [isLoadingItems, setIsLoadingItems] = useState(true);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<
    'all' | KashafiDiscoveryCategory
  >('all');

  // Interactive Discovery Clues Booster state
  const [savedClues, setSavedClues] = useState<KashafiDiscoveryClue[]>([]);
  const [activeClueType, setActiveClueType] =
    useState<KashafiDiscoveryClueType>('old_epithet');
  const [clueInput, setClueInput] = useState('');
  const [isSavingClue, setIsSavingClue] = useState(false);
  const [clueSuccessMessage, setClueSuccessMessage] = useState<string | null>(
    null
  );

  const familyName = result.familyName || 'عائلتك';

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setIsLoadingItems(true);
      try {
        const [itemsRes, cluesRes] = await Promise.allSettled([
          fetchCustomerKashafiItems(resolvedUid, userEmail),
          fetchKashafiDiscoveryClues(resolvedUid, userEmail),
        ]);
        if (cancelled) return;

        if (itemsRes.status === 'fulfilled') {
          setKashafiItems(itemsRes.value);
          const unread = itemsRes.value.filter((i) => !i.isRead).length;
          onKashafiUnreadCountChange?.(unread);
        }
        if (cluesRes.status === 'fulfilled') {
          setSavedClues(cluesRes.value);
        }
      } finally {
        if (!cancelled) setIsLoadingItems(false);
      }
    };
    loadData();
    return () => {
      cancelled = true;
    };
  }, [resolvedUid, userEmail]);

  const handleOpenPremiumUpgrade = () => {
    if (onRequirePremiumAction) {
      onRequirePremiumAction({
        feature: 'kashafi',
        requiredTier: 'premium',
        title: `افتح كشّافي لعائلة «${familyName}»`,
        description:
          'شجرتك تحفظ الأسماء، وكشّافي يكشف القصة والتاريخ والمصادر والوثائق الموثقة ما وراء الأسماء.',
      });
    } else {
      onUpgradeAnnualVip();
    }
  };

  const handleToggleItemExpand = async (item: KashafiItemRecord) => {
    const willOpen = expandedItemId !== item.id;
    setExpandedItemId(willOpen ? item.id : null);
    if (willOpen && !item.isRead) {
      setKashafiItems((prev) => {
        const next = prev.map((it) =>
          it.id === item.id ? { ...it, isRead: true } : it
        );
        onKashafiUnreadCountChange?.(next.filter((i) => !i.isRead).length);
        return next;
      });
      await markKashafiItemRead(item.id).catch(() => {});
    }
  };

  const handleSaveDiscoveryClue = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = clueInput.trim();
    if (!cleaned || isSavingClue) return;

    const option =
      CLUE_OPTIONS.find((opt) => opt.type === activeClueType) || CLUE_OPTIONS[0];
    setIsSavingClue(true);
    setClueSuccessMessage(null);
    try {
      const { allClues } = await appendKashafiDiscoveryClue({
        userId: resolvedUid,
        userEmail,
        result,
        clueType: option.type,
        clueTypeLabelAr: option.labelAr,
        content: cleaned,
      });
      setSavedClues(allClues);
      setClueInput('');
      setClueSuccessMessage('✓ أُضيف خيط الرصد إلى ملف عائلتك البحثي');
      onLogActivity(
        'إضافة خيط رصد في كشّافي',
        `${option.labelAr}: ${cleaned.slice(0, 80)}`
      );
    } finally {
      setIsSavingClue(false);
    }
  };

  const showCategoryFilters = kashafiItems.length > 3;

  const filteredItems = useMemo(() => {
    if (!showCategoryFilters || selectedCategory === 'all') {
      return kashafiItems;
    }
    return kashafiItems.filter(
      (item) => (item.discoveryCategory || 'sources') === selectedCategory
    );
  }, [kashafiItems, selectedCategory, showCategoryFilters]);

  const contextualInsight = useMemo(
    () => buildContextualHeritageInsight(result),
    [
      result.familyName,
      result.originRegion,
      result.originCountry,
      result.rootTribeName,
      result.rootBranchName,
    ]
  );

  // Active live monitoring keys pulled directly from user profile & lineage result
  const activeMonitoringKeys = useMemo(() => {
    const keys: Array<{ label: string; value: string }> = [
      { label: 'لقب العائلة', value: familyName },
    ];
    const originParts = [result.originRegion, result.originCountry]
      .map((s) => (s || '').trim())
      .filter((s) => s && s !== 'غير محدد' && s !== '—');
    if (originParts.length > 0) {
      keys.push({
        label: 'الأصل الجغرافي',
        value: originParts.join(' · '),
      });
    }
    const tribalParts = [result.rootBranchName, result.rootTribeName]
      .map((s) => (s || '').trim())
      .filter((s) => s && s !== 'غير محدد' && s !== '—');
    if (tribalParts.length > 0) {
      keys.push({
        label: 'القبيلة / الفرع',
        value: tribalParts.join(' — '),
      });
    }
    keys.push({
      label: 'حالة الاتصال النسبي',
      value:
        result.matched && result.lineageConfirmationStatus !== 'disputed_by_user'
          ? 'اتصال موثّق في عمود النسب'
          : 'قيد الرصد والتوثيق المستمر',
    });
    return keys;
  }, [
    familyName,
    result.originRegion,
    result.originCountry,
    result.rootBranchName,
    result.rootTribeName,
    result.matched,
    result.lineageConfirmationStatus,
  ]);

  const activeClueOption =
    CLUE_OPTIONS.find((opt) => opt.type === activeClueType) || CLUE_OPTIONS[0];

  const renderDiscoveryCluesBooster = (compact = false) => (
    <section
      data-testid="kashafi-clues-booster-card"
      className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-5 sm:p-6 space-y-5 shadow-2xs"
    >
      <div className="space-y-1.5">
        <div className="inline-flex items-center gap-2 text-xs font-display font-bold text-[#D97757]">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>عزّز خيوط الاكتشاف لعائلتك</span>
        </div>
        <h3 className="text-base sm:text-lg font-display font-bold text-[#1F1F1C]">
          كل تفصيلة صغيرة تعرفها عن ماضي عائلتك قد تفتح خيطاً جديداً في المصادر التاريخية:
        </h3>
        {!compact && (
          <p className="text-xs sm:text-sm text-[#1F1F1C]/70 leading-relaxed">
            أضف أي لقب سابق، أو بلدة قديمة، أو رواية متوارثة لتحفظ مباشرةً في ملف عائلة {familyName} البحثي وتوسّع نطاق الرصد التاريخي.
          </p>
        )}
      </div>

      {/* 3 Optional Clue Type Selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {CLUE_OPTIONS.map((opt) => {
          const isSelected = activeClueType === opt.type;
          return (
            <button
              key={opt.type}
              type="button"
              onClick={() => {
                setActiveClueType(opt.type);
                setClueSuccessMessage(null);
              }}
              className={`text-right rounded-xl px-3.5 py-3 border text-xs font-display font-bold transition-all cursor-pointer ${
                isSelected
                  ? 'bg-[#F5F1E8] border-[#D97757] text-[#1F1F1C] shadow-2xs'
                  : 'bg-[#FDFBF7] border-[#D8C7B2]/80 text-[#1F1F1C]/75 hover:border-[#D97757]/50 hover:bg-[#F5F1E8]/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span>{opt.labelAr}</span>
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isSelected ? 'bg-[#D97757]' : 'bg-[#D8C7B2]'
                  }`}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Lightweight One-Click Save Form */}
      <form onSubmit={handleSaveDiscoveryClue} className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={clueInput}
            onChange={(e) => {
              setClueInput(e.target.value);
              if (clueSuccessMessage) setClueSuccessMessage(null);
            }}
            placeholder={activeClueOption.promptAr}
            className="flex-1 rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] focus:border-[#D97757] focus:outline-none px-4 py-3 text-sm text-[#1F1F1C] placeholder:text-[#1F1F1C]/40 transition-colors"
          />
          <button
            type="submit"
            disabled={!clueInput.trim() || isSavingClue}
            className="px-5 py-3 rounded-xl bg-[#D97757] hover:bg-[#c56747] disabled:opacity-50 text-[#F5F1E8] text-xs sm:text-sm font-display font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0 shadow-xs"
          >
            {isSavingClue ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            <span>حفظ خيط الرصد</span>
          </button>
        </div>

        {clueSuccessMessage && (
          <div
            data-testid="kashafi-clue-saved-banner"
            className="rounded-xl bg-[#F5F1E8] border border-[#D97757]/45 px-4 py-2.5 text-xs sm:text-sm font-display font-bold text-[#D97757] flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{clueSuccessMessage}</span>
          </div>
        )}
      </form>

      {/* Saved Clues Quiet Ledger */}
      {savedClues.length > 0 && (
        <div className="pt-4 border-t border-[#E8DED2] space-y-2.5">
          <div className="text-xs font-display font-bold text-[#1F1F1C]/75">
            خيوط الرصد المحفوظة في ملف عائلتك ({savedClues.length}):
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {savedClues.map((clue) => (
              <div
                key={clue.id}
                className="rounded-xl bg-[#FDFBF7] border border-[#E8DED2] px-3.5 py-2.5 flex items-start justify-between gap-3"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="text-[11px] font-display font-bold text-[#D97757]">
                    {clue.clueTypeLabelAr}
                  </div>
                  <p className="text-xs text-[#1F1F1C] leading-relaxed break-words">
                    {clue.content}
                  </p>
                </div>
                <span className="text-[10px] text-[#1F1F1C]/50 font-mono shrink-0 mt-0.5">
                  {clue.createdAt
                    ? new Date(clue.createdAt).toLocaleDateString('ar-SA')
                    : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );

  return (
    <div
      data-testid="kashafi-hub-view"
      className="w-full max-w-6xl mx-auto space-y-6 pb-8 text-[#1F1F1C]"
    >
      {/* Clean Authoritative Header — No asterisk, no ticket/chat clutter */}
      <UnifiedWorkspaceHeader
        icon={<JUTHORI_SERVICE_ICONS.kashafi className="w-5 h-5" />}
        title={`كشّافي — ما وراء شجرة عائلة ${familyName}`}
        metaItems={[
          'سجل الاكتشافات التاريخية والوثائق والسير الموثقة الخاصة بعائلتك',
        ]}
      />

      {/* =====================================================================
          VIEW 1: NON-PREMIUM USERS (Free & Basic) — Single Focused Museum Showcase
         ===================================================================== */}
      {!caps.canUseKashafi ? (
        <section
          data-testid="kashafi-non-premium-showcase"
          className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] overflow-hidden shadow-xs"
        >
          {/* Warm terracotta top hairline */}
          <div
            className="h-[3px] w-full bg-gradient-to-l from-[#D97757] via-[#D97757]/55 to-transparent"
            aria-hidden="true"
          />

          <div className="p-6 sm:p-9 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Editorial Narrative & Single CTA */}
            <div className="lg:col-span-6 space-y-5">
              <div className="inline-flex items-center gap-2 text-xs font-display font-bold text-[#D97757]">
                <Compass className="w-4 h-4 shrink-0" />
                <span>مرصد الاكتشافات التاريخية الموثّقة</span>
              </div>

              <h2 className="text-xl sm:text-2xl font-display font-bold text-[#1F1F1C] leading-snug">
                شجرتك تحفظ الأسماء، وكشّافي يكشف القصة والتاريخ والمصادر ما وراء الأسماء
              </h2>

              <p className="text-sm text-[#1F1F1C]/75 leading-relaxed">
                عند ترقيتك إلى الباقة المميزة، تدخل عائلة{' '}
                <strong className="text-[#1F1F1C]">{familyName}</strong> دائرة الرصد التاريخي المستمر في كتب الأنساب والوثائق الأرشيفية والسير التراثية، وتصلك كل إضاءة موثّقة في سجلّك الخاص.
              </p>

              {/* Quiet Unboxed Editorial Pillars */}
              <div className="grid grid-cols-3 gap-3 pt-1 border-t border-[#E8DED2]">
                <div className="pt-3 space-y-1">
                  <div className="text-xs font-display font-bold text-[#1F1F1C]">
                    مراجع تاريخية
                  </div>
                  <div className="text-[11px] text-[#1F1F1C]/65">
                    كتب أنساب وتراجم معتمدة
                  </div>
                </div>
                <div className="pt-3 space-y-1">
                  <div className="text-xs font-display font-bold text-[#1F1F1C]">
                    وثائق أرشيفية
                  </div>
                  <div className="text-[11px] text-[#1F1F1C]/65">
                    صكوك وأوقاف ومخطوطات
                  </div>
                </div>
                <div className="pt-3 space-y-1">
                  <div className="text-xs font-display font-bold text-[#1F1F1C]">
                    سير وقصص
                  </div>
                  <div className="text-[11px] text-[#1F1F1C]/65">
                    أعلام ومحطات تاريخية
                  </div>
                </div>
              </div>

              <div className="pt-2 space-y-2.5">
                <button
                  type="button"
                  data-testid="kashafi-upgrade-cta-btn"
                  onClick={handleOpenPremiumUpgrade}
                  className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-[#D97757] hover:bg-[#c56747] text-[#F5F1E8] text-sm font-display font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
                >
                  <Crown className="w-4 h-4 shrink-0" />
                  <span>✦ الترقية إلى الباقة المميزة وفتح كشّافي</span>
                </button>

                {caps.subscriptionPlan === 'basic' && (
                  <p className="text-xs text-[#1F1F1C]/65 leading-relaxed">
                    باقتك الحالية هي الباقة الأساسية — يمكنك الترقية إلى الباقة المميزة لفتح «كشّافي» و«موقعي» معاً بسعة غير محدودة.
                  </p>
                )}
              </div>
            </div>

            {/* Museum Preview Card of a Sample Discovery with Warm Ivory Lower Fade/Blur */}
            <div className="lg:col-span-6">
              <div className="relative rounded-2xl bg-[#FDFBF7] border border-[#D8C7B2] p-5 sm:p-6 shadow-sm overflow-hidden">
                {/* Preview Top Label */}
                <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-[#E8DED2]">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-display font-bold text-[#D97757]">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>نموذج إضاءة موثّقة في كشّافي</span>
                  </span>
                  <span className="text-[11px] font-display font-semibold text-[#1F1F1C]/60">
                    مرجع تاريخي · وثيقة أرشيفية
                  </span>
                </div>

                {/* Clear Upper Part */}
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-[#D97757]">
                    مقتطف من معجم الأسر والتراجم التاريخية
                  </div>
                  <h3 className="text-base font-display font-bold text-[#1F1F1C] leading-snug">
                    ذكر الأسرة ومواطن استقرارها وأبرز أعلامها في القرن الثالث عشر الهجري
                  </h3>
                  <p className="text-xs sm:text-sm text-[#1F1F1C]/80 leading-relaxed">
                    «...وقد اشتُهرت هذه الأسرة الكريمة بالعلم والوثيقة، وحُفظ لها ذكرٌ صريح في حوليّات البلدة وسجلات الأوقاف القديمة، حيث تفرّعت منها بيوتات معروفة...»
                  </p>
                </div>

                {/* Softly Blurred Lower Half with Warm Ivory Editorial Mask */}
                <div className="relative mt-3 pt-3 border-t border-[#E8DED2]/70">
                  <div
                    aria-hidden="true"
                    className="space-y-2 select-none blur-[3px] opacity-65 pointer-events-none"
                  >
                    <p className="text-xs text-[#1F1F1C]/75 leading-relaxed">
                      المصدر المعتمد: كتاب الأنساب والتراجم المحقق — الجزء الثاني، صفحة ٢١٤، مع مقابلة نص الوثيقة الوقفية المؤرخة في عام ١٢٨٤ هـ ومطابقتها مع الفروع المتصلة.
                    </p>
                    <div className="flex items-center justify-between text-[11px] text-[#1F1F1C]/65 pt-1">
                      <span>التوثيق المرجعي: مراجع أولية متعددة</span>
                      <span>التصنيف: سيرة وتاريخ</span>
                    </div>
                  </div>

                  {/* Warm Ivory Gradient Veil (ZERO dark tones) */}
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#FDFBF7] via-[#FAF7F2]/85 to-transparent flex items-end justify-center pb-1"
                    aria-hidden="true"
                  >
                    <span className="text-[11px] font-display font-bold text-[#D97757] bg-[#F5F1E8] border border-[#D8C7B2] px-3 py-1 rounded-full">
                      محتوى خاص بمشتركي الباقة المميزة
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : isLoadingItems ? (
        <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-12 flex flex-col items-center justify-center gap-3 text-center">
          <Loader2 className="w-6 h-6 text-[#D97757] animate-spin" />
          <p className="text-sm font-display font-bold text-[#1F1F1C]/75">
            جارٍ استحضار سجل الاكتشافات التاريخية لعائلة {familyName}...
          </p>
        </div>
      ) : kashafiItems.length > 0 ? (
        /* =====================================================================
           VIEW 2A: PREMIUM USERS WITH VERIFIED DISCOVERIES — Unified Museum Feed
           ===================================================================== */
        <div className="space-y-6">
          <section
            data-testid="kashafi-unified-discovery-feed"
            className="space-y-4"
          >
            {/* Feed Header & Conditional Filter Bar (ONLY when > 3 items) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="text-lg font-display font-bold text-[#1F1F1C]">
                  سجل الاكتشافات والإضاءات الموثّقة
                </h2>
                <p className="text-xs text-[#1F1F1C]/65">
                  {kashafiItems.length} إضاءات واكتشافات تاريخية موثقة لعائلة {familyName}
                </p>
              </div>

              {showCategoryFilters && (
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { key: 'all', label: 'الكل' },
                      { key: 'sources', label: 'مرجع تاريخي' },
                      { key: 'documents', label: 'وثيقة أرشيفية' },
                      { key: 'stories', label: 'سيرة وتاريخ' },
                    ] as const
                  ).map((tab) => {
                    const active = selectedCategory === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setSelectedCategory(tab.key)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-display font-bold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#D97757] text-[#F5F1E8] border-[#D97757]'
                            : 'bg-[#FAF7F2] text-[#1F1F1C]/75 border-[#D8C7B2] hover:border-[#D97757]/60'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Museum Discovery Cards */}
            <div className="space-y-4">
              {filteredItems.map((item) => {
                const cat: KashafiDiscoveryCategory =
                  item.discoveryCategory || 'sources';
                const Icon = getCategoryIcon(cat);
                const isExpanded = expandedItemId === item.id;
                const displayDate = item.approvedAt || item.createdAt;
                const hasExpandableDetails = Boolean(
                  item.details ||
                    item.excerptQuote ||
                    item.deliverableUrl ||
                    item.documentImageUrl
                );

                return (
                  <article
                    key={item.id}
                    className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] hover:border-[#D97757]/70 p-5 sm:p-6 space-y-3.5 transition-all shadow-2xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E8DED2]">
                      <div className="inline-flex items-center gap-2">
                        <span className="w-7 h-7 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] text-[#D97757] flex items-center justify-center shrink-0">
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <span className="text-xs font-display font-bold text-[#D97757]">
                          {getReadableCategoryBadge(cat)}
                        </span>
                        {!item.isRead && (
                          <span className="text-[10px] font-display font-bold bg-[#D97757]/12 text-[#D97757] px-2 py-0.5 rounded-md">
                            جديد
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 text-[11px] text-[#1F1F1C]/60">
                        {item.sourceCitation && (
                          <span className="font-semibold text-[#1F1F1C]/75 truncate max-w-[260px]">
                            {item.sourceCitation}
                          </span>
                        )}
                        {displayDate && (
                          <span className="font-mono tabular-nums shrink-0">
                            {new Date(displayDate).toLocaleDateString('ar-SA')}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <h3 className="text-base sm:text-lg font-display font-bold text-[#1F1F1C] leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-sm text-[#1F1F1C]/80 leading-relaxed whitespace-pre-line">
                        {item.summary}
                      </p>
                      {(item.bookAuthor ||
                        item.centuryOrYear ||
                        item.pageReference) && (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#1F1F1C]/65 pt-1">
                          {item.bookAuthor && (
                            <span>المؤلف: {item.bookAuthor}</span>
                          )}
                          {item.centuryOrYear && (
                            <span>الحقبة: {item.centuryOrYear}</span>
                          )}
                          {item.pageReference && (
                            <span>الموضع: {item.pageReference}</span>
                          )}
                        </div>
                      )}
                    </div>

                    {isExpanded && hasExpandableDetails && (
                      <div className="rounded-xl bg-[#FDFBF7] border border-[#E8DED2] p-4 space-y-3 text-sm text-[#1F1F1C]/85 leading-relaxed">
                        {item.excerptQuote && (
                          <blockquote className="border-r-2 border-[#D97757] pr-3 text-[#1F1F1C] italic">
                            «{item.excerptQuote}»
                          </blockquote>
                        )}
                        {item.details && (
                          <p className="whitespace-pre-line">{item.details}</p>
                        )}
                        {item.documentImageUrl && (
                          <div className="pt-1">
                            <img
                              src={item.documentImageUrl}
                              alt={item.title}
                              className="max-h-72 rounded-xl border border-[#D8C7B2] object-contain bg-[#FAF7F2]"
                            />
                          </div>
                        )}
                        {item.deliverableUrl && (
                          <div className="pt-1">
                            <a
                              href={item.deliverableUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-display font-bold text-[#D97757] hover:underline"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>الاطلاع على المرجع أو الوثيقة</span>
                            </a>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                      {(item.approvedByName || item.authorName) && (
                        <span className="text-[11px] text-[#1F1F1C]/60">
                          توثيق: {item.approvedByName || item.authorName}
                        </span>
                      )}
                      {hasExpandableDetails && (
                        <button
                          type="button"
                          onClick={() => handleToggleItemExpand(item)}
                          className="text-xs font-display font-bold text-[#D97757] hover:text-[#1F1F1C] transition-colors cursor-pointer"
                        >
                          {isExpanded ? 'إخفاء التفاصيل' : 'قراءة النص الكامل والمصدر ←'}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Compact Clue Booster below active discoveries */}
          {renderDiscoveryCluesBooster(true)}
        </div>
      ) : (
        /* =====================================================================
           VIEW 2B: PREMIUM USERS WITH ZERO DISCOVERIES YET — 3 Harmonious Engaging Components
           ===================================================================== */
        <div
          data-testid="kashafi-premium-active-monitoring"
          className="space-y-6"
        >
          {/* 1. بطاقة «عائلتك في دائرة الرصد التاريخي المستمر» + مفاتيح الرصد النشطة */}
          <section className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] overflow-hidden shadow-2xs">
            <div
              className="h-[3px] w-full bg-gradient-to-l from-[#D97757] via-[#D97757]/55 to-transparent"
              aria-hidden="true"
            />
            <div className="p-5 sm:p-7 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-2 max-w-2xl">
                  <div className="inline-flex items-center gap-2 text-xs font-display font-bold text-[#D97757]">
                    <Compass className="w-4 h-4 shrink-0" />
                    <span>✦ الرصد التاريخي لعائلتك نشط</span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-display font-bold text-[#1F1F1C]">
                    عائلتك في دائرة الرصد التاريخي المستمر
                  </h2>
                  <p className="text-sm text-[#1F1F1C]/75 leading-relaxed">
                    ملف عائلة <strong className="text-[#1F1F1C]">{familyName}</strong> مدرج ضمن دائرة الرصد الدوري في فهارس الأنساب وكتب التراجم والوثائق التاريخية. وفور توثيق أي مرجع أو وثيقة أو سيرة تتصل بعائلتك، ستظهر هنا مباشرةً مع إشعار فوري في مساحتك.
                  </p>
                </div>
              </div>

              {/* Active Monitoring Keys Pulled Live from User Profile */}
              <div className="pt-4 border-t border-[#E8DED2] space-y-3">
                <div className="text-xs font-display font-bold text-[#1F1F1C]/75">
                  مفاتيح الرصد النشطة لعائلتك حالياً:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {activeMonitoringKeys.map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl bg-[#FDFBF7] border border-[#E8DED2] px-4 py-3 space-y-1"
                    >
                      <div className="text-[11px] font-semibold text-[#1F1F1C]/55">
                        {item.label}
                      </div>
                      <div className="text-xs sm:text-sm font-display font-bold text-[#1F1F1C] truncate">
                        {item.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* 2. بطاقة «إضاءة سياقية أولية عن المجال التاريخي لعائلتك» (Contextual Heritage Insight) */}
          <section
            data-testid="kashafi-contextual-heritage-insight"
            className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-5 sm:p-7 space-y-4 shadow-2xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#D8C7B2]/80">
              <div className="inline-flex items-center gap-2 text-xs font-display font-bold text-[#D97757]">
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>إضاءة سياقية أولية عن المجال التاريخي لعائلتك</span>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#1F1F1C]/70">
                <MapPin className="w-3.5 h-3.5 text-[#D97757]" />
                <span>{contextualInsight.realmLabel}</span>
              </span>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-base sm:text-lg font-display font-bold text-[#1F1F1C]">
                {contextualInsight.headline}
              </h3>
              <p className="text-sm text-[#1F1F1C]/80 leading-relaxed">
                {contextualInsight.narrative}
              </p>
            </div>

            <div className="pt-3 border-t border-[#D8C7B2]/65 space-y-2">
              <div className="text-xs font-display font-bold text-[#1F1F1C]/75">
                أبرز روافد التوثيق التاريخي في هذا المجال:
              </div>
              <ul className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {contextualInsight.sourceTraditions.map((tradition) => (
                  <li
                    key={tradition}
                    className="rounded-xl bg-[#FAF7F2] border border-[#E8DED2] px-3.5 py-2.5 text-xs text-[#1F1F1C]/80 leading-relaxed flex items-start gap-2"
                  >
                    <span className="text-[#D97757] font-bold shrink-0">✦</span>
                    <span>{tradition}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* 3. «عزّز خيوط الاكتشاف لعائلتك» (Interactive Discovery Clues Booster) */}
          {renderDiscoveryCluesBooster(false)}
        </div>
      )}

      {/* Calm, subtle methodological footnote at the bottom (no asterisk in header) */}
      <footer className="pt-2 text-center">
        <p className="text-[11px] text-[#1F1F1C]/55 leading-relaxed max-w-3xl mx-auto">
          ترتكز اكتشافات كشّافي على ما يتوفر من مصادر وكتب أنساب ووثائق تاريخية منشورة ومعتمدة في أرشيف جذوري، وتُحدّث تلقائياً فور توثيق أي إضاءة جديدة تخص العائلة.
        </p>
      </footer>
    </div>
  );
};
