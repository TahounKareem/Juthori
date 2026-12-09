import {
  JUTHORI_PUBLIC_CMS_FEED_URL,
  fetchJuthoriWithTimeout,
  safeParseJsonResponse,
} from '../config/juthoriApiConfig';
import { JUTHORI_MEDIA } from '../assets/media';
import type { KnowledgeArticleRecord, KnowledgeContentType } from './firestoreService';
import {
  fetchHomepageFeaturedArticleIds,
  fetchKnowledgeArticlesFromFirebase,
  resolveHomepageSelectedArticles,
} from './firestoreService';

export interface PublicCmsFeedArticlePayload {
  id: string;
  title: string;
  excerpt: string;
  description?: string;
  summary?: string;
  content: string;
  imageUrl: string;
  coverImage: string;
  coverImageUrl?: string;
  category: string;
  section?: string;
  subCategory: string;
  filter?: string;
  type?: KnowledgeContentType;
  publishedAt: string;
  publishDate?: string;
  createdAt?: string;
  updatedAt?: string;
  readTime: string;
  duration?: string;
  author: string;
  authorName?: string;
  editor?: string;
  imageCaption?: string;
  imageCopyright?: string;
  coverTextOverlay?: string;
  videoUrl?: string;
  status: 'published';
}

export interface PublicCmsFeedResponse {
  ok: boolean;
  featured_ids: string[];
  featured_articles: PublicCmsFeedArticlePayload[];
  published_articles: PublicCmsFeedArticlePayload[];
  updated_at?: string;
}

function stripHtmlForExcerpt(raw?: string | null): string {
  if (!raw) return '';
  return raw
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&laquo;/gi, '«')
    .replace(/&raquo;/gi, '»')
    .replace(/\s+/g, ' ')
    .trim();
}

function estimateArticleReadTime(article: Partial<KnowledgeArticleRecord>): string {
  if (article.type === 'فيديو' && article.duration?.trim()) {
    return article.duration.trim();
  }
  const plain = stripHtmlForExcerpt(
    article.content || article.description || article.summary || ''
  );
  const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
  const minutes = Math.max(2, Math.min(20, Math.round(words / 180)));
  return `${minutes} دقائق قراءة`;
}

