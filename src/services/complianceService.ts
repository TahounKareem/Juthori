/**
 * Juthori Legal Compliance, Contracts Versioning, Staff NDA Gate & GDPR Cookie Engine
 * Backed by Firebase Firestore (`legal_documents`, `legal_document_versions`, `compliance_consent_logs`, `cookie_consent_logs`)
 * and Forensic HMAC Timestamps (`GET /api/v1/juthori/compliance/forensic-stamp?doc_hash=...`).
 */

import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Firestore,
  Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  db,
  mirrorAuth,
  mirrorDb,
  staffAuth,
  staffDb,
  OperationType,
} from './firebase';
import {
  fetchAllTeamMembersFromFirebase,
  fetchAllCustomerOrdersFromFirebase,
  TeamMemberRecord,
  CustomerOrderRecord,
} from './firestoreService';
import {
  JUTHORI_COMPLIANCE_FORENSIC_STAMP_URL,
  JUTHORI_COMPLIANCE_STAFF_FILES_URL,
  JUTHORI_COMPLIANCE_STAFF_FILES_UPLOAD_URL,
  fetchJuthoriWithTimeout,
  safeParseJsonResponse,
} from '../config/juthoriApiConfig';

// ============================================================================
// 1. TYPES & CANONICAL CONTRACT CODES
// ============================================================================

export type LegalDocumentCode =
  | 'TEAM_SERVICE_AGREEMENT'
  | 'TEAM_NDA_CONFIDENTIALITY'
  | 'TERMS_OF_USE'
  | 'PRIVACY_POLICY'
  | 'SUBSCRIPTION_MSA'
  | 'RESEARCH_SLA'
  | 'KEEPER_CHARTER'
  | 'POSTER_IP_LICENSE'
  | 'COOKIE_CMP';

export type LegalDocumentAudience = 'STAFF' | 'CLIENT';

export type LegalVersionUpgradeKind = 'INITIAL' | 'MINOR' | 'MAJOR';

export type ConsentCapturePoint =
  | 'STAFF_PORTAL_GATE'
  | 'ACCOUNT_REGISTRATION'
  | 'STRIPE_CHECKOUT'
  | 'RESEARCH_TICKET_SUBMISSION'
  | 'RECORD_KEEPER_CHARTER'
  | 'POSTER_EXPORT'
  | 'COOKIE_BANNER';

export interface LegalDocumentRecord {
  id: LegalDocumentCode;
  docCode: LegalDocumentCode;
  audience: LegalDocumentAudience;
  titleAr: string;
  subtitleAr?: string;
  currentVersion: string;
  currentHash: string;
  contentAr: string;
  changelogAr?: string;
  requiresReconsent: boolean;
  isMandatory: boolean;
  isActive: boolean;
  publishedByName: string;
  publishedByRole?: string;
  publishedAtUtc: string;
  updatedAtUtc: string;
}

export interface LegalDocumentVersionRecord {
  id: string;
  docCode: LegalDocumentCode;
  audience: LegalDocumentAudience;
  titleAr: string;
  version: string;
  upgradeKind: LegalVersionUpgradeKind;
  docHash: string;
  contentAr: string;
  changelogAr?: string;
  requiresReconsent: boolean;
  isCurrent: boolean;
  isArchived: boolean;
  publishedByName: string;
  publishedByRole?: string;
  publishedAtUtc: string;
}

export interface ComplianceConsentLogRecord {
  id: string;
  consentId: string;
  consentScope: 'CLIENT' | 'STAFF';
  userId: string;
  userFullName: string;
  userEmail: string;
  userPhone?: string;
  staffRole?: string;
  typedLegalSignature?: string;
  nationalOrEmployeeId?: string;
  docCode: LegalDocumentCode | string;
  docTitleAr: string;
  docVersion: string;
  docHash: string;
  capturePoint: ConsentCapturePoint | string;
  capturePointLabelAr?: string;
  consentStatementAr: string;
  stripeReferenceId?: string;
  orderReference?: string;
  ipAddress: string;
  ipCountry?: string;
  userAgent: string;
  forensicStampHmac?: string;
  forensicStampIssuer?: string;
  signedAtUtc: string;
  signedAtLocal?: string;
  visitorId?: string;
  attachedDocumentUrl?: string;
  attachedDocumentName?: string;
  attachedDocumentType?: string;
  attachedDocumentAddedAt?: string;
  attachedDocumentAddedBy?: string;
  status: 'SEALED' | 'SUPERSEDED';
}

export interface CookieConsentLogRecord {
  id: string;
  visitorId: string;
  userId?: string;
  userEmail?: string;
  userFullName?: string;
  necessary: boolean;
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
  choiceMode: 'ACCEPT_ALL' | 'NECESSARY_ONLY' | 'CUSTOM';
  policyVersion: string;
  docHash?: string;
  forensicStampHmac?: string;
  ipAddress?: string;
  ipCountry?: string;
  userAgent?: string;
  createdAtUtc: string;
  updatedAtUtc: string;
  linkedAtUtc?: string;
}

export interface ForensicStampResult {
  serverTimestampUtc: string;
  clientIp: string;
  ipCountry: string;
  hmacSignature: string;
  stampIssuer: string;
}

export interface ComplianceStaffFileRecord {
  id: string;
  fileId: string;
  memberKey: string;
  memberEmail: string;
  memberName?: string;
  originalName: string;
  mimeType: 'application/pdf' | 'image/png' | 'image/jpeg' | 'image/webp' | string;
  docType: string;
  sizeBytes?: number;
  contentUrl?: string;
  downloadUrl?: string;
  inlineDataUrl?: string;
  storageSource?: 'server' | 'firestore' | 'hybrid' | 'legacy';
  uploadedByName?: string;
  uploadedByRole?: string;
  uploadedAtUtc: string;
  legacyConsentDocId?: string;
}

export interface UnifiedComplianceStaffMember extends TeamMemberRecord {
  uid?: string;
  legacyAttachments?: ComplianceStaffFileRecord[];
}

export interface UnifiedComplianceCustomerRecord {
  userId: string;
  fullName: string;
  email: string;
  phone?: string;
  accountType?: string;
  createdAt?: string;
  source: 'users' | 'orders' | 'subscriptions' | 'consent_logs';
}

export const COMPLIANCE_SYNC_EVENT = 'juthori-compliance-sync';

const LOCAL_LEGAL_DOCS_KEY = 'juthori_compliance_legal_documents_v1';
const LOCAL_LEGAL_VERSIONS_KEY = 'juthori_compliance_legal_versions_v1';
const LOCAL_CONSENT_LOGS_KEY = 'juthori_compliance_consent_logs_v1';
const LOCAL_COOKIE_LOGS_KEY = 'juthori_compliance_cookie_logs_v1';
const LOCAL_STAFF_FILES_KEY = 'juthori_compliance_staff_files_v1';
const LOCAL_VISITOR_ID_KEY = 'juthori_gdpr_visitor_id_v1';
const LOCAL_COOKIE_PREFS_KEY = 'juthori_gdpr_cookie_prefs_v1';

// ============================================================================
// 2. RBAC GUARD — STRICTLY 3 AUTHORIZED ROLES ONLY
// ============================================================================

export function isComplianceAuthorizedRole(role?: string | null): boolean {
  const clean = String(role || '').trim().toLowerCase();
  if (!clean) return false;
  return (
    clean === 'المايسترو' ||
    clean === 'مدير عام' ||
    clean === 'المدير العام' ||
    clean === 'مدير الشئون القانونية' ||
    clean === 'مدير الشؤون القانونية' ||
    clean === 'legal_director' ||
    clean === 'maestro' ||
    clean === 'general_manager'
  );
}

/**
 * Only General Manager (`المدير العام` / `مدير عام` / `general_manager`) is exempt from
 * signing staff service & NDA agreements. Maestro (`المايسترو`) is NOT exempt.
 */
export function isExemptFromStaffSigning(role?: string | null): boolean {
  const clean = String(role || '').trim().toLowerCase();
  if (!clean) return false;
  return (
    clean === 'مدير عام' ||
    clean === 'المدير العام' ||
    clean === 'general_manager'
  );
}

export function isMaestroRole(role?: string | null): boolean {
  const clean = String(role || '').trim().toLowerCase();
  return clean === 'المايسترو' || clean === 'maestro';
}

export const STAFF_MANDATORY_DOC_CODES: LegalDocumentCode[] = [
  'TEAM_SERVICE_AGREEMENT',
  'TEAM_NDA_CONFIDENTIALITY',
];

export const CAPTURE_POINT_LABELS_AR: Record<string, string> = {
  STAFF_PORTAL_GATE: 'بوابة توقيع الفريق والباحثين',
  ACCOUNT_REGISTRATION: 'التسجيل وإنشاء الحساب',
  STRIPE_CHECKOUT: 'بوابة الدفع Stripe',
  RESEARCH_TICKET_SUBMISSION: 'تكليف بحث نسبي',
  RECORD_KEEPER_CHARTER: 'ميثاق أمين السجل',
  POSTER_EXPORT: 'استوديو طباعة المشجرة',
  COOKIE_BANNER: 'شريط موافقة الكوكيز (GDPR)',
};

// ============================================================================
// 3. NINE OFFICIAL JUTHORI LEGAL DOCUMENTS (AUTHORITATIVE ARABIC LEGAL PROSE)
// ============================================================================

export interface DefaultLegalDocumentTemplate {
  docCode: LegalDocumentCode;
  audience: LegalDocumentAudience;
  titleAr: string;
  subtitleAr: string;
  isMandatory: boolean;
  contentAr: string;
}