function buildCleanExcerpt(article: Partial<KnowledgeArticleRecord>, maxChars = 220): string {
  const source =
    stripHtmlForExcerpt(article.description) ||
    stripHtmlForExcerpt(article.summary) ||
    stripHtmlForExcerpt(article.content);
  if (!source) {
    return 'دراسة معرفية محققة من إصدارات المركز المعرفي في منصة جذوري لتوثيق الأنساب والتاريخ العربي.';
  }
  if (source.length <= maxChars) return source;
  const sliced = source.slice(0, maxChars);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 100 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

/**
 * Layer-3 Built-In Foundational Knowledge Articles (guaranteed defense-in-depth fallback
 * so public visitors NEVER encounter an empty Knowledge Center or hidden Homepage showcase).
 */
export const FOUNDATIONAL_KNOWLEDGE_ARTICLES: KnowledgeArticleRecord[] = [
  {
    id: 'juthori_foundational_manuscripts_01',
    title: 'منهج التحقيق النَّسبي: كيف نقرأ المخطوطات ومشجرات الأسر العربية؟',
    section: 'قراءات ومراجع',
    filter: 'مخطوطات',
    type: 'مقال',
    description:
      'قراءة منهجية في أصول مقابلة المصادر التاريخية وكتب الأنساب المعتمدة، وضوابط التمييز بين التواتر الموثّق والروايات المتداولة عند بناء السلسلة العائلية.',
    category: 'قراءات ومراجع - مخطوطات',
    summary:
      'قراءة منهجية في أصول مقابلة المصادر التاريخية وكتب الأنساب المعتمدة، وضوابط التمييز بين التواتر الموثّق والروايات المتداولة.',
    content:
      '<p>يُعدّ التحقيق النَّسبي علماً تراكمياً يقوم على الجمع الدقيق بين المرويات العائلية المحفوظة في الصدور، والوثائق الشرعية والمخطوطات التاريخية وكتب التراجم والبلدان.</p><p>في منهجية منصة «جذوري»، لا يُعتمد أي اتصال نسبي بمجرد تشابه الأسماء أو الألقاب، بل يُفحص السياق الجغرافي والتاريخي للأسرة عبر أربع ركائز متكاملة: تطابق سلسلة الآباء والأجداد، والموطن الأصلي ومحطات الهجرة، وتقاطع الشواهد في أكثر من مصدر محقّق، وتوثيق الفروع والأعقاب بأسمائها الصريحة.</p><p>إن حفظ الوثيقة العائلية القديمة—سواء كانت حجة وقف أو صك مبايعة أو مشجرة مخطوطة—يمثل الجسر الأوثق الذي يربط الذاكرة المعاصرة بأمهات كتب الأنساب والتاريخ العربي.</p>',
    author: 'هيئة تحرير المركز المعرفي',
    editor: 'هيئة التحقيق النَّسبي — جذوري',
    authorName: 'هيئة تحرير المركز المعرفي',
    publishDate: '2026-03-18',
    coverImageUrl: JUTHORI_MEDIA.manuscriptScroll,
    status: 'published',
    createdAt: '2026-03-18T09:00:00.000Z',
    updatedAt: '2026-03-18T09:00:00.000Z',
  },
  {
    id: 'juthori_foundational_migrations_02',
    title: 'خرائط الهجرات العربية: كيف تشكّلت الحواضر وامتدت فروع القبائل عبر الأقاليم؟',
    section: 'عالَم الأنساب',
    filter: 'اكتشافات',
    type: 'مقال',
    description:
      'تتبع تاريخي لأبرز مسارات انتقال الأسر والبطون العربية من الجزيرة العربية إلى بلاد الشام ومصر والعراق والمغرب العربي، وأثر الجغرافيا في حفظ الأنساب.',
    category: 'عالَم الأنساب - اكتشافات',
    summary:
      'تتبع تاريخي لأبرز مسارات انتقال الأسر والبطون العربية من الجزيرة العربية إلى الأقاليم العربية وأثر الجغرافيا في حفظ الأنساب.',
    content:
      '<p>لم تكن حركة القبائل والأسر العربية عبر القرون انتقالاً عشوائياً، بل ارتبطت بمسارات التجارة والعلم والفتوحات والمواسم الزراعية، وهو ما أفرز خريطة غنية من الفروع المتصلة بجذور واحدة رغم تباعد الديار.</p><p>يكشف تتبع «الوطن الأصلي» للأسرة ومقارنته بسجلات البلدان والوفيات عن وشائج قرابة عميقة بين أسر استقر بعضها في الحواضر الشامية أو المصرية أو المغاربية بينما بقيت جذورها الأولى في نجد والحجاز واليمن.</p><p>ومن هنا تبرز أهمية تسجيل محطات انتقال الأجداد وتواريخها التقريبية داخل السجل العائلي؛ إذ تمنح الباحث مفتاحاً حاسماً لربط الفرع بأصله التاريخي بدقة علمية عالية.</p>',
    author: 'هيئة تحرير المركز المعرفي',
    editor: 'وحدة الدراسات التاريخية — جذوري',
    authorName: 'هيئة تحرير المركز المعرفي',
    publishDate: '2026-03-12',
    coverImageUrl: JUTHORI_MEDIA.heritageCourtyard,
    status: 'published',
    createdAt: '2026-03-12T09:00:00.000Z',
    updatedAt: '2026-03-12T09:00:00.000Z',
  },
  {
    id: 'juthori_foundational_memory_vault_03',
    title: 'ذاكرة البيوت العربية: لماذا نحتاج إلى توثيق الرواية الشفهية والصور قبل أن تُنسى؟',
    section: 'الروايات والذاكرة',
    filter: 'عام',
    type: 'مقال',
    description:
      'دليل عملي لكل أسرة لحفظ قصص كبار السن والوثائق المنزلية والرسائل القديمة وتحويلها إلى أرشيف عائلي منظّم يخدم الأجيال القادمة.',
    category: 'الروايات والذاكرة - عام',
    summary:
      'دليل عملي لكل أسرة لحفظ قصص كبار السن والوثائق المنزلية والرسائل القديمة وتحويلها إلى أرشيف عائلي منظّم.',
    content:
      '<p>تحمل ذاكرة الأجداد والجدّات تفاصيل لا تدوّنها كتب التاريخ الكبرى: أسماء القرى القديمة، ومواقف التكافل العائلي، وأسماء الأخوال والأصهار، والصور الفوتوغرافية التي توثّق ملامح جيل كامل.</p><p>إن المبادرة بتدوين هذه الروايات الشفهية وربط كل قصة أو صورة بصاحبها داخل شجرة العائلة تحمي الإرث العائلي من الضياع والتشتت مع تعاقب السنين.</p><p>ابدأ بخطوات بسيطة: اجمع أسماء الأجداد المباشرين، وسجّل مع كبار العائلة أبرز المحطات والوثائق المتاحة لديهم، ثم احفظها في مساحة آمنة تتيح لأبناء الأسرة الإضافة والمراجعة بروح موحّدة.</p>',
    author: 'هيئة تحرير المركز المعرفي',
    editor: 'قسم الذاكرة العائلية — جذوري',
    authorName: 'هيئة تحرير المركز المعرفي',
    publishDate: '2026-03-05',
    coverImageUrl: JUTHORI_MEDIA.memoryVault,
    status: 'published',
    createdAt: '2026-03-05T09:00:00.000Z',
    updatedAt: '2026-03-05T09:00:00.000Z',
  },
];

export function serializeArticleForPublicCmsFeed(
  article: KnowledgeArticleRecord
): PublicCmsFeedArticlePayload {
  const cleanSection =
    (article.section || '').trim() ||
    (article.category || '').split('-')[0].trim() ||
    'الروايات والذاكرة';
  const cleanSubCategory =
    (article.filter || '').trim() ||
    ((article.category || '').includes('-')
      ? (article.category || '').split('-').slice(1).join('-').trim()
      : '') ||
    'عام';
  const excerpt = buildCleanExcerpt(article, 240);
  const cover = (article.coverImageUrl || '').trim();
  const publishedAt =
    (article.publishDate || article.createdAt || new Date().toISOString().split('T')[0]).trim();
  const author =
    (article.author || article.authorName || article.editor || 'هيئة تحرير المركز المعرفي').trim();

  return {
    id: article.id,
    title: (article.title || '').trim(),
    excerpt,
    description: (article.description || excerpt).trim(),
    summary: (article.summary || excerpt).trim(),
    content: (article.content || article.description || excerpt).trim(),
    imageUrl: cover,
    coverImage: cover,
    coverImageUrl: cover,
    category: cleanSection,
    section: cleanSection,
    subCategory: cleanSubCategory,
    filter: cleanSubCategory,
    type: article.type === 'فيديو' ? 'فيديو' : 'مقال',
    publishedAt,
    publishDate: publishedAt,
    createdAt: article.createdAt || publishedAt,
    updatedAt: article.updatedAt || article.createdAt || publishedAt,
    readTime: estimateArticleReadTime(article),
    duration: (article.duration || '').trim() || undefined,
    author,
    authorName: author,
    editor: (article.editor || '').trim() || undefined,
    imageCaption: (article.imageCaption || '').trim() || undefined,
    imageCopyright: (article.imageCopyright || '').trim() || undefined,
    coverTextOverlay: (article.coverTextOverlay || '').trim() || undefined,
    videoUrl: (article.videoUrl || '').trim() || undefined,
    status: 'published',
  };
}

export function normalizePublicCmsFeedArticle(
  raw: Record<string, unknown> | null | undefined
): KnowledgeArticleRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id || '').trim();
  const title = String(raw.title || '').trim();
  if (!id || !title) return null;

  const rawCategory = String(raw.category || raw.section || 'الروايات والذاكرة').trim();
  const section = String(
    raw.section || (rawCategory.includes('-') ? rawCategory.split('-')[0].trim() : rawCategory) || 'الروايات والذاكرة'
  ).trim();
  const filter = String(
    raw.subCategory ||
      raw.filter ||
      (rawCategory.includes('-') ? rawCategory.split('-').slice(1).join('-').trim() : '') ||
      'عام'
  ).trim();
  const coverImageUrl = String(
    raw.coverImageUrl || raw.imageUrl || raw.coverImage || ''
  ).trim();
  const excerpt = String(raw.excerpt || raw.description || raw.summary || '').trim();
  const content = String(raw.content || excerpt).trim();
  const publishDate = String(
    raw.publishDate || raw.publishedAt || raw.createdAt || ''
  ).trim();
  const author = String(
    raw.author || raw.authorName || 'هيئة تحرير المركز المعرفي'
  ).trim();
  const rawType = String(raw.type || '').trim();
  const type: KnowledgeContentType = rawType === 'فيديو' ? 'فيديو' : 'مقال';

  return {
    id,
    title,
    section,
    filter,
    type,
    description: excerpt,
    category: `${section} - ${filter}`,
    summary: excerpt,
    content,
    author,
    editor: String(raw.editor || '').trim() || undefined,
    authorName: String(raw.authorName || author).trim(),
    publishDate,
    coverImageUrl,
    imageCaption: String(raw.imageCaption || '').trim() || undefined,
    imageCopyright: String(raw.imageCopyright || '').trim() || undefined,
    coverTextOverlay: String(raw.coverTextOverlay || '').trim() || undefined,
    videoUrl: String(raw.videoUrl || '').trim() || undefined,
    duration: String(raw.duration || raw.readTime || '').trim() || undefined,
    status: 'published',
    createdAt: String(raw.createdAt || publishDate || new Date().toISOString()),
    updatedAt: String(raw.updatedAt || raw.createdAt || publishDate || new Date().toISOString()),
  };
}

let lastSyncedFingerprint = '';

/**
 * Background mirror sync from `/team` (Knowledge CMS or initial staff portal load)
 * to `POST /api/v1/juthori/public/cms-feed` so unauthenticated visitors on any browser
 * always receive the exact latest published articles and GM/Maestro curated featured IDs.
 */
export async function syncPublicCmsFeedToServer(params: {
  featuredIds: string[];
  allArticles: KnowledgeArticleRecord[];
  force?: boolean;
}): Promise<boolean> {
  const published = (params.allArticles || [])
    .filter((a) => a && a.id && a.status !== 'draft')
    .map(serializeArticleForPublicCmsFeed);

  const publishedIdSet = new Set(published.map((a) => a.id));
  const cleanFeaturedIds = Array.from(
    new Set(
      (params.featuredIds || [])
        .map((id) => String(id || '').trim())
        .filter((id) => id && (publishedIdSet.size === 0 || publishedIdSet.has(id)))
    )
  ).slice(0, 3);

  const fingerprint = JSON.stringify({
    featured_ids: cleanFeaturedIds,
    articles: published.map((a) => `${a.id}:${a.updatedAt || a.publishedAt}:${a.title}`),
  });

  if (!params.force && fingerprint === lastSyncedFingerprint) {
    return true;
  }

  const body = JSON.stringify({
    featured_ids: cleanFeaturedIds,
    published_articles: published,
  });

  const endpoints = Array.from(
    new Set(['/api/v1/juthori/public/cms-feed', JUTHORI_PUBLIC_CMS_FEED_URL])
  );

  const results = await Promise.allSettled(
    endpoints.map(async (url) => {
      const resp = await fetchJuthoriWithTimeout(url, {
        method: 'POST',
        cache: 'no-store',
        timeoutMs: 8000,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body,
      });
      const parsed = await safeParseJsonResponse<{ ok?: boolean }>(resp);
      return parsed.ok;
    })
  );

  const anySuccess = results.some(
    (r) => r.status === 'fulfilled' && Boolean(r.value)
  );
  if (anySuccess) {
    lastSyncedFingerprint = fingerprint;
  }
  return anySuccess;
}