export const OFFICIAL_JUTHORI_LEGAL_TEMPLATES: DefaultLegalDocumentTemplate[] = [
  // ---- FIRST: INTERNAL TEAM & RESEARCHERS (2 MANDATORY CONTRACTS) ----
  {
    docCode: 'TEAM_SERVICE_AGREEMENT',
    audience: 'STAFF',
    titleAr:
      'عقد تقديم الخدمة والتكليف المهني وانتقال الملكية الفكرية للباحثين وفريق العمل',
    subtitleAr:
      'الإطار التعاقدي الإلزامي للباحثين والمدراء والمحررين المتعاونين مع شركة جينيا لاب — منصة جذوري',
    isMandatory: true,
    contentAr: `عقد تقديم الخدمة والتكليف المهني وانتقال الملكية الفكرية (TEAM_SERVICE_AGREEMENT)
الأطراف: شركة جينيا لاب (GeneaLab LLC — الولايات المتحدة الأمريكية) المالكة والمشغّلة لمنصة «جذوري» (Juthori.com)، وعضو فريق العمل / الباحث النسبي أو الإداري الموقّع أدناه.

المادة الأولى — نطاق التكليف والأمانة العلمية:
يلتزم المتعاقد بتأدية المهام البحثية أو التحريرية أو الفهرسية أو الإدارية المسندة إليه عبر بوابة «جذوري» بأعلى درجات الدقة المنهجية، والتحقق من المصادر التاريخية والمخطوطات والأنساب دون تلفيق أو اجتهاد غير موثق، والالتزام التام بمعايير «جدار عزل الأحياء» وقواعد التصديق السيادي لشجرة آدم للأجداد.

المادة الثانية — انتقال الملكية الفكرية (Work-Made-for-Hire & IP Assignment):
تؤول ملكية كافة المخرجات البحثية، والسلاسل النسبية، والفهارس، والتقارير، والتفريغات، والمقالات، وتعديلات قواعد البيانات المنجزة ضمن نطاق هذا التكليف ملكيةً حصرية كاملة ودائمة لشركة جينيا لاب (GeneaLab LLC) منذ لحظة إنشائها، ولا يحق للمتعاقد إعادة نشرها أو بيعها أو استغلالها خارج المنصة أو لدى أي جهة منافسة.

المادة الثالثة — الضوابط التشغيلية والسجل الجنائي للجلسات:
يقر المتعاقد بأن حسابه في بوابة الفريق شخصي وغير قابل للمشاركة، وأن كافة عمليات الدخول، والتعديل، وفتح المراجع، وإغلاق التذاكر مسجلة زمنياً وموثقة رقمياً لأغراض ضمان الجودة والامتثال المهني.

المادة الرابعة — الاستحقاقات المالية والتسوية:
تُحتسب الأتعاب أو المكافآت الشهرية وفق لائحة التقييم التشغيلي والجودة المعتمدة من الإدارة التنفيذية، ويجوز للشركة حجب أو تعليق المستحقات عند ثبوت إخلال جوهري بأمانة التوثيق أو ببنود سرية البيانات.

المادة الخامسة — الإقرار والتوقيع الإلكتروني الملزم:
يعد التوقيع الإلكتروني بالاسم الكامل عبر بوابة الفريق موافقةً قانونية نافذة وملزمة وفق قوانين التوقيع الإلكتروني الدولية (ESIGN / UETA / eIDAS).`,
  },
  {
    docCode: 'TEAM_NDA_CONFIDENTIALITY',
    audience: 'STAFF',
    titleAr:
      'اتفاقية عدم الإفصاح وسرية البيانات وحماية الأصول النسبية وبيانات العملاء (NDA)',
    subtitleAr:
      'حماية قواعد بيانات شجرة آدم، وأرشيف المصادر والمخطوطات، والبيانات الشخصية للعملاء والأسر',
    isMandatory: true,
    contentAr: `اتفاقية عدم الإفصاح وسرية البيانات وحماية الأصول النسبية (TEAM_NDA_CONFIDENTIALITY)
الأطراف: شركة جينيا لاب (GeneaLab LLC — منصة جذوري) والطرف المتلقي (عضو الفريق / الباحث / الموظف) الموقّع إلكترونياً أدناه.

المادة الأولى — تعريف المعلومات السرية والأصول المحمية:
تشمل المعلومات السرية على سبيل المثال لا الحصر: (أ) بيانات العملاء الشخصية، أسماؤهم، هواتفهم، عناوين بريدهم، ووثائقهم العائلية المرفوعة في الخزائن الخاصة، (ب) قواعد بيانات شجرة آدم للأجداد، وهياكل الأكواد المرجعية، ومخرجات منجم التفريغ الآلي، ومكتبة مصادر جذوري وأرشيفها الرقمي، (ج) التقارير المالية والمحاسبية، وأسعار الموردين، وخطط التشغيل والبرمجيات الداخلية.

المادة الثانية — التزامات السرية المطلقة ومنع التسريب:
يتعهد الطرف المتلقي تعهداً لا رجعة فيه بعدم نسخ أو تنزيل أو تصوير الشاشة أو مشاركة أو تسريب أو نقل أي جزء من قواعد البيانات أو بيانات العملاء أو المخطوطات المفهرسة إلى أي طرف ثالث أو جهاز شخصي غير مصرح به، سواء خلال مدة التعاون أو بعد انتهائها لأي سبب.

المادة الثالثة — حماية خصوصية الأسر والأفراد الأحياء:
يُحظر حظراً باتاً استخراج أو تداول أي معلومات تتعلق بأفراد أحياء من سجلات العملاء أو دوائرهم العائلية أو استخدامها في أي تواصل خارجي غير مصرح به عبر القنوات الرسمية لمنصة جذوري.

المادة الرابعة — مدة السريان والمسؤولية القانونية والتعويض:
تسري التزامات السرية الواردة في هذه الاتفاقية طوال مدة العمل ولمدة خمس (5) سنوات ميلادية كاملة بعد انتهاء العلاقة التعاقدية (وبصفة دائمة فيما يتعلق ببيانات العملاء الشخصية والأسرار التجارية الجوهرية). ويحق لشركة جينيا لاب اتخاذ كافة الإجراءات القانونية والمطالبة بالتعويض المدني والجزائي فور ثبوت أي تسريب أو خرق، استناداً إلى سجل التدقيق الجنائي الموثق في المنصة.

المادة الخامسة — الإقرار والتوقيع الإلكتروني:
يقر الموقّع بقراءته الكاملة لبنود عدم الإفصاح هذه وقبوله التام لها دون تحفظ، مع توثيق البصمة الزمنية وعنوان IP وختم التوثيق الرقمي.`,
  },

  // ---- SECOND: CLIENTS & PUBLIC VISITORS (7 OFFICIAL CONTRACTS) ----
  {
    docCode: 'TERMS_OF_USE',
    audience: 'CLIENT',
    titleAr: 'شروط وأحكام استخدام منصة جذوري',
    subtitleAr:
      'القواعد العامة لاستخدام الحساب، وبحث الأنساب، وشجرتي، والخزانة العائلية، والدوائر الخاصة',
    isMandatory: true,
    contentAr: `شروط وأحكام استخدام منصة جذوري (TERMS_OF_USE)
تُشغَّل منصة «جذوري» (Juthori.com) من قِبل شركة جينيا لاب (GeneaLab LLC — الولايات المتحدة الأمريكية).

1. القبول والأهلية:
باستخدامك للمنصة أو إنشاء حساب فيها، فإنك تقر بأهليتك القانونية الكاملة والتزامك بهذه الشروط وكافة السياسات المكملة لها.

2. طبيعة خدمات التوثيق والبحث النسبي:
توفر منصة جذوري أدوات تقنية وبحثية لبناء المشجرات العائلية المعاصرة، وحفظ الذاكرة العائلية، واستكشاف الصلات التاريخية الموثقة في المصادر والمخطوطات. وتلتزم المنصة بالأمانة العلمية دون تقديم ضمانات قطعية بوجود سجل تاريخي لكل عائلة ما لم يثبت ذلك في المصادر المعتمدة.

3. الملكية والمسؤولية عن المحتوى المرفوع:
يظل المستخدم مسؤولاً مسؤولية كاملة عن صحة البيانات والصور والوثائق التي يرفعها ضمن شجرته المعاصرة أو خزانته العائلية، ويلتزم بعدم انتهاك خصوصية الأحياء أو نشر محتوى مسيء أو مخالف للقانون.

4. الاستخدام العادل وحماية الأنظمة:
يُحظر سحب البيانات آلياً (Scraping) أو محاولة استنساخ قواعد بيانات شجرة آدم للأجداد أو إعادة بيع مخرجات المنصة التجارية دون ترخيص خطي صريح من شركة جينيا لاب.

5. التعديلات والاختصاص:
يحق للمنصة تحديث هذه الشروط مع إشعار المستخدمين بالتعديلات الجوهرية وطلب إعادة الموافقة عند اللزوم.`,
  },
  {
    docCode: 'PRIVACY_POLICY',
    audience: 'CLIENT',
    titleAr: 'سياسة الخصوصية وحماية البيانات الشخصية (GDPR / CCPA)',
    subtitleAr:
      'معايير جمع البيانات، والتشفير، وحقوق الوصول والحذف والاعتراض وفق اللائحة الأوروبية والأنظمة الدولية',
    isMandatory: true,
    contentAr: `سياسة الخصوصية وحماية البيانات الشخصية (PRIVACY_POLICY — GDPR / CCPA)
تلتزم شركة جينيا لاب (GeneaLab LLC) بحماية خصوصية مستخدمي منصة «جذوري» وفق أعلى معايير اللائحة الأوروبية العامة لحماية البيانات (GDPR) وقانون خصوصية المستهلك (CCPA).

1. البيانات التي نجمعها:
نجمع فقط البيانات اللازمة لتشغيل حسابك وتقديم خدمات الأنساب والتوثيق: بيانات الهوية والتواصل، بيانات الشجرة العائلية التي تدخلها بمحض إرادتك، السجلات الفنية اللازمة لأمن الجلسات والامتثال القانوني (IP، توقيت الموافقة، نوع المتصفح).

2. عزل البيانات الخاصة عن المصادر التاريخية العامة:
تُحفظ بيانات الأحياء ومقتنيات الخزانة العائلية في مساحات معزولة تماماً، ولا تُدمج مطلقاً في شجرة آدم التاريخية العامة، كما يُتاح لأمين السجل التحكم الكامل في خصوصية بوابة عائلته (عامة / غير مدرجة / قائمة بيضاء خاصة).

3. حقوقك القانونية:
يحق لك في أي وقت طلب الاطلاع على بياناتك، تصحيحها، تصدير نسخة منها، سحب موافقتك على ملفات الارتباط غير الضرورية، أو طلب الحذف النهائي لحسابك وفق ضوابط الاحتفاظ بسجلات الامتثال المحاسبي والقانوني.

4. أمن المعلومات ومزودو الخدمة:
تُعالج المدفوعات عبر بوابة Stripe المعتمدة عالمياً دون تخزين أرقام البطاقات لدينا، وتُحفظ البيانات على بنية سحابية مشفرة وخاضعة لسياسات وصول صارمة.`,
  },
  {
    docCode: 'SUBSCRIPTION_MSA',
    audience: 'CLIENT',
    titleAr: 'عقد تقديم الخدمة والاشتراكات وسياسة الاسترداد (Stripe Billing)',
    subtitleAr:
      'ضوابط الباقات المدفوعة، التجديد، الفوترة عبر Stripe، وحالات الاسترداد العادل',
    isMandatory: true,
    contentAr: `عقد تقديم الخدمة والاشتراكات وسياسة الاسترداد (SUBSCRIPTION_MSA)
ينظم هذا العقد العلاقة التعاقدية والمالية بين العميل وشركة جينيا لاب (GeneaLab LLC) عند ترقية الباقة أو شراء خدمات فك الجذر أو الاشتراك السنوي.

1. الباقات وتفعيل المزايا:
تُفعَّل مزايا الباقة المختارة (الباقة الأساسية الموثقة أو باقة جذوري المميزة السنوية) فور تأكيد السداد عبر بوابة Stripe أو الرصيد المعتمد في المحفظة الرقمية، مع إصدار قيد وفاتورة مرجعية مسجلة في حساب العميل.

2. الفوترة والتجديد:
تُعرض الرسوم بوضوح تام قبل تأكيد الدفع، ويمكن للعميل إدارة اشتراكه وإلغاء التجديد التلقائي في أي وقت قبل تاريخ دورة الفوترة التالية.

3. سياسة الاسترداد العادل:
نظراً للطبيعة الرقمية والفورية لخدمات فك الجذور التاريخية والوصول لقواعد المصادر المحققة وتخصيص فرق البحوث، تُعد الرسوم المدفوعة مقابل الخدمات الرقمية المسلّمة فوراً غير قابلة للاسترداد بعد الاستهلاك الفعلي، مع التزام المنصة بالاسترداد الكامل أو التعويض العادل في حالات الخطأ التقني المزدوج أو تعذر تقديم الخدمة المتفق عليها وفق ضوابط Stripe.`,
  },
  {
    docCode: 'RESEARCH_SLA',
    audience: 'CLIENT',
    titleAr: 'عقد تكليف البحث النسبي وإخلاء المسؤولية العلمية',
    subtitleAr:
      'منهجية التحقيق في مرصد البحوث، ومستوى الخدمة، وضوابط التوثيق التاريخي',
    isMandatory: true,
    contentAr: `عقد تكليف البحث النسبي وإخلاء المسؤولية العلمية (RESEARCH_SLA)
يسري هذا الاتفاق عند فتح تذكرة بحث نسبي أو طلب تحقيق عمود نسب عبر «مرصد البحوث» في منصة جذوري.

1. منهجية التحقيق العلمي:
يعمل فريق باحثي جذوري وفق منهج علمي صارم يعتمد على أمهات كتب الأنساب، والوثائق التاريخية، والمشجرات المحققة في مكتبة مصادر جذوري، ويُزوَّد العميل بالإحالة الدقيقة للمصدر والصفحة متى ثبت الاتصال.

2. إخلاء المسؤولية العلمية والالتزام ببذل العناية:
يمثل تكليف البحث التزاماً ببذل أقصى عناية علمية ومهنية في تقصّي المصادر المتاحة، ولا يعني التزاماً بافتراض نسب غير ثابت تاريخياً. وفي حال عدم توفر نص قاطع، يلتزم الباحث بإبلاغ العميل بأمانة تامة وبنتائج التقصي الموثقة.

3. حدود الحجية:
تُعد التقارير النسبية الصادرة عن المنصة وثائق معرفية وتاريخية استرشادية ولا تحل محل الصكوك القضائية أو إثباتات الأحوال المدنية الرسمية في الدول.`,
  },
  {
    docCode: 'KEEPER_CHARTER',
    audience: 'CLIENT',
    titleAr: 'ميثاق أمين السجل العائلي وحجية الوثائق المرفوعة',
    subtitleAr:
      'التعهد القانوني والأخلاقي لأمين سجل العائلة تجاه صحة الأنساب المعاصرة وخصوصية الأقارب',
    isMandatory: true,
    contentAr: `ميثاق أمين السجل العائلي وحجية الوثائق المرفوعة (KEEPER_CHARTER)
يُبرم هذا الميثاق عند ترقية حساب العميل إلى صفة «أمين سجل عائلي» وتدشين بوابة العائلة الرقمية («موقعي») وإدارة دائرة الأقارب («دوائري»).

1. أمانة التوثيق العائلي:
يتعهد أمين السجل بتحري الدقة والصدق التام عند إدراج أسماء أفراد العائلة وتواريخهم ووثائقهم في الخزانة العائلية، وبعدم إدراج أي شخص دون صفة قرابة حقيقية أو بالمخالفة لرغبته في الخصوصية.

2. إدارة الدعوات وحق الاعتراض الفوري:
يلتزم أمين السجل باحترام حق أي قريب في عدم الإدراج أو الانسحاب الفوري عبر رابط حماية الخصوصية (Opt-Out)، وعدم إعادة دعوته بعد انسحابه.

3. المسؤولية عن الوثائق والمحتوى المنشور:
يتحمل أمين السجل المسؤولية القانونية الكاملة عن الوثائق والصور والسير التي يقرر نشرها على بوابة العائلة، وتحتفظ منصة جذوري بحق تعليق البوابة عند ثبوت نزاع قانوني أو انتهاك للخصوصية.`,
  },
  {
    docCode: 'POSTER_IP_LICENSE',
    audience: 'CLIENT',
    titleAr: 'إقرار الملكية الفكرية ورخصة طباعة المشجرات',
    subtitleAr:
      'ضوابط استخدام وتصدير وطباعة تصاميم الشجرة العائلية التراثية للاستخدام العائلي الشخصي',
    isMandatory: false,
    contentAr: `إقرار الملكية الفكرية ورخصة طباعة المشجرات (POSTER_IP_LICENSE)
ينظم هذا الإقرار حقوق الاستخدام المرتبطة بتصدير وطباعة لوحات المشجرة العائلية من استوديو جذوري.

1. نطاق الترخيص:
تمنح شركة جينيا لاب العميل ترخيصاً شخصياً وعائلياً غير حصري لطباعة اللوحة التراثية وعرضها وتوزيع نسخها داخل نطاق الأسرة والأقارب.

2. حماية القوالب والعلامة التجارية:
تظل القوالب الفنية والزخارف التراثية والخطوط والشعارات وأختام التحقق ملكية فكرية خالصة لمنصة جذوري، ولا يجوز إزالة رمز التحقق الرسمي أو إعادة بيع القوالب أو استخدامها لأغراض تجارية دون إذن خطي مسبق.`,
  },
  {
    docCode: 'COOKIE_CMP',
    audience: 'CLIENT',
    titleAr: 'سياسة ملفات الارتباط والامتثال الأوروبي (GDPR / ePrivacy)',
    subtitleAr:
      'تصنيف ملفات الارتباط الضرورية والوظيفية والتحليلية والتسويقية وإدارة تفضيلات الزائر',
    isMandatory: true,
    contentAr: `سياسة ملفات الارتباط والامتثال الأوروبي (COOKIE_CMP — GDPR / ePrivacy)
تشرح هذه السياسة كيفية استخدام منصة «جذوري» لملفات الارتباط (Cookies) وتقنيات التخزين المحلي لضمان أمن المنصة واحترام خيارات الخصوصية للزوار في الاتحاد الأوروبي والعالم.

1. ملفات الارتباط الضرورية (Strictly Necessary — مفعّلة دائماً):
لازمة لعمل المصادقة، أمان الجلسات، حماية النماذج، وتذكر اختيارك لملفات الارتباط، ولا يمكن تعطيلها.

2. ملفات الارتباط الوظيفية (Functional):
تُستخدم لحفظ تفضيلات العرض والخط واللغة وتسهيل تجربة التصفح بين الزيارات.

3. ملفات الارتباط التحليلية (Analytics):
تساعدنا على قياس أداء الصفحات وتحسين سرعة البحث وتجربة المستخدم دون بيع بياناتك لأطراف خارجية.

4. ملفات الارتباط التسويقية (Marketing):
تُستخدم فقط بموافقتك الصريحة لقياس فعالية الحملات التعريفية ذات الصلة بخدمات جذوري.

5. تعديل أو سحب الموافقة:
يمكنك تعديل تفضيلاتك في أي وقت، ويتم توثيق اختيارك في سجل الامتثال وربطه تلقائياً بحسابك عند تسجيل الدخول.`,
  },
];