/**
 * Fetches the open public CMS mirror from `GET /api/v1/juthori/public/cms-feed` (`cache: 'no-store'`).
 * Races/checks both same-origin Express mirror and the official HTTPS backend so it works
 * seamlessly in both local dev / AI Studio preview and static production hosting.
 */
export async function fetchPublicCmsFeedFromServer(): Promise<{
  ok: boolean;
  featuredIds: string[];
  featuredArticles: KnowledgeArticleRecord[];
  publishedArticles: KnowledgeArticleRecord[];
}> {
  const endpoints = Array.from(
    new Set(['/api/v1/juthori/public/cms-feed', JUTHORI_PUBLIC_CMS_FEED_URL])
  );

  const results = await Promise.allSettled(
    endpoints.map(async (url) => {
      const resp = await fetchJuthoriWithTimeout(url, {
        method: 'GET',
        cache: 'no-store',
        timeoutMs: 6500,
        headers: { Accept: 'application/json' },
      });
      const parsed = await safeParseJsonResponse<Partial<PublicCmsFeedResponse>>(resp);
      if (!parsed.ok || !parsed.data) return null;
      return parsed.data;
    })
  );

  let bestPayload: Partial<PublicCmsFeedResponse> | null = null;
  for (const res of results) {
    if (res.status !== 'fulfilled' || !res.value) continue;
    const candidate = res.value;
    const candPublishedCount = Array.isArray(candidate.published_articles)
      ? candidate.published_articles.length
      : 0;
    const candFeaturedCount = Array.isArray(candidate.featured_articles)
      ? candidate.featured_articles.length
      : 0;

    if (!bestPayload) {
      bestPayload = candidate;
      continue;
    }

    const bestPublishedCount = Array.isArray(bestPayload.published_articles)
      ? bestPayload.published_articles.length
      : 0;
    const bestFeaturedCount = Array.isArray(bestPayload.featured_articles)
      ? bestPayload.featured_articles.length
      : 0;

    if (
      candPublishedCount + candFeaturedCount >
      bestPublishedCount + bestFeaturedCount
    ) {
      bestPayload = candidate;
    }
  }

  if (!bestPayload) {
    return {
      ok: false,
      featuredIds: [],
      featuredArticles: [],
      publishedArticles: [],
    };
  }

  const featuredIds = Array.isArray(bestPayload.featured_ids)
    ? Array.from(
        new Set(
          bestPayload.featured_ids
            .map((id) => String(id || '').trim())
            .filter(Boolean)
        )
      ).slice(0, 3)
    : [];

  const publishedArticles = Array.isArray(bestPayload.published_articles)
    ? bestPayload.published_articles
        .map((item) => normalizePublicCmsFeedArticle(item as unknown as Record<string, unknown>))
        .filter((item): item is KnowledgeArticleRecord => Boolean(item))
    : [];

  const featuredArticles = Array.isArray(bestPayload.featured_articles)
    ? bestPayload.featured_articles
        .map((item) => normalizePublicCmsFeedArticle(item as unknown as Record<string, unknown>))
        .filter((item): item is KnowledgeArticleRecord => Boolean(item))
    : [];

  return {
    ok: true,
    featuredIds,
    featuredArticles,
    publishedArticles,
  };
}