// ============================================================================
// 4. CRYPTOGRAPHIC HASHING (REAL SHA-256) & FORENSIC SERVER STAMP
// ============================================================================

export async function computeSha256Hex(input: string): Promise<string> {
  const normalized = String(input || '');
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    try {
      const encoder = new TextEncoder();
      const data = encoder.encode(normalized);
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch {
      // Fallback deterministic hash below
    }
  }
  // Deterministic 64-hex fallback for non-secure contexts
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const partA = (h1 >>> 0).toString(16).padStart(8, '0');
  const partB = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${partA}${partB}${partA}${partB}${partB}${partA}${partA}${partB}`;
}

export async function fetchForensicStamp(
  docHash: string
): Promise<ForensicStampResult> {
  const cleanHash = String(docHash || '').trim().slice(0, 128);
  const endpoints = [
    `/api/v1/juthori/compliance/forensic-stamp?doc_hash=${encodeURIComponent(cleanHash)}`,
    `${JUTHORI_COMPLIANCE_FORENSIC_STAMP_URL}?doc_hash=${encodeURIComponent(cleanHash)}`,
  ];

  for (const url of endpoints) {
    try {
      const resp = await fetchJuthoriWithTimeout(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        timeoutMs: 4500,
      });
      const parsed = await safeParseJsonResponse<{
        ok?: boolean;
        server_timestamp_utc?: string;
        timestamp_utc?: string;
        client_ip?: string;
        ip?: string;
        ip_country?: string;
        country?: string;
        hmac_signature?: string;
        hmac?: string;
        stamp_issuer?: string;
      }>(resp);

      if (parsed.ok && parsed.data) {
        const d = parsed.data;
        const hmac = String(d.hmac_signature || d.hmac || '').trim();
        if (hmac) {
          return {
            serverTimestampUtc:
              d.server_timestamp_utc || d.timestamp_utc || new Date().toISOString(),
            clientIp: d.client_ip || d.ip || '127.0.0.1',
            ipCountry: d.ip_country || d.country || '',
            hmacSignature: hmac,
            stampIssuer: d.stamp_issuer || 'GeneaLab / Juthori Forensic Notary',
          };
        }
      }
    } catch {
      // Try next endpoint
    }
  }

  // Fallback client-attested timestamp seal if offline
  const nowIso = new Date().toISOString();
  const fallbackDigest = await computeSha256Hex(`${cleanHash}|${nowIso}|CLIENT_SEAL`);
  return {
    serverTimestampUtc: nowIso,
    clientIp: '127.0.0.1',
    ipCountry: '',
    hmacSignature: `SHA256-SEAL:${fallbackDigest}`,
    stampIssuer: 'Juthori Client Cryptographic Seal (Offline Fallback)',
  };
}

// ============================================================================
// 5. LOCAL CACHE & DUAL-FIRESTORE HELPERS
// ============================================================================

function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function dispatchComplianceSyncEvent(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(COMPLIANCE_SYNC_EVENT));
  } catch {
    // Ignore
  }
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out as T;
}

function isTeamRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const p = (window.location.pathname || '').toLowerCase();
  return p === '/team' || p.startsWith('/team/');
}

function getPreferredStaffOrCustomerDb(): Firestore {
  if (isTeamRoute() && staffAuth.currentUser) {
    return staffDb;
  }
  if (auth.currentUser) {
    return db;
  }
  if (staffAuth.currentUser) {
    return staffDb;
  }
  return db;
}

function getCandidateWriteDbs(allowAnonymousWrite = false): Firestore[] {
  const targets: Firestore[] = [];
  if (isTeamRoute() && staffAuth.currentUser) {
    targets.push(staffDb);
  } else if (auth.currentUser || allowAnonymousWrite) {
    targets.push(db);
  } else if (staffAuth.currentUser) {
    targets.push(staffDb);
  }
  if (mirrorAuth.currentUser || allowAnonymousWrite) {
    targets.push(mirrorDb);
  }
  return targets;
}

function getCandidateReadDbs(isPublicRead = false): Firestore[] {
  const targets: Firestore[] = [];
  if (isTeamRoute() && staffAuth.currentUser) {
    targets.push(staffDb);
  } else if (auth.currentUser || isPublicRead) {
    targets.push(db);
  } else if (staffAuth.currentUser) {
    targets.push(staffDb);
  }
  if (mirrorAuth.currentUser || isPublicRead) {
    targets.push(mirrorDb);
  }
  return targets;
}

function logComplianceFirestoreError(
  error: unknown,
  operation: OperationType,
  path: string
): void {
  const activeUser = isTeamRoute()
    ? staffAuth.currentUser || auth.currentUser
    : auth.currentUser || staffAuth.currentUser;
  console.warn(
    '[Juthori Compliance Firestore]',
    JSON.stringify({
      error: error instanceof Error ? error.message : String(error),
      operationType: operation,
      path,
      userId: activeUser?.uid || null,
      email: activeUser?.email || null,
    })
  );
}

async function withTimeout<T>(promise: Promise<T>, ms = 4500): Promise<T> {
  return await new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('FIRESTORE_TIMEOUT')), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

export function getOrCreateVisitorId(): string {
  if (typeof window === 'undefined') return 'vis_ssr_default';
  try {
    const existing = window.localStorage.getItem(LOCAL_VISITOR_ID_KEY);
    if (existing && existing.length >= 8) return existing;
    const rand = Math.random().toString(36).slice(2, 10);
    const nextId = `vis_${Date.now().toString(36)}_${rand}`;
    window.localStorage.setItem(LOCAL_VISITOR_ID_KEY, nextId);
    return nextId;
  } catch {
    return `vis_${Date.now().toString(36)}`;
  }
}

export function getSavedLocalCookiePreferences(): CookieConsentLogRecord | null {
  return readLocalJson<CookieConsentLogRecord | null>(LOCAL_COOKIE_PREFS_KEY, null);
}

// ============================================================================
// 6. LEGAL DOCUMENTS & IMMUTABLE VERSIONING (`legal_documents` & `legal_document_versions`)
// ============================================================================

export function computeNextVersionString(
  currentVersion: string,
  upgradeKind: 'MINOR' | 'MAJOR'
): string {
  const match = String(currentVersion || 'v1.0').match(/(\d+)\.(\d+)/);
  const major = match ? Number(match[1]) : 1;
  const minor = match ? Number(match[2]) : 0;
  if (upgradeKind === 'MAJOR') {
    return `v${major + 1}.0`;
  }
  return `v${major}.${minor + 1}`;
}

export function compareSemverVersions(a: string, b: string): number {
  const parse = (v: string) => {
    const m = String(v || '1.0').match(/(\d+)(?:\.(\d+))?/);
    return [m ? Number(m[1]) : 1, m && m[2] ? Number(m[2]) : 0];
  };
  const [majA, minA] = parse(a);
  const [majB, minB] = parse(b);
  if (majA !== majB) return majA - majB;
  return minA - minB;
}

async function buildInitialSeedDocs(
  actorName: string,
  actorRole: string
): Promise<{
  docs: LegalDocumentRecord[];
  versions: LegalDocumentVersionRecord[];
}> {
  const nowUtc = new Date().toISOString();
  const docs: LegalDocumentRecord[] = [];
  const versions: LegalDocumentVersionRecord[] = [];

  for (const tpl of OFFICIAL_JUTHORI_LEGAL_TEMPLATES) {
    const docHash = await computeSha256Hex(tpl.contentAr.trim());
    const version = 'v1.0';
    const docRecord: LegalDocumentRecord = {
      id: tpl.docCode,
      docCode: tpl.docCode,
      audience: tpl.audience,
      titleAr: tpl.titleAr,
      subtitleAr: tpl.subtitleAr,
      currentVersion: version,
      currentHash: docHash,
      contentAr: tpl.contentAr.trim(),
      changelogAr: 'الإصدار التأسيسي الرسمي المعتمد لمنصة جذوري — شركة جينيا لاب.',
      requiresReconsent: tpl.isMandatory,
      isMandatory: tpl.isMandatory,
      isActive: true,
      publishedByName: actorName,
      publishedByRole: actorRole,
      publishedAtUtc: nowUtc,
      updatedAtUtc: nowUtc,
    };
    const versionId = `${tpl.docCode}__v1_0`;
    const versionRecord: LegalDocumentVersionRecord = {
      id: versionId,
      docCode: tpl.docCode,
      audience: tpl.audience,
      titleAr: tpl.titleAr,
      version,
      upgradeKind: 'INITIAL',
      docHash,
      contentAr: tpl.contentAr.trim(),
      changelogAr: 'الإصدار التأسيسي الرسمي المعتمد لمنصة جذوري — شركة جينيا لاب.',
      requiresReconsent: tpl.isMandatory,
      isCurrent: true,
      isArchived: true,
      publishedByName: actorName,
      publishedByRole: actorRole,
      publishedAtUtc: nowUtc,
    };
    docs.push(docRecord);
    versions.push(versionRecord);
  }
  return { docs, versions };
}

export async function fetchAllLegalDocuments(options?: {
  autoSeedIfEmpty?: boolean;
  actorName?: string;
  actorRole?: string;
}): Promise<LegalDocumentRecord[]> {
  const merged = new Map<string, LegalDocumentRecord>();

  // 1. Load cached docs first
  for (const cached of readLocalJson<LegalDocumentRecord[]>(LOCAL_LEGAL_DOCS_KEY, [])) {
    if (cached?.docCode) merged.set(cached.docCode, cached);
  }

  // 2. Fetch live Firestore docs
  const readDbs = getCandidateReadDbs(true);
  for (const targetDb of readDbs) {
    try {
      const snap = await withTimeout(
        getDocs(query(collection(targetDb, 'legal_documents'), limit(50))),
        4000
      );
      snap.docs.forEach((d) => {
        const data = d.data() as LegalDocumentRecord;
        if (data?.docCode) {
          const prev = merged.get(data.docCode);
          if (
            !prev ||
            (data.updatedAtUtc || '').localeCompare(prev.updatedAtUtc || '') >= 0
          ) {
            merged.set(data.docCode, data);
          }
        }
      });
      if (snap.docs.length >= OFFICIAL_JUTHORI_LEGAL_TEMPLATES.length) {
        break;
      }
    } catch (err) {
      logComplianceFirestoreError(err, OperationType.LIST, 'legal_documents');
    }
  }

  // 3. Auto-initialize missing official templates (all 9 Juthori contracts)
  const missingTemplates = OFFICIAL_JUTHORI_LEGAL_TEMPLATES.filter(
    (tpl) => !merged.has(tpl.docCode)
  );
  if (missingTemplates.length > 0) {
    const actorName = options?.actorName || 'الإدارة القانونية — منصة جذوري';
    const actorRole = options?.actorRole || 'المايسترو';
    const { docs: seededDocs, versions: seededVersions } =
      await buildInitialSeedDocs(actorName, actorRole);

    const docsToPersist = seededDocs.filter((d) => !merged.has(d.docCode));
    const versionsToPersist = seededVersions.filter(
      (v) => !merged.has(v.docCode)
    );

    docsToPersist.forEach((d) => merged.set(d.docCode, d));

    // Persist local versions immediately
    const existingLocalVersions = readLocalJson<LegalDocumentVersionRecord[]>(
      LOCAL_LEGAL_VERSIONS_KEY,
      []
    );
    const verMap = new Map<string, LegalDocumentVersionRecord>();
    existingLocalVersions.forEach((v) => verMap.set(v.id, v));
    versionsToPersist.forEach((v) => {
      if (!verMap.has(v.id)) verMap.set(v.id, v);
    });
    writeLocalJson(LOCAL_LEGAL_VERSIONS_KEY, Array.from(verMap.values()));

    // Persist to Firestore ONLY when caller is authorized compliance director/sovereign
    if (
      options?.autoSeedIfEmpty !== false &&
      isComplianceAuthorizedRole(actorRole)
    ) {
      const writeDbs = getCandidateWriteDbs(false);
      await Promise.allSettled(
        writeDbs.map(async (targetDb) => {
          try {
            const batch = writeBatch(targetDb);
            docsToPersist.forEach((docRec) => {
              batch.set(
                doc(targetDb, 'legal_documents', docRec.docCode),
                stripUndefined(docRec as unknown as Record<string, unknown>)
              );
            });
            versionsToPersist.forEach((verRec) => {
              batch.set(
                doc(targetDb, 'legal_document_versions', verRec.id),
                stripUndefined(verRec as unknown as Record<string, unknown>)
              );
            });
            await withTimeout(batch.commit(), 5000);
          } catch (err) {
            logComplianceFirestoreError(err, OperationType.WRITE, 'legal_documents');
          }
        })
      );
    }
  }

  // Sort deterministically following official template order
  const orderIndex = new Map<string, number>();
  OFFICIAL_JUTHORI_LEGAL_TEMPLATES.forEach((tpl, idx) =>
    orderIndex.set(tpl.docCode, idx)
  );
  const finalDocs = Array.from(merged.values()).sort(
    (a, b) => (orderIndex.get(a.docCode) ?? 99) - (orderIndex.get(b.docCode) ?? 99)
  );

  writeLocalJson(LOCAL_LEGAL_DOCS_KEY, finalDocs);
  return finalDocs;
}

export async function fetchAllLegalDocumentVersions(): Promise<
  LegalDocumentVersionRecord[]
> {
  const merged = new Map<string, LegalDocumentVersionRecord>();

  for (const cached of readLocalJson<LegalDocumentVersionRecord[]>(
    LOCAL_LEGAL_VERSIONS_KEY,
    []
  )) {
    if (cached?.id) merged.set(cached.id, cached);
  }

  const readDbs = getCandidateReadDbs(true);
  for (const targetDb of readDbs) {
    try {
      const snap = await withTimeout(
        getDocs(query(collection(targetDb, 'legal_document_versions'), limit(250))),
        4500
      );
      snap.docs.forEach((d) => {
        const data = d.data() as LegalDocumentVersionRecord;
        if (data?.id) merged.set(data.id, data);
      });
      if (snap.docs.length > 0) break;
    } catch (err) {
      logComplianceFirestoreError(
        err,
        OperationType.LIST,
        'legal_document_versions'
      );
    }
  }

  const finalList = Array.from(merged.values()).sort((a, b) =>
    (b.publishedAtUtc || '').localeCompare(a.publishedAtUtc || '')
  );
  writeLocalJson(LOCAL_LEGAL_VERSIONS_KEY, finalList);
  return finalList;
}

export async function publishNewLegalDocumentVersion(params: {
  currentDoc: LegalDocumentRecord;
  newTitleAr: string;
  newContentAr: string;
  upgradeKind: 'MINOR' | 'MAJOR';
  changelogAr: string;
  requiresReconsent: boolean;
  actorName: string;
  actorRole: string;
}): Promise<{
  updatedDoc: LegalDocumentRecord;
  newVersionRecord: LegalDocumentVersionRecord;
}> {
  if (!isComplianceAuthorizedRole(params.actorRole)) {
    throw new Error(
      'صلاحية نشر إصدارات العقود القانونية محصورة بالمايسترو والمدير العام ومدير الشئون القانونية فقط.'
    );
  }

  const trimmedContent = params.newContentAr.trim();
  if (trimmedContent.length < 25) {
    throw new Error('نص العقد قصير جداً؛ يرجى إدخال صياغة قانونية كاملة.');
  }

  const nextVersion = computeNextVersionString(
    params.currentDoc.currentVersion,
    params.upgradeKind
  );
  const docHash = await computeSha256Hex(trimmedContent);
  const nowUtc = new Date().toISOString();
  const safeVersionSlug = nextVersion.replace(/[^a-zA-Z0-9]/g, '_');
  const versionId = `${params.currentDoc.docCode}__${safeVersionSlug}_${Date.now().toString(36)}`;

  const requiresReconsent =
    params.upgradeKind === 'MAJOR' ? true : Boolean(params.requiresReconsent);

  const updatedDoc: LegalDocumentRecord = {
    ...params.currentDoc,
    titleAr: params.newTitleAr.trim().slice(0, 240) || params.currentDoc.titleAr,
    currentVersion: nextVersion,
    currentHash: docHash,
    contentAr: trimmedContent.slice(0, 120000),
    changelogAr: (params.changelogAr || '').trim().slice(0, 1000),
    requiresReconsent,
    isActive: true,
    publishedByName: params.actorName.trim().slice(0, 140),
    publishedByRole: params.actorRole.trim().slice(0, 80),
    publishedAtUtc: nowUtc,
    updatedAtUtc: nowUtc,
  };

  const newVersionRecord: LegalDocumentVersionRecord = {
    id: versionId,
    docCode: params.currentDoc.docCode,
    audience: params.currentDoc.audience,
    titleAr: updatedDoc.titleAr,
    version: nextVersion,
    upgradeKind: params.upgradeKind,
    docHash,
    contentAr: updatedDoc.contentAr,
    changelogAr: updatedDoc.changelogAr,
    requiresReconsent,
    isCurrent: true,
    isArchived: true,
    publishedByName: updatedDoc.publishedByName,
    publishedByRole: updatedDoc.publishedByRole,
    publishedAtUtc: nowUtc,
  };

  // 1. Update local caches immediately
  const cachedDocs = readLocalJson<LegalDocumentRecord[]>(
    LOCAL_LEGAL_DOCS_KEY,
    []
  ).map((d) => (d.docCode === updatedDoc.docCode ? updatedDoc : d));
  if (!cachedDocs.some((d) => d.docCode === updatedDoc.docCode)) {
    cachedDocs.push(updatedDoc);
  }
  writeLocalJson(LOCAL_LEGAL_DOCS_KEY, cachedDocs);

  const cachedVersions = readLocalJson<LegalDocumentVersionRecord[]>(
    LOCAL_LEGAL_VERSIONS_KEY,
    []
  ).map((v) =>
    v.docCode === updatedDoc.docCode ? { ...v, isCurrent: false } : v
  );
  writeLocalJson(LOCAL_LEGAL_VERSIONS_KEY, [newVersionRecord, ...cachedVersions]);

  // 2. Persist to Firestore (immutable new archive doc + update master legal_documents record)
  const writeDbs = getCandidateWriteDbs(false);
  await Promise.allSettled(
    writeDbs.map(async (targetDb) => {
      try {
        const batch = writeBatch(targetDb);
        batch.set(
          doc(targetDb, 'legal_documents', updatedDoc.docCode),
          stripUndefined(updatedDoc as unknown as Record<string, unknown>)
        );
        batch.set(
          doc(targetDb, 'legal_document_versions', newVersionRecord.id),
          stripUndefined(newVersionRecord as unknown as Record<string, unknown>)
        );
        await withTimeout(batch.commit(), 5000);
      } catch (err) {
        logComplianceFirestoreError(
          err,
          OperationType.WRITE,
          `legal_documents/${updatedDoc.docCode}`
        );
      }
    })
  );

  dispatchComplianceSyncEvent();
  return { updatedDoc, newVersionRecord };
}

// ============================================================================
// 7. FORENSIC CONSENT LOGGING (`compliance_consent_logs`) — CLIENTS & STAFF
// ============================================================================

export async function recordComplianceConsent(params: {
  consentScope: 'CLIENT' | 'STAFF';
  userId: string;
  userFullName: string;
  userEmail: string;
  userPhone?: string;
  staffRole?: string;
  typedLegalSignature?: string;
  nationalOrEmployeeId?: string;
  docCode: LegalDocumentCode;
  docTitleAr?: string;
  docVersion?: string;
  docHash?: string;
  capturePoint: ConsentCapturePoint;
  consentStatementAr: string;
  stripeReferenceId?: string;
  orderReference?: string;
  ipAddress?: string;
  ipCountry?: string;
}): Promise<ComplianceConsentLogRecord> {
  // Resolve authoritative doc version & hash if not supplied
  let resolvedTitle = params.docTitleAr || '';
  let resolvedVersion = params.docVersion || '';
  let resolvedHash = params.docHash || '';

  if (!resolvedTitle || !resolvedVersion || !resolvedHash) {
    const docs = await fetchAllLegalDocuments({ autoSeedIfEmpty: false });
    const matchedDoc = docs.find((d) => d.docCode === params.docCode);
    const tpl = OFFICIAL_JUTHORI_LEGAL_TEMPLATES.find(
      (t) => t.docCode === params.docCode
    );
    resolvedTitle = resolvedTitle || matchedDoc?.titleAr || tpl?.titleAr || params.docCode;
    resolvedVersion = resolvedVersion || matchedDoc?.currentVersion || 'v1.0';
    resolvedHash =
      resolvedHash ||
      matchedDoc?.currentHash ||
      (await computeSha256Hex(tpl?.contentAr || resolvedTitle));
  }

  const stamp = await fetchForensicStamp(resolvedHash);
  const now = new Date(stamp.serverTimestampUtc || Date.now());
  const signedAtUtc = stamp.serverTimestampUtc || now.toISOString();
  const signedAtLocal = (() => {
    try {
      return now.toLocaleString('ar-SA', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return now.toLocaleString();
    }
  })();

  const safeUid = (params.userId || `usr_${Date.now()}`).replace(
    /[^a-zA-Z0-9_-]/g,
    '_'
  );
  const randSuffix = Math.random().toString(36).slice(2, 8).toUpperCase();
  const prefix = params.consentScope === 'STAFF' ? 'STF' : 'CLN';
  const consentId = `JTH-${prefix}-${params.docCode.slice(0, 6)}-${Date.now().toString(36).toUpperCase()}-${randSuffix}`;
  const docId = `cns_${safeUid.slice(-16)}_${params.docCode.toLowerCase().slice(0, 14)}_${Date.now()}_${randSuffix}`
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);

  const userAgent =
    typeof navigator !== 'undefined' && navigator.userAgent
      ? navigator.userAgent.slice(0, 480)
      : 'Juthori Web Client';

  const record: ComplianceConsentLogRecord = stripUndefined({
    id: docId,
    consentId: consentId.slice(0, 128),
    consentScope: params.consentScope,
    userId: safeUid.slice(0, 128),
    userFullName: (params.userFullName || 'مستخدم منصة جذوري').trim().slice(0, 150),
    userEmail: (params.userEmail || 'user@juthori.com').trim().toLowerCase().slice(0, 120),
    userPhone: params.userPhone ? params.userPhone.trim().slice(0, 40) : undefined,
    staffRole: params.staffRole ? params.staffRole.trim().slice(0, 80) : undefined,
    typedLegalSignature: params.typedLegalSignature
      ? params.typedLegalSignature.trim().slice(0, 160)
      : undefined,
    nationalOrEmployeeId: params.nationalOrEmployeeId
      ? params.nationalOrEmployeeId.trim().slice(0, 80)
      : undefined,
    docCode: params.docCode,
    docTitleAr: resolvedTitle.slice(0, 240),
    docVersion: resolvedVersion.slice(0, 32),
    docHash: resolvedHash.slice(0, 128),
    capturePoint: params.capturePoint,
    capturePointLabelAr:
      CAPTURE_POINT_LABELS_AR[params.capturePoint] || params.capturePoint,
    consentStatementAr: params.consentStatementAr.trim().slice(0, 1200),
    stripeReferenceId: params.stripeReferenceId
      ? params.stripeReferenceId.trim().slice(0, 160)
      : undefined,
    orderReference: params.orderReference
      ? params.orderReference.trim().slice(0, 100)
      : undefined,
    ipAddress: (params.ipAddress || stamp.clientIp || '127.0.0.1').trim().slice(0, 80),
    ipCountry: (params.ipCountry || stamp.ipCountry || '').trim().slice(0, 80) || undefined,
    userAgent,
    forensicStampHmac: stamp.hmacSignature.slice(0, 160),
    forensicStampIssuer: stamp.stampIssuer.slice(0, 120),
    signedAtUtc,
    signedAtLocal,
    visitorId: getOrCreateVisitorId(),
    status: 'SEALED' as const,
  });

  // 1. Save immediately in local cache
  const existingLocal = readLocalJson<ComplianceConsentLogRecord[]>(
    LOCAL_CONSENT_LOGS_KEY,
    []
  ).filter((r) => r.id !== record.id);
  writeLocalJson(LOCAL_CONSENT_LOGS_KEY, [record, ...existingLocal].slice(0, 500));

  // 2. Persist to Firestore
  const writeDbs = getCandidateWriteDbs(false);
  await Promise.allSettled(
    writeDbs.map(async (targetDb) => {
      try {
        await withTimeout(
          setDoc(
            doc(targetDb, 'compliance_consent_logs', record.id),
            record as unknown as Record<string, unknown>
          ),
          5000
        );
      } catch (err) {
        logComplianceFirestoreError(
          err,
          OperationType.CREATE,
          `compliance_consent_logs/${record.id}`
        );
      }
    })
  );

  dispatchComplianceSyncEvent();
  return record;
}

export async function fetchAllComplianceConsentLogs(options?: {
  scope?: 'CLIENT' | 'STAFF';
  maxDocs?: number;
}): Promise<ComplianceConsentLogRecord[]> {
  const merged = new Map<string, ComplianceConsentLogRecord>();

  for (const cached of readLocalJson<ComplianceConsentLogRecord[]>(
    LOCAL_CONSENT_LOGS_KEY,
    []
  )) {
    if (cached?.id) merged.set(cached.id, cached);
  }

  const readDbs = getCandidateReadDbs(false);
  const lim = options?.maxDocs || 400;

  for (const targetDb of readDbs) {
    try {
      const q = options?.scope
        ? query(
            collection(targetDb, 'compliance_consent_logs'),
            where('consentScope', '==', options.scope),
            limit(lim)
          )
        : query(collection(targetDb, 'compliance_consent_logs'), limit(lim));
      const snap = await withTimeout(getDocs(q), 5000);
      snap.docs.forEach((d) => {
        const data = d.data() as ComplianceConsentLogRecord;
        if (data?.id) merged.set(data.id, data);
      });
      if (snap.docs.length > 0) break;
    } catch (err) {
      logComplianceFirestoreError(
        err,
        OperationType.LIST,
        'compliance_consent_logs'
      );
    }
  }

  let list = Array.from(merged.values());
  if (options?.scope) {
    list = list.filter((r) => r.consentScope === options.scope);
  }
  list.sort((a, b) => (b.signedAtUtc || '').localeCompare(a.signedAtUtc || ''));

  if (!options?.scope) {
    writeLocalJson(LOCAL_CONSENT_LOGS_KEY, list.slice(0, 500));
  }
  return list;
}

export async function attachSignedDocumentToConsentLog(params: {
  consentDocId: string;
  attachedDocumentUrl: string;
  attachedDocumentName: string;
  attachedDocumentType: string;
  actorName: string;
  actorRole: string;
}): Promise<void> {
  if (!isComplianceAuthorizedRole(params.actorRole)) {
    throw new Error('صلاحية إرفاق المستندات القانونية محصورة بإدارة الامتثال فقط.');
  }
  const patch = {
    attachedDocumentUrl: params.attachedDocumentUrl.slice(0, 450000),
    attachedDocumentName: params.attachedDocumentName.trim().slice(0, 200),
    attachedDocumentType: params.attachedDocumentType.trim().slice(0, 80),
    attachedDocumentAddedAt: new Date().toISOString(),
    attachedDocumentAddedBy: params.actorName.trim().slice(0, 140),
  };

  // Update local cache
  const updatedLocal = readLocalJson<ComplianceConsentLogRecord[]>(
    LOCAL_CONSENT_LOGS_KEY,
    []
  ).map((item) =>
    item.id === params.consentDocId ? { ...item, ...patch } : item
  );
  writeLocalJson(LOCAL_CONSENT_LOGS_KEY, updatedLocal);

  // Update Firestore
  const writeDbs = getCandidateWriteDbs(false);
  await Promise.allSettled(
    writeDbs.map(async (targetDb) => {
      try {
        await withTimeout(
          updateDoc(
            doc(targetDb, 'compliance_consent_logs', params.consentDocId),
            patch
          ),
          5000
        );
      } catch (err) {
        logComplianceFirestoreError(
          err,
          OperationType.UPDATE,
          `compliance_consent_logs/${params.consentDocId}`
        );
      }
    })
  );
  dispatchComplianceSyncEvent();
}

// ============================================================================
// 8. STAFF MANDATORY NDA & SERVICE GATE CHECKER
// ============================================================================

export interface StaffComplianceGateStatus {
  isCompliant: boolean;
  missingDocCodes: LegalDocumentCode[];
  outdatedDocCodes: LegalDocumentCode[];
  requiredDocs: LegalDocumentRecord[];
  signedLogsByDocCode: Partial<Record<LegalDocumentCode, ComplianceConsentLogRecord>>;
}

export async function checkStaffMemberComplianceStatus(member: {
  id: string;
  email: string;
  role: string;
}): Promise<StaffComplianceGateStatus> {
  // ONLY General Manager (`المدير العام`) is exempt from signing staff contracts
  if (isExemptFromStaffSigning(member.role)) {
    return {
      isCompliant: true,
      missingDocCodes: [],
      outdatedDocCodes: [],
      requiredDocs: [],
      signedLogsByDocCode: {},
    };
  }

  const allDocs = await fetchAllLegalDocuments({ autoSeedIfEmpty: false });
  const requiredDocs = STAFF_MANDATORY_DOC_CODES.map((code) =>
    allDocs.find((d) => d.docCode === code)
  ).filter((d): d is LegalDocumentRecord => Boolean(d));

  const cleanEmail = member.email.trim().toLowerCase();
  const memberLogs = new Map<string, ComplianceConsentLogRecord>();

  // 1. Check local cache
  for (const r of readLocalJson<ComplianceConsentLogRecord[]>(
    LOCAL_CONSENT_LOGS_KEY,
    []
  )) {
    if (
      r.consentScope === 'STAFF' &&
      (r.userId === member.id ||
        (r.userEmail || '').trim().toLowerCase() === cleanEmail)
    ) {
      memberLogs.set(r.id, r);
    }
  }

  // 2. Query Firestore scoped to this staff member's email/uid
  const targetDb = getPreferredStaffOrCustomerDb();
  const activeUid =
    staffAuth.currentUser?.uid || auth.currentUser?.uid || member.id;
  const queriesToTry = [
    query(
      collection(targetDb, 'compliance_consent_logs'),
      where('userEmail', '==', cleanEmail),
      limit(30)
    ),
    query(
      collection(targetDb, 'compliance_consent_logs'),
      where('userId', '==', activeUid),
      limit(30)
    ),
  ];

  await Promise.allSettled(
    queriesToTry.map(async (q) => {
      try {
        const snap = await withTimeout(getDocs(q), 3500);
        snap.docs.forEach((d) => {
          const data = d.data() as ComplianceConsentLogRecord;
          if (data?.id && data.consentScope === 'STAFF') {
            memberLogs.set(data.id, data);
          }
        });
      } catch (err) {
        logComplianceFirestoreError(
          err,
          OperationType.LIST,
          'compliance_consent_logs'
        );
      }
    })
  );

  const logsList = Array.from(memberLogs.values()).sort((a, b) =>
    (b.signedAtUtc || '').localeCompare(a.signedAtUtc || '')
  );

  const signedLogsByDocCode: Partial<
    Record<LegalDocumentCode, ComplianceConsentLogRecord>
  > = {};
  const missingDocCodes: LegalDocumentCode[] = [];
  const outdatedDocCodes: LegalDocumentCode[] = [];

  for (const docRec of requiredDocs) {
    const latestSig = logsList.find((l) => l.docCode === docRec.docCode);
    if (!latestSig) {
      missingDocCodes.push(docRec.docCode);
      continue;
    }
    signedLogsByDocCode[docRec.docCode] = latestSig;
    const isOlder =
      compareSemverVersions(latestSig.docVersion, docRec.currentVersion) < 0;
    if (isOlder && docRec.requiresReconsent) {
      outdatedDocCodes.push(docRec.docCode);
    }
  }

  return {
    isCompliant: missingDocCodes.length === 0 && outdatedDocCodes.length === 0,
    missingDocCodes,
    outdatedDocCodes,
    requiredDocs,
    signedLogsByDocCode,
  };
}

// ============================================================================
// 9. GDPR COOKIE CONSENT LOGGING (`cookie_consent_logs`)
// ============================================================================

export async function recordCookieConsent(params: {
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
  choiceMode: 'ACCEPT_ALL' | 'NECESSARY_ONLY' | 'CUSTOM';
  userId?: string;
  userEmail?: string;
  userFullName?: string;
}): Promise<CookieConsentLogRecord> {
  const visitorId = getOrCreateVisitorId();
  const docs = await fetchAllLegalDocuments({ autoSeedIfEmpty: false });
  const cookieDoc = docs.find((d) => d.docCode === 'COOKIE_CMP');
  const policyVersion = cookieDoc?.currentVersion || 'v1.0';
  const docHash =
    cookieDoc?.currentHash || (await computeSha256Hex('COOKIE_CMP_V1'));

  const stamp = await fetchForensicStamp(docHash);
  const nowUtc = stamp.serverTimestampUtc || new Date().toISOString();
  const safeVisitor = visitorId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const docId = `ck_${safeVisitor}`.slice(0, 120);

  const existingLocal = getSavedLocalCookiePreferences();
  const record: CookieConsentLogRecord = stripUndefined({
    id: docId,
    visitorId,
    userId: params.userId ? params.userId.slice(0, 128) : existingLocal?.userId,
    userEmail: params.userEmail
      ? params.userEmail.trim().toLowerCase().slice(0, 120)
      : existingLocal?.userEmail,
    userFullName: params.userFullName
      ? params.userFullName.trim().slice(0, 150)
      : existingLocal?.userFullName,
    necessary: true,
    functional: Boolean(params.functional),
    analytics: Boolean(params.analytics),
    marketing: Boolean(params.marketing),
    choiceMode: params.choiceMode,
    policyVersion,
    docHash,
    forensicStampHmac: stamp.hmacSignature.slice(0, 160),
    ipAddress: (stamp.clientIp || '127.0.0.1').slice(0, 80),
    ipCountry: stamp.ipCountry ? stamp.ipCountry.slice(0, 80) : undefined,
    userAgent:
      typeof navigator !== 'undefined' && navigator.userAgent
        ? navigator.userAgent.slice(0, 480)
        : 'Juthori Web Visitor',
    createdAtUtc: existingLocal?.createdAtUtc || nowUtc,
    updatedAtUtc: nowUtc,
    linkedAtUtc:
      params.userId && !existingLocal?.linkedAtUtc
        ? nowUtc
        : existingLocal?.linkedAtUtc,
  });

  writeLocalJson(LOCAL_COOKIE_PREFS_KEY, record);
  const cachedAll = readLocalJson<CookieConsentLogRecord[]>(
    LOCAL_COOKIE_LOGS_KEY,
    []
  ).filter((item) => item.id !== record.id);
  writeLocalJson(LOCAL_COOKIE_LOGS_KEY, [record, ...cachedAll].slice(0, 400));

  const writeDbs = getCandidateWriteDbs(true);
  await Promise.allSettled(
    writeDbs.map(async (targetDb) => {
      try {
        await withTimeout(
          setDoc(
            doc(targetDb, 'cookie_consent_logs', record.id),
            record as unknown as Record<string, unknown>,
            { merge: true }
          ),
          4500
        );
      } catch (err) {
        logComplianceFirestoreError(
          err,
          OperationType.WRITE,
          `cookie_consent_logs/${record.id}`
        );
      }
    })
  );

  dispatchComplianceSyncEvent();
  return record;
}

export async function linkVisitorCookieConsentToUser(params: {
  userId: string;
  userEmail: string;
  userFullName?: string;
}): Promise<void> {
  const existing = getSavedLocalCookiePreferences();
  if (!existing || !params.userId) return;
  if (existing.userId === params.userId && existing.userEmail) return;

  const nowUtc = new Date().toISOString();
  const updated: CookieConsentLogRecord = stripUndefined({
    ...existing,
    userId: params.userId.slice(0, 128),
    userEmail: params.userEmail.trim().toLowerCase().slice(0, 120),
    userFullName: params.userFullName
      ? params.userFullName.trim().slice(0, 150)
      : existing.userFullName,
    linkedAtUtc: nowUtc,
    updatedAtUtc: nowUtc,
  });

  writeLocalJson(LOCAL_COOKIE_PREFS_KEY, updated);
  const cachedAll = readLocalJson<CookieConsentLogRecord[]>(
    LOCAL_COOKIE_LOGS_KEY,
    []
  ).map((item) => (item.id === updated.id ? updated : item));
  writeLocalJson(LOCAL_COOKIE_LOGS_KEY, cachedAll);

  const writeDbs = getCandidateWriteDbs(false);
  await Promise.allSettled(
    writeDbs.map(async (targetDb) => {
      try {
        await withTimeout(
          setDoc(
            doc(targetDb, 'cookie_consent_logs', updated.id),
            updated as unknown as Record<string, unknown>,
            { merge: true }
          ),
          4000
        );
      } catch (err) {
        logComplianceFirestoreError(
          err,
          OperationType.UPDATE,
          `cookie_consent_logs/${updated.id}`
        );
      }
    })
  );
}

export async function fetchAllCookieConsentLogs(): Promise<
  CookieConsentLogRecord[]
> {
  const merged = new Map<string, CookieConsentLogRecord>();

  for (const cached of readLocalJson<CookieConsentLogRecord[]>(
    LOCAL_COOKIE_LOGS_KEY,
    []
  )) {
    if (cached?.id) merged.set(cached.id, cached);
  }
  const ownPref = getSavedLocalCookiePreferences();
  if (ownPref?.id && !merged.has(ownPref.id)) {
    merged.set(ownPref.id, ownPref);
  }

  const readDbs = getCandidateReadDbs(false);
  for (const targetDb of readDbs) {
    try {
      const snap = await withTimeout(
        getDocs(query(collection(targetDb, 'cookie_consent_logs'), limit(400))),
        5000
      );
      snap.docs.forEach((d) => {
        const data = d.data() as CookieConsentLogRecord;
        if (data?.id) merged.set(data.id, data);
      });
      if (snap.docs.length > 0) break;
    } catch (err) {
      logComplianceFirestoreError(
        err,
        OperationType.LIST,
        'cookie_consent_logs'
      );
    }
  }

  const list = Array.from(merged.values()).sort((a, b) =>
    (b.updatedAtUtc || '').localeCompare(a.updatedAtUtc || '')
  );
  writeLocalJson(LOCAL_COOKIE_LOGS_KEY, list.slice(0, 400));
  return list;
}

// ============================================================================
// 10. FORENSIC LEGAL DOSSIER PRINT / PDF & JSON EVIDENCE BUNDLE EXPORTERS
// ============================================================================

function escapeHtml(raw?: string | null): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function exportLegalEvidenceJsonBundle(params: {
  subjectKind: 'CLIENT' | 'STAFF';
  subjectName: string;
  subjectEmail: string;
  subjectUserId: string;
  consents: ComplianceConsentLogRecord[];
  versionsMap: Map<string, LegalDocumentVersionRecord>;
  docsMap: Map<string, LegalDocumentRecord>;
  cookieConsent?: CookieConsentLogRecord | null;
}): void {
  const bundle = {
    issuer: 'منصة جذوري — شركة جينيا لاب (GeneaLab LLC)',
    exportedAtUtc: new Date().toISOString(),
    subjectKind: params.subjectKind,
    subject: {
      userId: params.subjectUserId,
      fullName: params.subjectName,
      email: params.subjectEmail,
    },
    cookieConsent: params.cookieConsent || null,
    forensicConsentRecords: params.consents.map((log) => {
      const matchedVersion = Array.from(params.versionsMap.values()).find(
        (v) =>
          v.docCode === log.docCode &&
          (v.docHash === log.docHash || v.version === log.docVersion)
      );
      const fallbackDoc = params.docsMap.get(log.docCode);
      return {
        ...log,
        verbatimContractTextAtSigning:
          matchedVersion?.contentAr || fallbackDoc?.contentAr || '',
      };
    }),
  };

  const blob = new Blob([JSON.stringify(bundle, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeSlug = (params.subjectEmail || params.subjectUserId || 'dossier')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 48);
  a.href = url;
  a.download = `Juthori_Legal_Evidence_${params.subjectKind}_${safeSlug}_${new Date()
    .toISOString()
    .slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function printForensicLegalDossier(params: {
  subjectKind: 'CLIENT' | 'STAFF';
  subjectName: string;
  subjectEmail: string;
  subjectUserId: string;
  subjectPhone?: string;
  staffRole?: string;
  consents: ComplianceConsentLogRecord[];
  versionsMap: Map<string, LegalDocumentVersionRecord>;
  docsMap: Map<string, LegalDocumentRecord>;
  cookieConsent?: CookieConsentLogRecord | null;
  exportedByName: string;
}): void {
  const titleHeading =
    params.subjectKind === 'STAFF'
      ? 'ملف الإثبات القانوني وعقود السرية والتكليف المهني (Staff NDA & Service Dossier)'
      : 'شهادة الامتثال والتعاقد الإلكتروني وسجل التدقيق الجنائي (Client Legal Dossier)';

  const nowUtc = new Date().toISOString();
  const rowsHtml = params.consents
    .map((log, idx) => {
      const matchedVersion = Array.from(params.versionsMap.values()).find(
        (v) =>
          v.docCode === log.docCode &&
          (v.docHash === log.docHash || v.version === log.docVersion)
      );
      const fallbackDoc = params.docsMap.get(log.docCode);
      const verbatimText =
        matchedVersion?.contentAr || fallbackDoc?.contentAr || '';

      return `
        <section class="record-card">
          <div class="record-header">
            <div>
              <div class="record-index">وثيقة رقم ${idx + 1} · ${escapeHtml(log.docCode)}</div>
              <h3>${escapeHtml(log.docTitleAr)}</h3>
            </div>
            <div class="version-tag">الإصدار ${escapeHtml(log.docVersion)}</div>
          </div>

          <table class="meta-table">
            <tr><th>معرّف الموافقة (Consent ID)</th><td dir="ltr" class="mono">${escapeHtml(log.consentId)}</td></tr>
            <tr><th>نقطة الالتقاط</th><td>${escapeHtml(log.capturePointLabelAr || log.capturePoint)}</td></tr>
            <tr><th>التوقيت العالمي الدقيق (UTC)</th><td dir="ltr" class="mono">${escapeHtml(log.signedAtUtc)}</td></tr>
            <tr><th>التوقيت المحلي</th><td>${escapeHtml(log.signedAtLocal || '—')}</td></tr>
            ${
              log.typedLegalSignature
                ? `<tr><th>الاسم الرباعي الموقّع إلكترونياً</th><td><strong>${escapeHtml(log.typedLegalSignature)}</strong></td></tr>`
                : ''
            }
            ${
              log.nationalOrEmployeeId
                ? `<tr><th>رقم الهوية / المرجع الوظيفي</th><td dir="ltr" class="mono">${escapeHtml(log.nationalOrEmployeeId)}</td></tr>`
                : ''
            }
            ${
              log.stripeReferenceId
                ? `<tr><th>مرجع بوابة الدفع Stripe</th><td dir="ltr" class="mono">${escapeHtml(log.stripeReferenceId)}</td></tr>`
                : ''
            }
            <tr><th>عنوان IP والدولة</th><td dir="ltr" class="mono">${escapeHtml(log.ipAddress)}${log.ipCountry ? ` (${escapeHtml(log.ipCountry)})` : ''}</td></tr>
            <tr><th>الجهاز والمتصفح (User-Agent)</th><td dir="ltr" class="mono small">${escapeHtml(log.userAgent)}</td></tr>
            <tr><th>بصمة النص (SHA-256)</th><td dir="ltr" class="mono small">${escapeHtml(log.docHash)}</td></tr>
            <tr><th>ختم التوثيق الجنائي (HMAC)</th><td dir="ltr" class="mono small">${escapeHtml(log.forensicStampHmac || '—')}</td></tr>
            <tr><th>نص الإقرار الحرفي</th><td>${escapeHtml(log.consentStatementAr)}</td></tr>
            ${
              log.attachedDocumentName
                ? `<tr><th>مستند ورقي/هوية مرفق</th><td>${escapeHtml(log.attachedDocumentName)} (${escapeHtml(log.attachedDocumentAddedAt || '')})</td></tr>`
                : ''
            }
          </table>

          ${
            verbatimText
              ? `<div class="verbatim-box">
                  <div class="verbatim-title">النص التاريخي الحرفي للإصدار (${escapeHtml(log.docVersion)}) وقت التوقيع:</div>
                  <pre class="verbatim-text">${escapeHtml(verbatimText)}</pre>
                </div>`
              : ''
          }
        </section>
      `;
    })
    .join('');

  const cookieHtml = params.cookieConsent
    ? `
      <section class="record-card">
        <h3>سجل تفضيلات ملفات الارتباط المرتبط (GDPR Cookie Consent)</h3>
        <table class="meta-table">
          <tr><th>معرّف الزائر (Visitor ID)</th><td dir="ltr" class="mono">${escapeHtml(params.cookieConsent.visitorId)}</td></tr>
          <tr><th>وضع الاختيار</th><td>${escapeHtml(params.cookieConsent.choiceMode)} (إصدار السياسة ${escapeHtml(params.cookieConsent.policyVersion)})</td></tr>
          <tr><th>الفئات المقبولة</th><td>الضرورية: نعم · الوظيفية: ${params.cookieConsent.functional ? 'نعم' : 'لا'} · التحليلية: ${params.cookieConsent.analytics ? 'نعم' : 'لا'} · التسويقية: ${params.cookieConsent.marketing ? 'نعم' : 'لا'}</td></tr>
          <tr><th>آخر تحديث (UTC)</th><td dir="ltr" class="mono">${escapeHtml(params.cookieConsent.updatedAtUtc)}</td></tr>
        </table>
      </section>
    `
    : '';

  const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(titleHeading)} — ${escapeHtml(params.subjectName)}</title>
  <style>
    @page { size: A4; margin: 16mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Tajawal', 'Cairo', 'Segoe UI', Tahoma, Arial, sans-serif;
      background: #FAF6EE;
      color: #2C221E;
      margin: 0;
      padding: 24px;
      line-height: 1.65;
    }
    .sheet {
      max-width: 860px;
      margin: 0 auto;
      background: #FFFFFF;
      border: 1.5px solid #D8C7B2;
      border-top: 6px solid #C26D4A;
      border-radius: 14px;
      padding: 28px 32px;
    }
    .letterhead {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 1.5px solid #E5D9C8;
      padding-bottom: 16px;
      margin-bottom: 20px;
    }
    .brand h1 { margin: 0; font-size: 22px; color: #2C221E; }
    .brand p { margin: 3px 0 0; font-size: 12px; color: #6B5744; }
    .seal {
      text-align: left;
      font-size: 11px;
      color: #5C4736;
      background: #FAF6EE;
      border: 1px solid #DFD1BE;
      padding: 8px 12px;
      border-radius: 8px;
    }
    h2 { font-size: 16px; color: #C26D4A; margin: 0 0 14px; }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px 18px;
      background: #FAF6EE;
      border: 1px solid #E5D9C8;
      border-radius: 10px;
      padding: 14px 16px;
      margin-bottom: 22px;
      font-size: 12px;
    }
    .summary-grid div span { color: #7A6653; display: block; font-size: 11px; }
    .summary-grid div strong { color: #2C221E; }
    .record-card {
      border: 1px solid #E5D9C8;
      border-right: 4px solid #C26D4A;
      border-radius: 10px;
      padding: 16px 18px;
      margin-bottom: 18px;
      page-break-inside: avoid;
      background: #FFFDF9;
    }
    .record-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
      gap: 12px;
    }
    .record-index { font-size: 11px; color: #7A6653; font-weight: 700; }
    .record-card h3 { margin: 2px 0 0; font-size: 14px; color: #2C221E; }
    .version-tag {
      background: #2C221E;
      color: #FAF6EE;
      padding: 3px 10px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 700;
      white-space: nowrap;
    }
    .meta-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 11.5px;
    }
    .meta-table th, .meta-table td {
      border-top: 1px solid #EFE7DA;
      padding: 6px 8px;
      vertical-align: top;
      text-align: right;
    }
    .meta-table th { width: 32%; color: #6B5744; font-weight: 700; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; word-break: break-all; }
    .small { font-size: 10px; }
    .verbatim-box {
      margin-top: 12px;
      background: #FAF6EE;
      border: 1px solid #E5D9C8;
      border-radius: 8px;
      padding: 10px 12px;
    }
    .verbatim-title { font-size: 11px; font-weight: 700; color: #5C4736; margin-bottom: 6px; }
    .verbatim-text {
      white-space: pre-wrap;
      font-family: inherit;
      font-size: 10.5px;
      margin: 0;
      color: #3E2B1C;
      line-height: 1.65;
    }
    .footer-note {
      margin-top: 22px;
      padding-top: 12px;
      border-top: 1px solid #E5D9C8;
      font-size: 11px;
      color: #6B5744;
      display: flex;
      justify-content: space-between;
    }
    @media print {
      body { background: #FFFFFF; padding: 0; }
      .sheet { border: none; padding: 0; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="letterhead">
      <div class="brand">
        <h1>منصة جذوري — شركة جينيا لاب (GeneaLab LLC)</h1>
        <p>إدارة الامتثال والشئون القانونية · الولايات المتحدة الأمريكية · juthori.com</p>
      </div>
      <div class="seal">
        <div><strong>تاريخ الإصدار (UTC):</strong> ${escapeHtml(nowUtc)}</div>
        <div><strong>أُصدر بواسطة:</strong> ${escapeHtml(params.exportedByName)}</div>
      </div>
    </div>

    <h2>${escapeHtml(titleHeading)}</h2>

    <div class="summary-grid">
      <div><span>الاسم الكامل</span><strong>${escapeHtml(params.subjectName)}</strong></div>
      <div><span>البريد الإلكتروني</span><strong dir="ltr" class="mono">${escapeHtml(params.subjectEmail)}</strong></div>
      <div><span>معرّف الحساب (User ID)</span><strong dir="ltr" class="mono">${escapeHtml(params.subjectUserId)}</strong></div>
      <div><span>${params.subjectKind === 'STAFF' ? 'الصفة الوظيفية' : 'الهاتف / إجمالي الوثائق الموثقة'}</span><strong>${
        params.subjectKind === 'STAFF'
          ? escapeHtml(params.staffRole || 'عضو فريق')
          : `${escapeHtml(params.subjectPhone || '—')} · ${params.consents.length} وثيقة موثقة`
      }</strong></div>
    </div>

    ${rowsHtml || '<p>لا توجد موافقات مسجلة لهذا الحساب حتى تاريخ الإصدار.</p>'}
    ${cookieHtml}

    <div class="footer-note">
      <span>تم استخراج هذا الملف الجنائي مباشرة من سجل الامتثال الموثق (Firebase Firestore + HMAC Forensic Seal).</span>
      <span>Juthori © ${new Date().getFullYear()} GeneaLab LLC</span>
    </div>
  </div>
</body>
</html>`;

  // Render via hidden print iframe (avoiding window.open popup blocks inside iframes)
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentWindow?.document;
  if (iframeDoc) {
    iframeDoc.open();
    iframeDoc.write(html);
    iframeDoc.close();
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        // Fallback download as HTML file if print is blocked
        const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Juthori_Legal_Dossier_${params.subjectKind}_${new Date()
          .toISOString()
          .slice(0, 10)}.html`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } finally {
        setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 2500);
      }
    }, 300);
  }
}

// ============================================================================
// 11. STAFF COMPLIANCE ATTACHMENTS (SERVER API + FIRESTORE + LEGACY MERGE)
// ============================================================================

export function getStaffComplianceFileContentUrl(
  fileId: string,
  download = false
): string {
  const safeId = encodeURIComponent(String(fileId || '').trim());
  return `/api/v1/juthori/compliance/staff-files/${safeId}/content${download ? '?download=1' : ''}`;
}

function normalizeServerFileRow(raw: Record<string, unknown>): ComplianceStaffFileRecord | null {
  const fid = String(raw.file_id || raw.fileId || raw.id || '').trim();
  if (!fid) return null;
  const mime = String(raw.mime_type || raw.mimeType || 'application/pdf').trim().toLowerCase();
  return {
    id: fid,
    fileId: fid,
    memberKey: String(raw.member_key || raw.memberKey || '').trim(),
    memberEmail: String(raw.member_email || raw.memberEmail || '').trim().toLowerCase(),
    memberName: String(raw.member_name || raw.memberName || '').trim() || undefined,
    originalName: String(raw.original_name || raw.originalName || 'مستند_امتثال.pdf').trim(),
    mimeType: mime,
    docType: String(raw.doc_type || raw.docType || 'SIGNED_CONTRACT').trim(),
    sizeBytes: typeof raw.size_bytes === 'number'
      ? raw.size_bytes
      : typeof raw.sizeBytes === 'number'
        ? raw.sizeBytes
        : undefined,
    contentUrl: String(raw.content_url || raw.contentUrl || getStaffComplianceFileContentUrl(fid, false)),
    downloadUrl: String(raw.download_url || raw.downloadUrl || getStaffComplianceFileContentUrl(fid, true)),
    inlineDataUrl: typeof raw.inlineDataUrl === 'string' && raw.inlineDataUrl ? raw.inlineDataUrl : undefined,
    storageSource: (raw.storageSource as ComplianceStaffFileRecord['storageSource']) || 'server',
    uploadedByName: String(raw.uploaded_by_name || raw.uploadedByName || '').trim() || undefined,
    uploadedByRole: String(raw.uploaded_by_role || raw.uploadedByRole || '').trim() || undefined,
    uploadedAtUtc: String(raw.uploaded_at_utc || raw.uploadedAtUtc || new Date().toISOString()),
  };
}

export async function fetchAllStaffComplianceFiles(): Promise<ComplianceStaffFileRecord[]> {
  const merged = new Map<string, ComplianceStaffFileRecord>();

  // 1. Seed from local cache
  for (const cached of readLocalJson<ComplianceStaffFileRecord[]>(LOCAL_STAFF_FILES_KEY, [])) {
    if (cached?.fileId) merged.set(cached.fileId, cached);
  }

  // 2. Fetch from Express / German backend server routes
  const endpoints = [
    `/api/v1/juthori/compliance/staff-files?t=${Date.now()}`,
    `${JUTHORI_COMPLIANCE_STAFF_FILES_URL}?t=${Date.now()}`,
  ];
  for (const url of endpoints) {
    try {
      const resp = await fetchJuthoriWithTimeout(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        timeoutMs: 4000,
      });
      const parsed = await safeParseJsonResponse<{
        ok?: boolean;
        files?: Array<Record<string, unknown>>;
        items?: Array<Record<string, unknown>>;
      }>(resp);
      if (parsed.ok && parsed.data) {
        const list = Array.isArray(parsed.data.files)
          ? parsed.data.files
          : Array.isArray(parsed.data.items)
            ? parsed.data.items
            : [];
        for (const item of list) {
          const norm = normalizeServerFileRow(item);
          if (norm) {
            const existing = merged.get(norm.fileId);
            merged.set(norm.fileId, {
              ...existing,
              ...norm,
              inlineDataUrl: norm.inlineDataUrl || existing?.inlineDataUrl,
            });
          }
        }
        break;
      }
    } catch {
      // Try next endpoint
    }
  }

  // 3. Merge Firestore `compliance_staff_files`
  const readDbs = getCandidateReadDbs(false);
  for (const targetDb of readDbs) {
    try {
      const snap = await withTimeout(
        getDocs(query(collection(targetDb, 'compliance_staff_files'), limit(300))),
        4500
      );
      snap.docs.forEach((d) => {
        const norm = normalizeServerFileRow({ id: d.id, ...(d.data() as Record<string, unknown>) });
        if (norm) {
          const existing = merged.get(norm.fileId);
          merged.set(norm.fileId, {
            ...norm,
            ...existing,
            contentUrl: existing?.contentUrl || norm.contentUrl,
            downloadUrl: existing?.downloadUrl || norm.downloadUrl,
            inlineDataUrl: norm.inlineDataUrl || existing?.inlineDataUrl,
          });
        }
      });
      if (snap.docs.length > 0) break;
    } catch (err) {
      logComplianceFirestoreError(err, OperationType.LIST, 'compliance_staff_files');
    }
  }

  const list = Array.from(merged.values()).sort((a, b) =>
    String(b.uploadedAtUtc || '').localeCompare(String(a.uploadedAtUtc || ''))
  );
  writeLocalJson(LOCAL_STAFF_FILES_KEY, list.slice(0, 300));
  return list;
}

export async function uploadStaffComplianceFile(params: {
  memberKey: string;
  memberEmail: string;
  memberName?: string;
  originalName: string;
  mimeType: string;
  fileBase64: string;
  dataUrl?: string;
  docType: string;
  sizeBytes?: number;
  actorName: string;
  actorRole: string;
}): Promise<ComplianceStaffFileRecord> {
  if (!isComplianceAuthorizedRole(params.actorRole)) {
    throw new Error('صلاحية رفع مستندات الفريق محصورة بإدارة الامتثال فقط.');
  }

  const cleanMime = String(params.mimeType || 'application/pdf').trim().toLowerCase();
  const payload = {
    member_key: params.memberKey.trim() || params.memberEmail.trim().toLowerCase(),
    member_email: params.memberEmail.trim().toLowerCase(),
    member_name: (params.memberName || '').trim(),
    original_name: params.originalName.trim().slice(0, 200),
    mime_type: cleanMime,
    doc_type: params.docType.trim().slice(0, 80) || 'SIGNED_CONTRACT',
    file_base64: params.fileBase64,
    uploaded_by_name: params.actorName.trim().slice(0, 140),
    uploaded_by_role: params.actorRole.trim().slice(0, 80),
  };

  let uploadedRecord: ComplianceStaffFileRecord | null = null;
  let lastErrorMsg = '';

  const uploadEndpoints = [
    '/api/v1/juthori/compliance/staff-files/upload',
    JUTHORI_COMPLIANCE_STAFF_FILES_UPLOAD_URL,
  ];

  for (const url of uploadEndpoints) {
    try {
      const resp = await fetchJuthoriWithTimeout(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
        timeoutMs: 12000,
      });
      const parsed = await safeParseJsonResponse<{
        ok?: boolean;
        file?: Record<string, unknown>;
        error?: string;
      }>(resp);
      if (parsed.ok && parsed.data?.ok && parsed.data.file) {
        uploadedRecord = normalizeServerFileRow(parsed.data.file);
        if (uploadedRecord) break;
      } else if (parsed.data?.error) {
        lastErrorMsg = parsed.data.error;
      }
    } catch (err) {
      lastErrorMsg = err instanceof Error ? err.message : String(err);
    }
  }

  const nowUtc = new Date().toISOString();
  const fallbackId = `sf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  if (!uploadedRecord) {
    // Allow Firestore inline fallback if file is small enough (< 320 KB dataUrl)
    if (params.dataUrl && params.dataUrl.length <= 340000) {
      uploadedRecord = {
        id: fallbackId,
        fileId: fallbackId,
        memberKey: payload.member_key,
        memberEmail: payload.member_email,
        memberName: payload.member_name || undefined,
        originalName: payload.original_name,
        mimeType: cleanMime,
        docType: payload.doc_type,
        sizeBytes: params.sizeBytes,
        inlineDataUrl: params.dataUrl,
        storageSource: 'firestore',
        uploadedByName: payload.uploaded_by_name,
        uploadedByRole: payload.uploaded_by_role,
        uploadedAtUtc: nowUtc,
      };
    } else {
      throw new Error(lastErrorMsg || 'تعذر رفع المرفق إلى الخادم. يرجى المحاولة مجدداً.');
    }
  } else {
    uploadedRecord = {
      ...uploadedRecord,
      inlineDataUrl:
        params.dataUrl && params.dataUrl.length <= 340000
          ? params.dataUrl
          : undefined,
      storageSource:
        params.dataUrl && params.dataUrl.length <= 340000 ? 'hybrid' : 'server',
    };
  }

  // Persist compact reference in Firestore `compliance_staff_files`
  const firestorePayload = stripUndefined({
    id: uploadedRecord.fileId.slice(0, 128),
    fileId: uploadedRecord.fileId.slice(0, 128),
    memberKey: uploadedRecord.memberKey.slice(0, 160),
    memberEmail: uploadedRecord.memberEmail.slice(0, 140),
    memberName: uploadedRecord.memberName?.slice(0, 160),
    originalName: uploadedRecord.originalName.slice(0, 220),
    mimeType: uploadedRecord.mimeType,
    docType: uploadedRecord.docType.slice(0, 80),
    sizeBytes:
      typeof uploadedRecord.sizeBytes === 'number'
        ? Math.max(0, Math.min(10485760, Math.round(uploadedRecord.sizeBytes)))
        : undefined,
    contentUrl: uploadedRecord.contentUrl?.slice(0, 500),
    downloadUrl: uploadedRecord.downloadUrl?.slice(0, 500),
    inlineDataUrl:
      uploadedRecord.inlineDataUrl && uploadedRecord.inlineDataUrl.length <= 350000
        ? uploadedRecord.inlineDataUrl
        : undefined,
    storageSource:
      uploadedRecord.storageSource === 'legacy'
        ? 'firestore'
        : uploadedRecord.storageSource || 'server',
    uploadedByName: uploadedRecord.uploadedByName?.slice(0, 160),
    uploadedByRole: uploadedRecord.uploadedByRole?.slice(0, 80),
    uploadedAtUtc: uploadedRecord.uploadedAtUtc.slice(0, 60),
  });

  const writeDbs = getCandidateWriteDbs(false);
  await Promise.allSettled(
    writeDbs.map(async (targetDb) => {
      try {
        await withTimeout(
          setDoc(
            doc(targetDb, 'compliance_staff_files', firestorePayload.id),
            firestorePayload as unknown as Record<string, unknown>
          ),
          5000
        );
      } catch (err) {
        logComplianceFirestoreError(
          err,
          OperationType.CREATE,
          `compliance_staff_files/${firestorePayload.id}`
        );
      }
    })
  );

  // Update local cache
  const existingLocal = readLocalJson<ComplianceStaffFileRecord[]>(
    LOCAL_STAFF_FILES_KEY,
    []
  ).filter((f) => f.fileId !== uploadedRecord!.fileId);
  writeLocalJson(LOCAL_STAFF_FILES_KEY, [uploadedRecord, ...existingLocal].slice(0, 300));
  dispatchComplianceSyncEvent();
  return uploadedRecord;
}

export async function deleteStaffComplianceFile(params: {
  fileId: string;
  legacyConsentDocId?: string;
  actorRole: string;
}): Promise<void> {
  if (!isComplianceAuthorizedRole(params.actorRole)) {
    throw new Error('صلاحية حذف المرفقات محصورة بإدارة الامتثال فقط.');
  }

  const safeId = String(params.fileId || '').trim();

  // 1. Delete from server endpoint (unless it's a pure legacy consent attachment)
  if (safeId && !params.legacyConsentDocId) {
    try {
      await fetchJuthoriWithTimeout(
        `/api/v1/juthori/compliance/staff-files/${encodeURIComponent(safeId)}`,
        { method: 'DELETE', timeoutMs: 5000 }
      );
    } catch {
      // Continue cleanup in Firestore and cache
    }
  }

  // 2. Delete from Firestore `compliance_staff_files` (or clear legacy attachment fields on `compliance_consent_logs`)
  const writeDbs = getCandidateWriteDbs(false);
  await Promise.allSettled(
    writeDbs.map(async (targetDb) => {
      try {
        if (params.legacyConsentDocId) {
          await withTimeout(
            updateDoc(doc(targetDb, 'compliance_consent_logs', params.legacyConsentDocId), {
              attachedDocumentUrl: '',
              attachedDocumentName: '',
              attachedDocumentType: '',
              attachedDocumentAddedAt: '',
              attachedDocumentAddedBy: '',
            }),
            5000
          );
        } else if (safeId) {
          await withTimeout(
            deleteDoc(doc(targetDb, 'compliance_staff_files', safeId)),
            5000
          );
        }
      } catch (err) {
        logComplianceFirestoreError(
          err,
          OperationType.DELETE,
          params.legacyConsentDocId
            ? `compliance_consent_logs/${params.legacyConsentDocId}`
            : `compliance_staff_files/${safeId}`
        );
      }
    })
  );

  // 3. Update local caches
  if (params.legacyConsentDocId) {
    const updatedLogs = readLocalJson<ComplianceConsentLogRecord[]>(
      LOCAL_CONSENT_LOGS_KEY,
      []
    ).map((l) =>
      l.id === params.legacyConsentDocId
        ? {
            ...l,
            attachedDocumentUrl: '',
            attachedDocumentName: '',
            attachedDocumentType: '',
            attachedDocumentAddedAt: '',
            attachedDocumentAddedBy: '',
          }
        : l
    );
    writeLocalJson(LOCAL_CONSENT_LOGS_KEY, updatedLogs);
  } else {
    const updatedFiles = readLocalJson<ComplianceStaffFileRecord[]>(
      LOCAL_STAFF_FILES_KEY,
      []
    ).filter((f) => f.fileId !== safeId && f.id !== safeId);
    writeLocalJson(LOCAL_STAFF_FILES_KEY, updatedFiles);
  }
  dispatchComplianceSyncEvent();
}

export function printAttachmentInline(params: {
  title: string;
  url: string;
  mimeType: string;
}): void {
  const isPdf = params.mimeType.toLowerCase().includes('pdf') || params.url.startsWith('data:application/pdf');
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '1px';
  iframe.style.height = '1px';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 4000);
  };

  if (isPdf) {
    iframe.onload = () => {
      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          // Ignore print block
        } finally {
          cleanup();
        }
      }, 350);
    };
    iframe.src = params.url;
    return;
  }

  // Image inline print wrapper (never uses window.open)
  const safeUrl = escapeHtml(params.url);
  const safeTitle = escapeHtml(params.title || 'مستند امتثال');
  const docHtml = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  <style>
    @page { margin: 12mm; }
    body { margin: 0; padding: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #fff; font-family: Tahoma, Arial, sans-serif; }
    h1 { font-size: 13px; color: #2C221E; margin: 0 0 10px; }
    img { max-width: 100%; max-height: 92vh; object-fit: contain; }
  </style>
</head>
<body>
  <h1>${safeTitle}</h1>
  <img src="${safeUrl}" alt="${safeTitle}" />
</body>
</html>`;

  const idoc = iframe.contentWindow?.document;
  if (idoc) {
    idoc.open();
    idoc.write(docHtml);
    idoc.close();
    const imgEl = idoc.querySelector('img');
    const triggerPrint = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        // Ignore
      } finally {
        cleanup();
      }
    };
    if (imgEl && !imgEl.complete) {
      imgEl.onload = () => setTimeout(triggerPrint, 150);
      imgEl.onerror = () => cleanup();
    } else {
      setTimeout(triggerPrint, 250);
    }
  } else {
    cleanup();
  }
}

// ============================================================================
// 12. UNIFIED TEAM MEMBERS & REGISTERED CUSTOMERS FETCHERS (ZERO EXCLUSION)
// ============================================================================

const KNOWN_STAFF_ROLES_SET = new Set([
  'المايسترو',
  'مدير عام',
  'المدير العام',
  'مدير الشئون القانونية',
  'مدير الشؤون القانونية',
  'مدير البحوث',
  'باحث أول',
  'باحث',
  'باحث متعاون',
  'خدمة العملاء',
  'مدير خدمة العملاء',
  'المحاسبة والماليات',
  'مدير المحاسبة',
  'محاسب',
  'محرر المركز المعرفي',
  'مدير التحرير',
  'admin',
  'staff',
  'maestro',
  'general_manager',
  'legal_director',
  'researcher',
]);

function extractLegacyAttachmentsFromDoc(
  raw: Record<string, unknown>,
  memberKey: string,
  memberEmail: string,
  memberName: string
): ComplianceStaffFileRecord[] {
  const out: ComplianceStaffFileRecord[] = [];
  const pushUrl = (urlVal: unknown, nameFallback: string, docType: string, idx: number) => {
    const urlStr = typeof urlVal === 'string' ? urlVal.trim() : '';
    if (!urlStr) return;
    const isPdf = urlStr.toLowerCase().includes('application/pdf') || urlStr.toLowerCase().endsWith('.pdf');
    out.push({
      id: `leg_doc_${memberKey}_${docType}_${idx}`,
      fileId: `leg_doc_${memberKey}_${docType}_${idx}`,
      memberKey,
      memberEmail,
      memberName,
      originalName: nameFallback,
      mimeType: isPdf ? 'application/pdf' : 'image/png',
      docType,
      contentUrl: urlStr,
      downloadUrl: urlStr,
      inlineDataUrl: urlStr.startsWith('data:') ? urlStr : undefined,
      storageSource: 'legacy',
      uploadedAtUtc: String(raw.updatedAt || raw.createdAt || new Date().toISOString()),
    });
  };

  pushUrl(raw.attachedDocumentUrl, String(raw.attachedDocumentName || 'مستند مرفق'), String(raw.attachedDocumentType || 'SIGNED_CONTRACT'), 0);
  pushUrl(raw.signedPdfUrl, 'العقد الموقّع (PDF)', 'SIGNED_CONTRACT', 1);
  pushUrl(raw.fileDataUrl, String(raw.fileName || 'ملف مرفق'), 'SIGNED_CONTRACT', 2);
  pushUrl(raw.idDocUrl, 'صورة الهوية الرسمية', 'ID_DOCUMENT', 3);

  if (Array.isArray(raw.attachments)) {
    raw.attachments.forEach((att, idx) => {
      if (typeof att === 'string') {
        pushUrl(att, `مرفق ${idx + 1}`, 'SIGNED_CONTRACT', 10 + idx);
      } else if (att && typeof att === 'object') {
        const aObj = att as Record<string, unknown>;
        pushUrl(
          aObj.url || aObj.fileDataUrl || aObj.dataUrl || aObj.contentUrl,
          String(aObj.name || aObj.originalName || `مرفق ${idx + 1}`),
          String(aObj.docType || aObj.type || 'SIGNED_CONTRACT'),
          10 + idx
        );
      }
    });
  }
  return out;
}

export async function fetchUnifiedComplianceStaffList(
  seedStaffList: TeamMemberRecord[] = []
): Promise<UnifiedComplianceStaffMember[]> {
  const byEmailOrId = new Map<string, UnifiedComplianceStaffMember>();

  const upsertMember = (raw: Record<string, unknown>) => {
    const email = String(raw.email || '').trim().toLowerCase();
    const id = String(raw.id || raw.uid || email || '').trim();
    if (!email && !id) return;
    const dedupKey = email || id;
    const existing = byEmailOrId.get(dedupKey);
    const name = String(raw.name || raw.fullName || raw.displayName || existing?.name || email || 'عضو فريق').trim();
    const role = String(raw.role || existing?.role || 'باحث').trim();
    const rawStatusStr = String(raw.status || '').trim();
    const status: 'نشط' | 'موقوف' =
      rawStatusStr === 'موقوف' || rawStatusStr.toLowerCase() === 'suspended' || raw.suspended === true
        ? 'موقوف'
        : 'نشط';

    const extractedLegacy = extractLegacyAttachmentsFromDoc(raw, id || dedupKey, email, name);
    const mergedLegacyMap = new Map<string, ComplianceStaffFileRecord>();
    (existing?.legacyAttachments || []).forEach((a) => mergedLegacyMap.set(a.fileId, a));
    extractedLegacy.forEach((a) => mergedLegacyMap.set(a.fileId, a));

    byEmailOrId.set(dedupKey, {
      id: existing?.id || id,
      uid: String(raw.uid || existing?.uid || existing?.id || id),
      name,
      email: email || existing?.email || '',
      role: role as TeamMemberRecord['role'],
      status: rawStatusStr ? status : existing?.status || 'نشط',
      passwordHash: String(raw.passwordHash || existing?.passwordHash || ''),
      assignedTickets: typeof raw.assignedTickets === 'number' ? raw.assignedTickets : existing?.assignedTickets || 0,
      completedTickets: typeof raw.completedTickets === 'number' ? raw.completedTickets : existing?.completedTickets || 0,
      avgCompletionTime: String(raw.avgCompletionTime || existing?.avgCompletionTime || '—'),
      permissions: Array.isArray(raw.permissions) ? (raw.permissions as string[]) : existing?.permissions || [],
      createdAt: String(raw.createdAt || existing?.createdAt || ''),
      legacyAttachments: Array.from(mergedLegacyMap.values()),
    });
  };

  // 1. Seed from prop (`AdminStaffPortal`'s loaded teamMembers)
  seedStaffList.forEach((m) => upsertMember(m as unknown as Record<string, unknown>));

  // 2. Fetch via the exact canonical `fetchAllTeamMembersFromFirebase()` used in Users & Permissions
  try {
    const canonicalTeam = await fetchAllTeamMembersFromFirebase();
    canonicalTeam.forEach((m) => upsertMember(m as unknown as Record<string, unknown>));
  } catch (err) {
    logComplianceFirestoreError(err, OperationType.LIST, 'team_members');
  }

  // 3. Direct live scan of `team_members` across candidate read DBs to guarantee zero missing records
  const readDbs = getCandidateReadDbs(false);
  for (const targetDb of readDbs) {
    try {
      const snap = await withTimeout(
        getDocs(query(collection(targetDb, 'team_members'), limit(200))),
        4500
      );
      snap.docs.forEach((d) => {
        upsertMember({ id: d.id, ...(d.data() as Record<string, unknown>) });
      });
      if (snap.docs.length > 0) break;
    } catch (err) {
      logComplianceFirestoreError(err, OperationType.LIST, 'team_members');
    }
  }

  // 4. Also check `users` docs flagged as staff/admin/researcher (if any exist outside `team_members`)
  for (const targetDb of readDbs) {
    try {
      const snap = await withTimeout(
        getDocs(query(collection(targetDb, 'users'), limit(300))),
        4500
      );
      snap.docs.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        const roleStr = String(data.role || data.staffRole || '').trim();
        const isStaffDoc =
          data.isStaff === true ||
          KNOWN_STAFF_ROLES_SET.has(roleStr) ||
          KNOWN_STAFF_ROLES_SET.has(roleStr.toLowerCase());
        if (isStaffDoc) {
          upsertMember({
            ...data,
            id: d.id,
            uid: d.id,
            name: String(data.fullName || data.name || data.displayName || ''),
            email: String(data.email || ''),
            role: roleStr || 'باحث',
            status: data.status === 'موقوف' || data.suspended === true ? 'موقوف' : 'نشط',
          });
        }
      });
      if (snap.docs.length > 0) break;
    } catch {
      // Ignore if users collection isn't accessible in this context
    }
  }

  return Array.from(byEmailOrId.values()).sort((a, b) => {
    const rank = (role: string) => {
      if (role === 'المايسترو') return 1;
      if (isExemptFromStaffSigning(role)) return 2;
      if (role.includes('القانونية')) return 3;
      return 10;
    };
    const diff = rank(a.role) - rank(b.role);
    return diff !== 0 ? diff : a.name.localeCompare(b.name, 'ar');
  });
}

function isCorporateStaffAccount(email: string, userId: string, staffEmailSet: Set<string>): boolean {
  const cleanEmail = email.trim().toLowerCase();
  const cleanId = userId.trim().toLowerCase();
  if (cleanId.startsWith('team_') || cleanId === 'usr_maestro_kareem') return true;
  if (cleanEmail && staffEmailSet.has(cleanEmail)) return true;
  if (cleanEmail.endsWith('@adamresearchcenter.net')) return true;
  if (
    [
      'hassan.almuqit@juthori.com',
      'kareem@juthori.com',
      'info@juthori.com',
      'admin@juthori.com',
    ].includes(cleanEmail)
  ) {
    return true;
  }
  return false;
}

export async function fetchUnifiedComplianceCustomersList(options?: {
  seedOrders?: CustomerOrderRecord[];
  staffEmails?: string[];
}): Promise<UnifiedComplianceCustomerRecord[]> {
  const staffEmailSet = new Set(
    (options?.staffEmails || []).map((e) => String(e || '').trim().toLowerCase()).filter(Boolean)
  );
  const merged = new Map<string, UnifiedComplianceCustomerRecord>();

  const upsertCustomer = (rec: UnifiedComplianceCustomerRecord) => {
    const cleanEmail = (rec.email || '').trim().toLowerCase();
    const cleanId = (rec.userId || '').trim();
    if (!cleanEmail && !cleanId) return;
    if (isCorporateStaffAccount(cleanEmail, cleanId, staffEmailSet)) return;
    const key = cleanEmail || cleanId;
    const prev = merged.get(key);
    merged.set(key, {
      userId: prev?.userId || cleanId || key,
      fullName:
        (rec.fullName && rec.fullName !== 'عميل مسجل' ? rec.fullName : prev?.fullName) ||
        cleanEmail ||
        'عميل مسجل',
      email: cleanEmail || prev?.email || '',
      phone: rec.phone || prev?.phone || '',
      accountType: rec.accountType || prev?.accountType,
      createdAt: prev?.createdAt || rec.createdAt,
      source: prev?.source === 'users' ? 'users' : rec.source,
    });
  };

  // 1. Live Firestore `users` collection (all registered platform customers)
  const readDbs = getCandidateReadDbs(false);
  for (const targetDb of readDbs) {
    try {
      const snap = await withTimeout(
        getDocs(query(collection(targetDb, 'users'), limit(500))),
        5000
      );
      snap.docs.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        const roleStr = String(data.role || '').trim();
        if (data.isStaff === true || KNOWN_STAFF_ROLES_SET.has(roleStr)) return;
        const email = String(data.email || '').trim().toLowerCase();
        const fullName = String(
          data.fullName || data.name || data.displayName || data.familyName || email || 'عميل مسجل'
        ).trim();
        upsertCustomer({
          userId: d.id,
          fullName,
          email,
          phone: String(data.phone || data.phoneNumber || '').trim() || undefined,
          accountType: String(data.accountType || data.plan || '').trim() || undefined,
          createdAt: String(data.createdAt || data.joinedAt || '').trim() || undefined,
          source: 'users',
        });
      });
      if (snap.docs.length > 0) break;
    } catch (err) {
      logComplianceFirestoreError(err, OperationType.LIST, 'users');
    }
  }

  // 2. Seed orders passed from AdminStaffPortal + live `customer_orders`
  const ordersToProcess: CustomerOrderRecord[] = [...(options?.seedOrders || [])];
  try {
    const liveOrders = await fetchAllCustomerOrdersFromFirebase();
    ordersToProcess.push(...liveOrders);
  } catch (err) {
    logComplianceFirestoreError(err, OperationType.LIST, 'customer_orders');
  }

  for (const ord of ordersToProcess) {
    const email = String(ord.email || '').trim().toLowerCase();
    const uid = String(ord.userId || ord.id || '').trim();
    const fullName = String(ord.fullName || ord.familyName || email || 'عميل مسجل').trim();
    upsertCustomer({
      userId: uid || email,
      fullName,
      email,
      phone: String(ord.phone || '').trim() || undefined,
      accountType: ord.accountStatus || undefined,
      createdAt: String(ord.createdAt || '').trim() || undefined,
      source: 'orders',
    });
  }

  return Array.from(merged.values()).sort((a, b) =>
    a.fullName.localeCompare(b.fullName, 'ar')
  );
}