/**
 * Isolated Triple-Layer Public CMS Loader for LandingPage & KnowledgeCenterView:
 * - Each Firestore query runs in its own completely independent try/catch (never a combined failing Promise.all).
 * - Public server mirror `GET /api/v1/juthori/public/cms-feed` (`cache: 'no-store'`) runs in parallel.
 * - Foundational built-in articles act as Layer-3 defense so public visitors NEVER see an empty section.
 */
export async function loadPublicKnowledgeCenterFeed(): Promise<{
  publishedArticles: KnowledgeArticleRecord[];
  featuredIds: string[];
  featuredArticles: KnowledgeArticleRecord[];
}> {
  const firestoreArticlesPromise = (async (): Promise<KnowledgeArticleRecord[]> => {
    try {
      const list = await fetchKnowledgeArticlesFromFirebase(true);
      return Array.isArray(list) ? list.filter((a) => a && a.id && a.status !== 'draft') : [];
    } catch {
      return [];
    }
  })();

  const firestoreFeaturedIdsPromise = (async (): Promise<string[]> => {
    try {
      const ids = await fetchHomepageFeaturedArticleIds();
      return Array.isArray(ids) ? ids : [];
    } catch {
      return [];
    }
  })();

  const publicServerFeedPromise = (async () => {
    try {
      return await fetchPublicCmsFeedFromServer();
    } catch {
      return {
        ok: false,
        featuredIds: [] as string[],
        featuredArticles: [] as KnowledgeArticleRecord[],
        publishedArticles: [] as KnowledgeArticleRecord[],
      };
    }
  })();

  const [fsArticles, fsFeaturedIds, serverFeed] = await Promise.all([
    firestoreArticlesPromise,
    firestoreFeaturedIdsPromise,
    publicServerFeedPromise,
  ]);

  // Merge published articles from live Firestore + Public Server Mirror (preferring newer updatedAt)
  const mergedMap = new Map<string, KnowledgeArticleRecord>();
  for (const srvArt of serverFeed.publishedArticles) {
    if (srvArt && srvArt.id && srvArt.status !== 'draft') {
      mergedMap.set(srvArt.id, srvArt);
    }
  }
  for (const srvFeat of serverFeed.featuredArticles) {
    if (srvFeat && srvFeat.id && srvFeat.status !== 'draft' && !mergedMap.has(srvFeat.id)) {
      mergedMap.set(srvFeat.id, srvFeat);
    }
  }
  for (const fsArt of fsArticles) {
    if (!fsArt || !fsArt.id || fsArt.status === 'draft') continue;
    const prev = mergedMap.get(fsArt.id);
    if (
      !prev ||
      (fsArt.updatedAt || fsArt.createdAt || '') >=
        (prev.updatedAt || prev.createdAt || '')
    ) {
      mergedMap.set(fsArt.id, fsArt);
    }
  }

  let finalPublished = Array.from(mergedMap.values()).sort((a, b) =>
    (b.publishDate || b.createdAt || '').localeCompare(a.publishDate || a.createdAt || '')
  );

  // Layer-3 defense: never return an empty catalog to public visitors
  if (finalPublished.length === 0) {
    finalPublished = [...FOUNDATIONAL_KNOWLEDGE_ARTICLES];
  }

  const effectiveFeaturedIds =
    fsFeaturedIds.length > 0 ? fsFeaturedIds : serverFeed.featuredIds;

  let featuredArticles: KnowledgeArticleRecord[] = [];
  if (serverFeed.featuredArticles.length > 0 && fsFeaturedIds.length === 0) {
    // Prefer server-curated featured_articles immediately, then top up to 3 from finalPublished if fewer than 3
    const byId = new Map<string, KnowledgeArticleRecord>();
    finalPublished.forEach((a) => byId.set(a.id, a));
    const orderedIds = serverFeed.featuredArticles.map((a) => a.id);
    featuredArticles = resolveHomepageSelectedArticles(finalPublished, orderedIds);
  } else {
    featuredArticles = resolveHomepageSelectedArticles(
      finalPublished,
      effectiveFeaturedIds
    );
  }

  if (featuredArticles.length === 0) {
    featuredArticles = finalPublished.slice(0, 3);
  }

  return {
    publishedArticles: finalPublished,
    featuredIds: effectiveFeaturedIds,
    featuredArticles,
  };
}