// ============================================================================
// 13. LIVE FIRESTORE SUBSCRIPTIONS (AUTO-REFRESH WITHOUT MANUAL BUTTON)
// ============================================================================

export function subscribeToComplianceRealtime(callbacks: {
  onDocumentsChange?: (docs: LegalDocumentRecord[]) => void;
  onVersionsChange?: (versions: LegalDocumentVersionRecord[]) => void;
  onConsentLogsChange?: (logs: ComplianceConsentLogRecord[]) => void;
  onCookieLogsChange?: (cookies: CookieConsentLogRecord[]) => void;
  onStaffFilesChange?: (files: ComplianceStaffFileRecord[]) => void;
  onTeamMembersChange?: () => void;
}): Unsubscribe {
  const targetDb = getPreferredStaffOrCustomerDb();
  const unsubs: Unsubscribe[] = [];

  try {
    if (callbacks.onDocumentsChange) {
      unsubs.push(
        onSnapshot(
          query(collection(targetDb, 'legal_documents'), limit(50)),
          (snap) => {
            if (snap.empty) return;
            const rows = snap.docs
              .map((d) => d.data() as LegalDocumentRecord)
              .filter((r) => Boolean(r?.docCode));
            if (rows.length > 0) {
              const orderIndex = new Map<string, number>();
              OFFICIAL_JUTHORI_LEGAL_TEMPLATES.forEach((tpl, idx) =>
                orderIndex.set(tpl.docCode, idx)
              );
              rows.sort(
                (a, b) => (orderIndex.get(a.docCode) ?? 99) - (orderIndex.get(b.docCode) ?? 99)
              );
              callbacks.onDocumentsChange?.(rows);
            }
          },
          (err) => logComplianceFirestoreError(err, OperationType.LIST, 'legal_documents')
        )
      );
    }

    if (callbacks.onVersionsChange) {
      unsubs.push(
        onSnapshot(
          query(collection(targetDb, 'legal_document_versions'), limit(250)),
          (snap) => {
            if (snap.empty) return;
            const rows = snap.docs
              .map((d) => d.data() as LegalDocumentVersionRecord)
              .filter((r) => Boolean(r?.id))
              .sort((a, b) => (b.publishedAtUtc || '').localeCompare(a.publishedAtUtc || ''));
            callbacks.onVersionsChange?.(rows);
          },
          (err) => logComplianceFirestoreError(err, OperationType.LIST, 'legal_document_versions')
        )
      );
    }

    if (callbacks.onConsentLogsChange) {
      unsubs.push(
        onSnapshot(
          query(collection(targetDb, 'compliance_consent_logs'), limit(400)),
          (snap) => {
            const rows = snap.docs
              .map((d) => d.data() as ComplianceConsentLogRecord)
              .filter((r) => Boolean(r?.id))
              .sort((a, b) => (b.signedAtUtc || '').localeCompare(a.signedAtUtc || ''));
            callbacks.onConsentLogsChange?.(rows);
          },
          (err) => logComplianceFirestoreError(err, OperationType.LIST, 'compliance_consent_logs')
        )
      );
    }

    if (callbacks.onCookieLogsChange) {
      unsubs.push(
        onSnapshot(
          query(collection(targetDb, 'cookie_consent_logs'), limit(400)),
          (snap) => {
            const rows = snap.docs
              .map((d) => d.data() as CookieConsentLogRecord)
              .filter((r) => Boolean(r?.id))
              .sort((a, b) => (b.updatedAtUtc || '').localeCompare(a.updatedAtUtc || ''));
            callbacks.onCookieLogsChange?.(rows);
          },
          (err) => logComplianceFirestoreError(err, OperationType.LIST, 'cookie_consent_logs')
        )
      );
    }

    if (callbacks.onStaffFilesChange) {
      unsubs.push(
        onSnapshot(
          query(collection(targetDb, 'compliance_staff_files'), limit(300)),
          (snap) => {
            const rows = snap.docs
              .map((d) => normalizeServerFileRow({ id: d.id, ...(d.data() as Record<string, unknown>) }))
              .filter((r): r is ComplianceStaffFileRecord => Boolean(r))
              .sort((a, b) => (b.uploadedAtUtc || '').localeCompare(a.uploadedAtUtc || ''));
            callbacks.onStaffFilesChange?.(rows);
          },
          (err) => logComplianceFirestoreError(err, OperationType.LIST, 'compliance_staff_files')
        )
      );
    }

    if (callbacks.onTeamMembersChange) {
      unsubs.push(
        onSnapshot(
          query(collection(targetDb, 'team_members'), limit(200)),
          () => {
            callbacks.onTeamMembersChange?.();
          },
          (err) => logComplianceFirestoreError(err, OperationType.LIST, 'team_members')
        )
      );
    }
  } catch (err) {
    logComplianceFirestoreError(err, OperationType.LIST, 'compliance_realtime');
  }

  return () => {
    unsubs.forEach((u) => {
      try {
        u();
      } catch {
        // Ignore cleanup errors
      }
    });
  };
}

