import { collection, doc, getDocs, setDoc } from 'firebase/firestore';
import { auth, db, staffAuth, staffDb } from './firebase';
import { isRuntimeStaffSession } from './firestoreService';
import { CorroboratingAlphaEvidence } from '../types/juthori';
import {
  JUTHORI_CATALOG_STATS_URL,
  JUTHORI_EDITIONS_CANDIDATES_URL,
  JUTHORI_PAGE_IMAGE_URL,
  JUTHORI_REBIND_CITATION_URL,
  JUTHORI_RESOLVE_PDF_URL,
  JUTHORI_SAVE_OFFSET_URL,
  JUTHORI_SEARCH_IN_BOOK_URL,
  fetchJuthoriWithTimeout,
  safeParseJsonResponse,
} from '../config/juthoriApiConfig';

export interface MasterSourceLinkRecord {
  id: string;
  bookTitle: string;
  normalizedTitleKey: string;
  s3Url: string;
  volumeUrls?: Record<string, string>;
  notes?: string;
  updatedByName: string;
  updatedAt: string;
}

export interface NormalizedSourceCitation {
  rawBookTitle: string;
  cleanBookTitle: string;
  normalizedTitleKey: string;
  volume: string | null;
  volumeNumber: number | null;
  page: string | null;
  pageNumber: number | null;
}

const LOCAL_MASTER_SOURCE_LINKS_KEY = 'juthori_master_source_links_v1';

const ARABIC_DIGITS_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

export function toAsciiDigits(value: string): string {
  return value.replace(/[٠-٩۰-۹]/g, (d) => ARABIC_DIGITS_MAP[d] || d);
}

function isPlaceholderToken(raw?: string | number | null): boolean {
  if (raw === null || raw === undefined) return true;
  const s = toAsciiDigits(String(raw)).trim().toLowerCase();
  if (!s) return true;
  if (/^[-—–_/.,:;؟?]+$/.test(s)) return true;
  return (
    s === 'null' ||
    s === 'undefined' ||
    s === 'none' ||
    s === 'n/a' ||
    s === 'na' ||
    s === 'غير محدد' ||
    s === 'غير محددة' ||
    s === 'غير مذكور' ||
    s === 'غير مذكورة'
  );
}

export function extractNumericPage(pageRaw?: string | number | null): number | null {
  if (isPlaceholderToken(pageRaw)) return null;
  const ascii = toAsciiDigits(String(pageRaw));
  const match = ascii.match(/\d+/);
  if (!match) return null;
  const parsed = Number.parseInt(match[0], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function extractNumericVolume(volRaw?: string | number | null): number | null {
  if (isPlaceholderToken(volRaw)) return null;
  const ascii = toAsciiDigits(String(volRaw));
  const match = ascii.match(/\d+/);
  if (!match) return null;
  const parsed = Number.parseInt(match[0], 10);
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 200 ? parsed : null;
}

function extractVolPageFromText(text: string): {
  volume: string | null;
  page: string | null;
} {
  if (!text || !text.trim()) return { volume: null, page: null };
  const ascii = toAsciiDigits(text);

  let volume: string | null = null;
  let page: string | null = null;

  // 1. Explicit labeled volume patterns: ج1, ج 1, ج: 1, الجزء 2, المجلد 3, مجلد 4, vol 2
  const volPatterns = [
    /(?:^|[\s(（[【\-–—،,/؛:])(?:ال?جزء|ال?مجلد|مجلد|جزء|مج|ج)\s*[:：.\/\-]?\s*(\d{1,3})(?!\d)/i,
    /(?:^|[\s(（[【\-–—،,/؛:])(?:vol(?:ume)?\.?|v\.?)\s*[:：.\/\-]?\s*(\d{1,3})(?!\d)/i,
  ];
  for (const rx of volPatterns) {
    const m = ascii.match(rx);
    if (m?.[1]) {
      volume = m[1];
      break;
    }
  }

  // 2. Explicit labeled page patterns: ص17, ص 17, ص: 17, ص17-19, صفحة 112, ص/45, p. 17
  const pagePatterns = [
    /(?:^|[\s(（[【\-–—،,/؛:])(?:ال?صفح[ةه]|صفح[ةه]|ص)\s*[:：.\/\-]?\s*(\d{1,5}(?:\s*-\s*\d{1,5})?)/i,
    /(?:^|[\s(（[【\-–—،,/؛:])(?:p(?:age|g)?\.?)\s*[:：.\/\-]?\s*(\d{1,5}(?:\s*-\s*\d{1,5})?)/i,
  ];
  for (const rx of pagePatterns) {
    const m = ascii.match(rx);
    if (m?.[1]) {
      page = m[1].replace(/\s+/g, '');
      break;
    }
  }

  // 3. Slash shorthand inside parentheses or at end of citation: (1/17) or (2 / 45)
  if (!volume && !page) {
    const slashParen = ascii.match(
      /[(\[（【]\s*(\d{1,2})\s*[/\\]\s*(\d{1,5})\s*[)\]）】]/
    );
    if (slashParen?.[1] && slashParen?.[2]) {
      volume = slashParen[1];
      page = slashParen[2];
    }
  }

  // 4. Bare trailing slash shorthand: "معجم البلدان 2/300" (ignore 4-digit years like 1420/2000)
  if (!volume && !page) {
    const trailingSlash = ascii.match(/(?:^|\s)(\d{1,2})\s*\/\s*(\d{1,4})\s*$/);
    if (trailingSlash?.[1] && trailingSlash?.[2]) {
      volume = trailingSlash[1];
      page = trailingSlash[2];
    }
  }

  return { volume, page };
}

/**
 * Strips parenthesized/bracketed volume, page, edition, and registry code markers
 * to produce the pure canonical book title (e.g. "معجم البلدان والقبائل اليمنية (ج1 ص17)" -> "معجم البلدان والقبائل اليمنية").
 */
export function stripCitationMetadataFromBookTitle(rawTitle: string): string {
  if (!rawTitle) return '';
  let cleaned = rawTitle.trim();

  // Remove leading/inline registry IDs like [APR-CORE-001]
  cleaned = cleaned.replace(/\[(?:APR|SRC|REF|ID)[^\]]*\]/gi, ' ');

  // Remove parenthesized or bracketed volume/page/edition blocks:
  // e.g. (ج1 ص17), (ج 1، ص 17), (ج: 1 - ص: 17), (ص 112), (المجلد 2 / ص 45), (1/17), (ط2), (الطبعة الأولى)
  cleaned = cleaned.replace(
    /[(\[（【]\s*(?:(?:ال?جزء|ال?مجلد|مجلد|جزء|مج|ج|ال?صفح[ةه]|صفح[ةه]|ص|ط|ال?طبع[ةه]|طبع[ةه]|vol\.?|p\.?)\s*[:：.\/\-]?\s*[0-9٠-٩۰-۹]+|[0-9٠-٩۰-۹]{1,2}\s*[/\\]\s*[0-9٠-٩۰-۹]{1,5})[^)\]）】]*[)\]）】]/gi,
    ' '
  );

  // Remove empty brackets/parens left over
  cleaned = cleaned.replace(/[(\[（【]\s*[)\]）】]/g, ' ');

  // Remove unparenthesized volume/page suffixes at the end or separated by delimiters:
  // e.g. "معجم البلدان - ج: 1 - ص: 17", "معجم البلدان ج2/ص45", "معجم البلدان، ص 112", "معجم البلدان 2/300"
  cleaned = cleaned.replace(
    /(?:[\s\-–—،,؛:/]+)(?:ال?جزء|ال?مجلد|مجلد|جزء|مج|ج)\s*[:：.\/\-]?\s*[0-9٠-٩۰-۹]+(?:\s*[\-–—،,؛:/]*\s*(?:ال?صفح[ةه]|صفح[ةه]|ص)\s*[:：.\/\-]?\s*[0-9٠-٩۰-۹]+(?:\s*-\s*[0-9٠-٩۰-۹]+)?)?\s*$/gi,
    ' '
  );
  cleaned = cleaned.replace(
    /(?:[\s\-–—،,؛:/]+)(?:ال?صفح[ةه]|صفح[ةه]|ص)\s*[:：.\/\-]?\s*[0-9٠-٩۰-۹]+(?:\s*-\s*[0-9٠-٩۰-۹]+)?\s*$/gi,
    ' '
  );
  cleaned = cleaned.replace(
    /(?:[\s\-–—،,؛:]+)[0-9٠-٩۰-۹]{1,2}\s*\/\s*[0-9٠-٩۰-۹]{1,4}\s*$/g,
    ' '
  );

  // Trim dangling punctuation/delimiters
  cleaned = cleaned
    .replace(/^[\s\-–—،,؛:/|]+/, '')
    .replace(/[\s\-–—،,؛:/|]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();

  return cleaned;
}

export function normalizeBookTitleKey(title?: string | null): string {
  if (!title) return '';
  const pure = stripCitationMetadataFromBookTitle(title) || title;
  return pure
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Smart Arabic citation parser & normalizer:
 * Separates the pure canonical book title (`cleanBookTitle`) from volume/page markers
 * embedded anywhere in `source_book`, explicit `volume`/`page` fields, or `raw_text`.
 */
export function parseAndNormalizeSourceCitation(
  input:
    | Partial<CorroboratingAlphaEvidence>
    | Record<string, unknown>
    | string
    | null
    | undefined
): NormalizedSourceCitation {
  if (!input) {
    return {
      rawBookTitle: '',
      cleanBookTitle: 'مرجع أنساب موثق',
      normalizedTitleKey: normalizeBookTitleKey('مرجع أنساب موثق'),
      volume: null,
      volumeNumber: null,
      page: null,
      pageNumber: null,
    };
  }

  if (typeof input === 'string') {
    const rawStr = input.trim();
    const extracted = extractVolPageFromText(rawStr);
    const cleanTitle = stripCitationMetadataFromBookTitle(rawStr) || rawStr || 'مرجع أنساب موثق';
    const volumeNumber = extractNumericVolume(extracted.volume);
    const pageNumber = extractNumericPage(extracted.page);
    return {
      rawBookTitle: rawStr,
      cleanBookTitle: cleanTitle,
      normalizedTitleKey: normalizeBookTitleKey(cleanTitle),
      volume: extracted.volume,
      volumeNumber,
      page: extracted.page,
      pageNumber,
    };
  }

  const anyEv = input as Record<string, unknown>;
  const rawBookTitle = String(
    anyEv.source_book ||
      anyEv.book_name ||
      anyEv.book ||
      anyEv.source ||
      anyEv.reference_name ||
      anyEv.canonical_title ||
      anyEv.title ||
      ''
  ).trim();

  const pickRealField = (val: unknown): string | null => {
    if (isPlaceholderToken(val as string | number | null | undefined)) return null;
    const ascii = toAsciiDigits(String(val)).trim();
    return ascii || null;
  };

  const explicitVol =
    pickRealField(anyEv.volume_number) ||
    pickRealField(anyEv.volume) ||
    pickRealField(anyEv.part) ||
    pickRealField(anyEv.vol);

  const explicitPage =
    pickRealField(anyEv.page_number) || pickRealField(anyEv.page);

  const fromTitle = extractVolPageFromText(rawBookTitle);
  const fromRawText =
    (!explicitVol || !explicitPage) && typeof anyEv.raw_text === 'string'
      ? extractVolPageFromText(anyEv.raw_text.slice(0, 300))
      : { volume: null, page: null };

  const resolvedVolumeStr = explicitVol || fromTitle.volume || fromRawText.volume || null;
  const resolvedPageStr = explicitPage || fromTitle.page || fromRawText.page || null;

  const volumeNumber = extractNumericVolume(resolvedVolumeStr);
  const pageNumber = extractNumericPage(resolvedPageStr);

  const cleanBookTitle =
    stripCitationMetadataFromBookTitle(rawBookTitle) ||
    rawBookTitle ||
    'مرجع أنساب موثق';

  return {
    rawBookTitle: rawBookTitle || cleanBookTitle,
    cleanBookTitle,
    normalizedTitleKey: normalizeBookTitleKey(cleanBookTitle),
    volume: volumeNumber ? String(volumeNumber) : resolvedVolumeStr,
    volumeNumber,
    page: resolvedPageStr
      ? resolvedPageStr.replace(/^(?:ص|صفح[ةه])\s*[:：]?\s*/i, '').trim()
      : null,
    pageNumber,
  };
}

export function computeMasterSourceLinkDocId(bookTitle: string): string {
  const norm = normalizeBookTitleKey(bookTitle) || 'book';
  // Deterministic 32-bit FNV-1a dual hash for safe ASCII Firestore document ID
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < norm.length; i += 1) {
    const ch = norm.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `msl_${h1.toString(36)}_${h2.toString(36)}`;
}

function resolveStaffTargetDb(): typeof db {
  if (isRuntimeStaffSession(staffAuth)) return staffDb;
  if (auth.currentUser) return db;
  return staffDb;
}

function readLocalLinks(): MasterSourceLinkRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_MASTER_SOURCE_LINKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MasterSourceLinkRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalLinks(records: MasterSourceLinkRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_MASTER_SOURCE_LINKS_KEY, JSON.stringify(records));
  } catch {
    // ignore storage quota errors
  }
}

function sanitizeVolumeUrlsMap(
  raw?: Record<string, unknown> | null
): Record<string, string> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v !== 'string') continue;
    const cleanUrl = v.trim().slice(0, 1000);
    if (!/^https?:\/\/\S+/i.test(cleanUrl)) continue;
    const volNum = extractNumericVolume(k);
    const canonicalKey = volNum ? `volume_${volNum}` : k.trim().slice(0, 40);
    if (canonicalKey) {
      out[canonicalKey] = cleanUrl;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function indexMasterSourceLinks(
  records: MasterSourceLinkRecord[]
): Record<string, MasterSourceLinkRecord> {
  const map: Record<string, MasterSourceLinkRecord> = {};
  for (const rec of records) {
    const cleanTitle = stripCitationMetadataFromBookTitle(rec.bookTitle) || rec.bookTitle;
    const key = normalizeBookTitleKey(cleanTitle);
    if (key) {
      map[key] = {
        ...rec,
        bookTitle: cleanTitle,
        normalizedTitleKey: key,
      };
    }
  }
  return map;
}

export async function fetchMasterSourceLinksMap(): Promise<
  Record<string, MasterSourceLinkRecord>
> {
  const localRecords = readLocalLinks();
  const mergedById = new Map<string, MasterSourceLinkRecord>();
  for (const rec of localRecords) {
    mergedById.set(rec.id, rec);
  }

  try {
    const targetDb = resolveStaffTargetDb();
    const snap = await Promise.race([
      getDocs(collection(targetDb, 'master_source_links')),
      new Promise<never>((_, rej) =>
        setTimeout(() => rej(new Error('TIMEOUT')), 3000)
      ),
    ]);
    snap.forEach((docSnap) => {
      const data = docSnap.data() as Partial<MasterSourceLinkRecord>;
      if (data && data.bookTitle && data.s3Url) {
        const cleanTitle =
          stripCitationMetadataFromBookTitle(String(data.bookTitle)) ||
          String(data.bookTitle).trim();
        const record: MasterSourceLinkRecord = {
          id: docSnap.id,
          bookTitle: cleanTitle,
          normalizedTitleKey: normalizeBookTitleKey(cleanTitle),
          s3Url: String(data.s3Url).trim(),
          ...(data.volumeUrls
            ? { volumeUrls: sanitizeVolumeUrlsMap(data.volumeUrls) }
            : {}),
          notes: data.notes ? String(data.notes).trim() : undefined,
          updatedByName: String(data.updatedByName || 'هيئة البحوث').trim(),
          updatedAt: String(data.updatedAt || new Date().toISOString()),
        };
        mergedById.set(record.id, record);
      }
    });
    const list = Array.from(mergedById.values());
    writeLocalLinks(list);
    return indexMasterSourceLinks(list);
  } catch {
    return indexMasterSourceLinks(Array.from(mergedById.values()));
  }
}

export async function saveMasterSourceLink(params: {
  bookTitle: string;
  s3Url: string;
  updatedByName: string;
  notes?: string;
  volumeNumber?: number | string | null;
  volumeUrls?: Record<string, string>;
}): Promise<{ ok: boolean; record?: MasterSourceLinkRecord; errorAr?: string }> {
  const cleanTitle =
    stripCitationMetadataFromBookTitle(params.bookTitle) ||
    params.bookTitle.trim();
  const cleanUrl = params.s3Url.trim();
  if (!cleanTitle) {
    return { ok: false, errorAr: 'يرجى تحديد عنوان الكتاب المرجعي أولاً.' };
  }
  if (!/^https?:\/\/\S+/i.test(cleanUrl)) {
    return {
      ok: false,
      errorAr: 'يرجى إدخال رابط AWS S3 أو PDF صالح يبدأ بـ https://',
    };
  }

  const normalizedTitleKey = normalizeBookTitleKey(cleanTitle);
  const id = computeMasterSourceLinkDocId(cleanTitle);

  const existingLocal = readLocalLinks().find(
    (r) => r.id === id || normalizeBookTitleKey(r.bookTitle) === normalizedTitleKey
  );

  const mergedVolumeUrls: Record<string, string> = {
    ...(existingLocal?.volumeUrls || {}),
    ...(sanitizeVolumeUrlsMap(params.volumeUrls) || {}),
  };

  const targetVolNum = extractNumericVolume(params.volumeNumber);
  if (targetVolNum) {
    mergedVolumeUrls[`volume_${targetVolNum}`] = cleanUrl.slice(0, 1000);
  }

  const primaryS3Url = targetVolNum
    ? existingLocal?.s3Url && /^https?:\/\/\S+/i.test(existingLocal.s3Url)
      ? existingLocal.s3Url
      : cleanUrl
    : cleanUrl;

  const finalVolumeUrls = sanitizeVolumeUrlsMap(mergedVolumeUrls);

  const record: MasterSourceLinkRecord = {
    id,
    bookTitle: cleanTitle.slice(0, 260),
    normalizedTitleKey: normalizedTitleKey.slice(0, 260),
    s3Url: primaryS3Url.slice(0, 1000),
    ...(finalVolumeUrls ? { volumeUrls: finalVolumeUrls } : {}),
    ...(params.notes?.trim()
      ? { notes: params.notes.trim().slice(0, 300) }
      : existingLocal?.notes
      ? { notes: existingLocal.notes.slice(0, 300) }
      : {}),
    updatedByName: (params.updatedByName || 'مدير البحوث').trim().slice(0, 140),
    updatedAt: new Date().toISOString(),
  };

  // Persist immediately in local cache
  const local = readLocalLinks().filter((r) => r.id !== record.id);
  writeLocalLinks([record, ...local]);

  try {
    const targetDb = resolveStaffTargetDb();
    await setDoc(doc(targetDb, 'master_source_links', record.id), record, {
      merge: true,
    });
  } catch {
    // Local cache already saved; cloud sync retries on next staff session
  }

  return { ok: true, record };
}

export interface BulkSourceLinkImportRow {
  bookTitle: string;
  s3Url: string;
  volumeNumber?: number | null;
  volumeUrls?: Record<string, string>;
  notes?: string;
}

/**
 * Parses either JSON (array of objects or `{ [bookTitle]: url }` map) or CSV (`bookTitle,s3Url[,volume[,notes]]`)
 * into validated bulk AWS S3 link rows.
 */
export function parseBulkSourceLinksInput(rawText: string): {
  rows: BulkSourceLinkImportRow[];
  errors: string[];
} {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { rows: [], errors: ['الرجاء لصق بيانات JSON أو CSV أولاً.'] };
  }

  const rows: BulkSourceLinkImportRow[] = [];
  const errors: string[] = [];

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        parsed.forEach((item, idx) => {
          if (!item || typeof item !== 'object') {
            errors.push(`سطر JSON رقم ${idx + 1}: صيغة غير صالحة.`);
            return;
          }
          const rec = item as Record<string, unknown>;
          const rawTitle = String(
            rec.bookTitle || rec.book_title || rec.title || rec.source_book || ''
          ).trim();
          const rawUrl = String(
            rec.s3Url || rec.s3_url || rec.pdf_url || rec.url || rec.file_url || ''
          ).trim();
          const volUrls = sanitizeVolumeUrlsMap(
            (rec.volumeUrls || rec.volume_urls) as Record<string, unknown> | undefined
          );
          const fallbackVolUrl = volUrls ? Object.values(volUrls)[0] : '';
          const effectiveUrl = rawUrl || fallbackVolUrl;
          const volNum = extractNumericVolume(
            (rec.volume || rec.volumeNumber || rec.volume_number) as
              | string
              | number
              | null
              | undefined
          );
          const notes = rec.notes ? String(rec.notes).trim() : undefined;

          if (!rawTitle || !/^https?:\/\/\S+/i.test(effectiveUrl)) {
            errors.push(
              `عنصر JSON رقم ${idx + 1}: يجب توفر اسم الكتاب ورابط يبدأ بـ https://`
            );
            return;
          }
          rows.push({
            bookTitle: stripCitationMetadataFromBookTitle(rawTitle) || rawTitle,
            s3Url: effectiveUrl,
            volumeNumber: volNum,
            volumeUrls: volUrls,
            notes,
          });
        });
      } else if (parsed && typeof parsed === 'object') {
        for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
          if (typeof value === 'string' && /^https?:\/\/\S+/i.test(value.trim())) {
            rows.push({
              bookTitle: stripCitationMetadataFromBookTitle(key) || key.trim(),
              s3Url: value.trim(),
            });
          } else if (value && typeof value === 'object') {
            const volUrls = sanitizeVolumeUrlsMap(value as Record<string, unknown>);
            const firstUrl = volUrls ? Object.values(volUrls)[0] : '';
            if (firstUrl) {
              rows.push({
                bookTitle: stripCitationMetadataFromBookTitle(key) || key.trim(),
                s3Url: firstUrl,
                volumeUrls: volUrls,
              });
            }
          } else {
            errors.push(`المفتاح «${key}»: الرابط غير صالح.`);
          }
        }
      }
      return { rows, errors };
    } catch {
      return {
        rows: [],
        errors: ['تعذّر قراءة JSON — يرجى التأكد من صحة الأقواس وعلامات التنصيص.'],
      };
    }
  }

  // CSV / Line-delimited mode: bookTitle,s3Url[,volume[,notes]]
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  lines.forEach((line, idx) => {
    // Skip header row if detected
    if (
      idx === 0 &&
      /^(?:book|title|source_book|الكتاب|اسم الكتاب)/i.test(line) &&
      !line.includes('http')
    ) {
      return;
    }
    // Split on comma or tab or pipe (preserving URLs)
    const delimiter = line.includes('\t')
      ? '\t'
      : line.includes('|')
      ? '|'
      : ',';
    const parts = line
      .split(delimiter)
      .map((p) => p.trim().replace(/^["']|["']$/g, ''));

    const rawTitle = parts[0] || '';
    const rawUrl = parts[1] || '';
    const volNum = parts[2] ? extractNumericVolume(parts[2]) : null;
    const notes = parts[3] || undefined;

    if (!rawTitle || !/^https?:\/\/\S+/i.test(rawUrl)) {
      errors.push(
        `سطر ${idx + 1}: يرجى استخدام الصيغة (اسم الكتاب, رابط https://, رقم الجزء اختياري).`
      );
      return;
    }

    rows.push({
      bookTitle: stripCitationMetadataFromBookTitle(rawTitle) || rawTitle,
      s3Url: rawUrl,
      volumeNumber: volNum,
      notes,
    });
  });

  return { rows, errors };
}

export async function saveBulkMasterSourceLinks(
  rows: BulkSourceLinkImportRow[],
  updatedByName: string
): Promise<{
  savedRecords: MasterSourceLinkRecord[];
  failedCount: number;
}> {
  const savedRecords: MasterSourceLinkRecord[] = [];
  let failedCount = 0;

  for (const row of rows) {
    const res = await saveMasterSourceLink({
      bookTitle: row.bookTitle,
      s3Url: row.s3Url,
      volumeNumber: row.volumeNumber,
      volumeUrls: row.volumeUrls,
      notes: row.notes,
      updatedByName,
    });
    if (res.ok && res.record) {
      savedRecords.push(res.record);
    } else {
      failedCount += 1;
    }
  }

  return { savedRecords, failedCount };
}

export interface ResolvedSourceDocument {
  baseUrl: string | null;
  deepPageUrl: string | null;
  pageNumber: number | null;
  volumeNumber: number | null;
  matchedVolumeKey: string | null;
  matchedFromCatalog: boolean;
  matchedLinkRecord?: MasterSourceLinkRecord;
  parsedCitation: NormalizedSourceCitation;
}

export function buildDeepPageUrl(
  baseUrl: string,
  pageNumber: number | null
): string {
  const cleanBase = baseUrl.trim();
  if (!pageNumber || pageNumber <= 0) return cleanBase;
  const withoutHash = cleanBase.split('#')[0];
  return `${withoutHash}#page=${pageNumber}`;
}

function pickUrlFromCatalogRecord(
  rec: MasterSourceLinkRecord,
  volumeNumber: number | null
): { url: string; matchedVolumeKey: string | null } | null {
  if (volumeNumber && rec.volumeUrls) {
    const volKey = `volume_${volumeNumber}`;
    const directVol =
      rec.volumeUrls[volKey] || rec.volumeUrls[String(volumeNumber)];
    if (directVol && /^https?:\/\/\S+/i.test(directVol.trim())) {
      return { url: directVol.trim(), matchedVolumeKey: volKey };
    }
  }
  if (rec.s3Url && /^https?:\/\/\S+/i.test(rec.s3Url.trim())) {
    return { url: rec.s3Url.trim(), matchedVolumeKey: null };
  }
  if (rec.volumeUrls) {
    const firstEntry = Object.entries(rec.volumeUrls).find(
      ([, v]) => typeof v === 'string' && /^https?:\/\/\S+/i.test(v.trim())
    );
    if (firstEntry) {
      return { url: firstEntry[1].trim(), matchedVolumeKey: firstEntry[0] };
    }
  }
  return null;
}

export function resolveSourceDocumentUrl(
  source: CorroboratingAlphaEvidence,
  linksMap: Record<string, MasterSourceLinkRecord>
): ResolvedSourceDocument {
  const parsedCitation = parseAndNormalizeSourceCitation(source);
  const pageNumber = parsedCitation.pageNumber;
  const volumeNumber = parsedCitation.volumeNumber;

  // 1. Check direct URL fields on source object (API / backend payload)
  const anySrc = source as unknown as Record<string, unknown>;
  const directCandidates = [
    source.s3_url,
    source.pdf_url,
    source.file_url,
    source.source_url,
    source.url,
    source.book_url,
    source.download_url,
    anySrc.aws_url,
    anySrc.s3_link,
    anySrc.pdf_link,
    anySrc.document_url,
  ];
  for (const cand of directCandidates) {
    if (typeof cand === 'string' && /^https?:\/\/\S+/i.test(cand.trim())) {
      const baseUrl = cand.trim();
      return {
        baseUrl,
        deepPageUrl: buildDeepPageUrl(baseUrl, pageNumber),
        pageNumber,
        volumeNumber,
        matchedVolumeKey: null,
        matchedFromCatalog: false,
        parsedCitation,
      };
    }
  }

  // 2. Match against master_source_links by pure normalized book title key
  const normBook = parsedCitation.normalizedTitleKey;
  if (normBook) {
    const exact = linksMap[normBook];
    if (exact) {
      const picked = pickUrlFromCatalogRecord(exact, volumeNumber);
      if (picked) {
        return {
          baseUrl: picked.url,
          deepPageUrl: buildDeepPageUrl(picked.url, pageNumber),
          pageNumber,
          volumeNumber,
          matchedVolumeKey: picked.matchedVolumeKey,
          matchedFromCatalog: true,
          matchedLinkRecord: exact,
          parsedCitation,
        };
      }
    }

    // Soft containment lookup for slightly varied editions / prefixes
    if (normBook.length >= 6) {
      for (const [k, rec] of Object.entries(linksMap)) {
        if (k.length >= 6 && (normBook.includes(k) || k.includes(normBook))) {
          const picked = pickUrlFromCatalogRecord(rec, volumeNumber);
          if (picked) {
            return {
              baseUrl: picked.url,
              deepPageUrl: buildDeepPageUrl(picked.url, pageNumber),
              pageNumber,
              volumeNumber,
              matchedVolumeKey: picked.matchedVolumeKey,
              matchedFromCatalog: true,
              matchedLinkRecord: rec,
              parsedCitation,
            };
          }
        }
      }
    }
  }

  return {
    baseUrl: null,
    deepPageUrl: null,
    pageNumber,
    volumeNumber,
    matchedVolumeKey: null,
    matchedFromCatalog: false,
    parsedCitation,
  };
}

// ============================================================================
// LIVE GERMAN BACKEND S3 PDF RESOLVER & UNIFIED CATALOG STATS
// ============================================================================

export interface ResolvePdfRequest {
  book_title?: string;
  resource_id?: string | number | null;
  volume?: string | number | null;
  page?: string | number | null;
  dig_id?: string | number | null;
  project_title?: string | null;
  record_key?: string | null;
  explicit_preview?: boolean;
}

export interface NormalizedAvailableVolume {
  dig_id?: string | number | null;
  volume: number | string;
  label: string;
  fileName?: string;
  totalPages?: number | null;
}

export interface NormalizedAvailableEdition {
  resource_id: string | number;
  title: string;
  author?: string | null;
  label: string;
  volumes_count: number;
  is_exact_same_title: boolean;
  sample_file_name?: string | null;
  total_pages_first_vol?: number | null;
  short_id: string;
}

export interface AppliedCitationOverride {
  scope?: 'single_citation' | 'book_default' | string;
  target_resource_id?: string | number | null;
  target_book_title?: string | null;
  target_dig_id?: string | number | null;
  target_volume?: string | number | null;
  target_page?: number | string | null;
  note?: string | null;
  updated_at?: string | null;
}

export interface PageHighlightBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ResolvePdfResponse {
  found: boolean;
  has_pdf: boolean;
  resource_id?: string | number | null;
  clean_book_title?: string | null;
  author?: string | null;
  volume?: number | string | null;
  dig_id?: string | number | null;
  matched_file_volume?: number | string | null;
  matched_file_label?: string | null;
  matched_file_name?: string | null;
  total_pages?: number | null;
  page?: number | string | null;
  saved_offset: number;
  inline_url?: string | null;
  inline_base_url?: string | null;
  download_url?: string | null;
  available_volumes: NormalizedAvailableVolume[];
  available_editions: NormalizedAvailableEdition[];
  applied_override?: AppliedCitationOverride | null;
  error?: string | null;
  raw?: unknown;
}

export interface ServerSourcesCatalogStats {
  ok: boolean;
  total_resources: number;
  resources_with_pdf: number;
  total_pdf_volumes: number;
  error?: string | null;
  raw?: unknown;
}

/**
 * Builds a deterministic, unique citation `record_key` shared across `resolve-pdf`
 * and `rebind-citation` (`${nodeId || entryName}::${origBookTitle}::${origVol}::${origPage}`).
 */
export function buildSourceCitationRecordKey(params: {
  nodeId?: string | number | null;
  entryName?: string | null;
  bookTitle?: string | null;
  volume?: string | number | null;
  page?: string | number | null;
}): string {
  const anchor =
    String(params.nodeId ?? '').trim() ||
    String(params.entryName ?? '').trim() ||
    'record';
  const book = String(params.bookTitle ?? '').trim() || 'unknown_book';
  const vol = String(params.volume ?? '').trim() || '0';
  const page = String(params.page ?? '').trim() || '0';
  return `${anchor}::${book}::${vol}::${page}`;
}

function normalizeAvailableVolumes(raw: unknown): NormalizedAvailableVolume[] {
  if (!Array.isArray(raw)) return [];
  const out: NormalizedAvailableVolume[] = [];
  for (const item of raw) {
    if (typeof item === 'number' || typeof item === 'string') {
      const num = extractNumericVolume(item);
      const val = num ?? String(item).trim();
      if (val !== '') {
        out.push({ volume: val, label: `المجلد ${val}` });
      }
    } else if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      const rawDigId =
        obj.dig_id !== undefined && obj.dig_id !== null && String(obj.dig_id).trim() !== ''
          ? (obj.dig_id as string | number)
          : null;
      const rawVol = obj.volume ?? obj.volume_number ?? obj.part ?? obj.vol;
      const num = extractNumericVolume(rawVol as string | number | null);
      const val =
        num ??
        (rawVol !== undefined && rawVol !== null && String(rawVol).trim() !== ''
          ? String(rawVol).trim()
          : rawDigId !== null
          ? String(rawDigId)
          : '');
      if (val !== '' || rawDigId !== null) {
        const totalPages =
          typeof obj.total_pages === 'number' && obj.total_pages > 0
            ? obj.total_pages
            : typeof obj.pages === 'number' && obj.pages > 0
            ? obj.pages
            : null;
        const rawLabel =
          typeof obj.label === 'string' && obj.label.trim()
            ? obj.label.trim()
            : `المجلد ${val}`;
        const rawFileName =
          typeof obj.name === 'string' && obj.name.trim()
            ? obj.name.trim()
            : typeof obj.file_name === 'string' && obj.file_name.trim()
            ? obj.file_name.trim()
            : typeof obj.matched_file_name === 'string' &&
              obj.matched_file_name.trim()
            ? obj.matched_file_name.trim()
            : undefined;
        out.push({
          dig_id: rawDigId,
          volume: val,
          label: rawLabel,
          fileName: rawFileName,
          totalPages,
        });
      }
    }
  }
  return out;
}

function normalizeAvailableEditions(raw: unknown): NormalizedAvailableEdition[] {
  if (!Array.isArray(raw)) return [];
  const out: NormalizedAvailableEdition[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const rawId = obj.resource_id ?? obj.id;
    if (rawId === undefined || rawId === null || String(rawId).trim() === '') {
      continue;
    }
    const idStr = String(rawId).trim();
    const title =
      typeof obj.title === 'string' && obj.title.trim()
        ? obj.title.trim()
        : typeof obj.clean_book_title === 'string' && obj.clean_book_title.trim()
        ? obj.clean_book_title.trim()
        : `طبعة #${idStr}`;
    const author =
      typeof obj.author === 'string' && obj.author.trim()
        ? obj.author.trim()
        : null;
    const label =
      typeof obj.label === 'string' && obj.label.trim()
        ? obj.label.trim()
        : title;
    const volumesCount =
      typeof obj.volumes_count === 'number' && obj.volumes_count >= 0
        ? obj.volumes_count
        : 0;
    const isExactSameTitle = Boolean(obj.is_exact_same_title);
    const sampleFileName =
      typeof obj.sample_file_name === 'string' && obj.sample_file_name.trim()
        ? obj.sample_file_name.trim()
        : null;
    const totalPagesFirstVol =
      typeof obj.total_pages_first_vol === 'number' &&
      obj.total_pages_first_vol > 0
        ? obj.total_pages_first_vol
        : null;
    const shortId =
      typeof obj.short_id === 'string' && obj.short_id.trim()
        ? obj.short_id.trim()
        : idStr.length > 8
        ? idStr.slice(-6)
        : idStr;
    out.push({
      resource_id: rawId as string | number,
      title,
      author,
      label,
      volumes_count: volumesCount,
      is_exact_same_title: isExactSameTitle,
      sample_file_name: sampleFileName,
      total_pages_first_vol: totalPagesFirstVol,
      short_id: shortId,
    });
  }
  return out;
}

function normalizeAppliedOverride(raw: unknown): AppliedCitationOverride | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (
    !obj.scope &&
    obj.target_resource_id === undefined &&
    obj.target_book_title === undefined &&
    obj.target_volume === undefined &&
    obj.target_page === undefined
  ) {
    return null;
  }
  return {
    scope: typeof obj.scope === 'string' ? obj.scope : undefined,
    target_resource_id:
      (obj.target_resource_id as string | number | null) ?? null,
    target_book_title:
      typeof obj.target_book_title === 'string' && obj.target_book_title.trim()
        ? obj.target_book_title.trim()
        : null,
    target_dig_id: (obj.target_dig_id as string | number | null) ?? null,
    target_volume: (obj.target_volume as string | number | null) ?? null,
    target_page: (obj.target_page as number | string | null) ?? null,
    note: typeof obj.note === 'string' && obj.note.trim() ? obj.note.trim() : null,
    updated_at:
      typeof obj.updated_at === 'string' ? obj.updated_at : null,
  };
}

/**
 * Calls `POST https://2-28-111-169.sslip.io/api/v1/juthori/sources-registry/resolve-pdf`
 * to retrieve edition-aware metadata (`resource_id`, `dig_id`, `saved_offset`,
 * `available_volumes`, `available_editions`, `applied_override`, `total_pages`) for the Manuscript Lens.
 */
export async function resolveSourcePdfFromServer(
  req: ResolvePdfRequest,
  signal?: AbortSignal
): Promise<ResolvePdfResponse> {
  const payload: Record<string, unknown> = {};
  if (req.book_title && req.book_title.trim()) {
    payload.book_title = req.book_title.trim();
  }
  if (
    req.resource_id !== undefined &&
    req.resource_id !== null &&
    String(req.resource_id).trim() !== ''
  ) {
    payload.resource_id = req.resource_id;
  }
  const cleanVol = extractNumericVolume(req.volume);
  if (cleanVol) {
    payload.volume = cleanVol;
  } else if (
    req.volume !== undefined &&
    req.volume !== null &&
    String(req.volume).trim() !== ''
  ) {
    payload.volume = String(req.volume).trim();
  }
  const cleanPage = extractNumericPage(req.page);
  if (cleanPage) {
    payload.page = cleanPage;
  }
  if (
    req.dig_id !== undefined &&
    req.dig_id !== null &&
    String(req.dig_id).trim() !== ''
  ) {
    payload.dig_id = req.dig_id;
  }
  if (req.project_title && req.project_title.trim()) {
    payload.project_title = req.project_title.trim();
  }
  if (req.record_key && req.record_key.trim()) {
    payload.record_key = req.record_key.trim();
  }
  if (req.explicit_preview) {
    payload.explicit_preview = true;
  }

  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_RESOLVE_PDF_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      externalSignal: signal,
      timeoutMs: 15000,
    });

    const parsedResp = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsedResp.ok || !parsedResp.data) {
      return {
        found: false,
        has_pdf: false,
        saved_offset: 0,
        available_volumes: [],
        available_editions: [],
        applied_override: null,
        error:
          parsedResp.error ||
          `تعذر الاستجابة من خادم الأرشيف (HTTP ${resp.status})`,
      };
    }

    const data = parsedResp.data;
    const inlineBase =
      typeof data.inline_base_url === 'string' && data.inline_base_url.trim()
        ? data.inline_base_url.trim()
        : typeof data.inline_url === 'string' && data.inline_url.trim()
        ? data.inline_url.trim().split('#')[0]
        : null;

    const resolvedPage =
      extractNumericPage(data.page as string | number | null) ?? cleanPage;

    const rawInlineUrl =
      typeof data.inline_url === 'string' && data.inline_url.trim()
        ? data.inline_url.trim()
        : inlineBase
        ? buildDeepPageUrl(inlineBase, resolvedPage)
        : null;

    const finalInlineUrl =
      rawInlineUrl && resolvedPage && !rawInlineUrl.includes('#page=')
        ? buildDeepPageUrl(rawInlineUrl, resolvedPage)
        : rawInlineUrl;

    const resolvedResourceId =
      (data.resource_id as string | number | null) ?? null;
    const resolvedDigId = (data.dig_id as string | number | null) ?? null;
    const resolvedTotalPages =
      typeof data.total_pages === 'number' && data.total_pages > 0
        ? data.total_pages
        : null;

    const rawSavedOffset = Number(data.saved_offset ?? 0);
    const savedOffset = Number.isFinite(rawSavedOffset)
      ? Math.trunc(rawSavedOffset)
      : 0;

    const hasDigitizedLens = Boolean(
      data.has_pdf &&
        (resolvedResourceId !== null ||
          resolvedDigId !== null ||
          Boolean(finalInlineUrl))
    );

    return {
      found: Boolean(data.found),
      has_pdf: hasDigitizedLens,
      resource_id: resolvedResourceId,
      clean_book_title:
        typeof data.clean_book_title === 'string' && data.clean_book_title.trim()
          ? data.clean_book_title.trim()
          : null,
      author:
        typeof data.author === 'string' && data.author.trim()
          ? data.author.trim()
          : null,
      volume: (data.volume as number | string | null) ?? cleanVol ?? null,
      dig_id: resolvedDigId,
      matched_file_volume:
        (data.matched_file_volume as number | string | null) ??
        (data.volume as number | string | null) ??
        cleanVol ??
        null,
      matched_file_label:
        typeof data.matched_file_label === 'string' &&
        data.matched_file_label.trim()
          ? data.matched_file_label.trim()
          : null,
      matched_file_name:
        typeof data.matched_file_name === 'string' &&
        data.matched_file_name.trim()
          ? data.matched_file_name.trim()
          : null,
      total_pages: resolvedTotalPages,
      page: resolvedPage ?? null,
      saved_offset: savedOffset,
      inline_url: finalInlineUrl,
      inline_base_url: inlineBase,
      download_url:
        typeof data.download_url === 'string' && data.download_url.trim()
          ? data.download_url.trim()
          : inlineBase,
      available_volumes: normalizeAvailableVolumes(data.available_volumes),
      available_editions: normalizeAvailableEditions(data.available_editions),
      applied_override: normalizeAppliedOverride(data.applied_override),
      error: typeof data.error === 'string' ? data.error : null,
      raw: data,
    };
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') {
      throw err;
    }
    return {
      found: false,
      has_pdf: false,
      saved_offset: 0,
      available_volumes: [],
      available_editions: [],
      applied_override: null,
      error:
        err instanceof Error
          ? err.message
          : 'تعذر الاتصال بخادم الأرشيف الرقمي',
    };
  }
}

/**
 * Searches across the 22,960 digitized sources in the German backend catalog
 * (`GET /api/v1/juthori/sources-registry/editions-and-candidates`) so the researcher
 * can locate any alternative edition or replacement book on the fly.
 */
export async function searchEditionCandidatesFromServer(
  params: {
    q: string;
    current_resource_id?: string | number | null;
    limit?: number;
  },
  signal?: AbortSignal
): Promise<{
  ok: boolean;
  editions: NormalizedAvailableEdition[];
  error?: string | null;
}> {
  const qs = new URLSearchParams();
  qs.set('q', params.q.trim());
  if (
    params.current_resource_id !== undefined &&
    params.current_resource_id !== null &&
    String(params.current_resource_id).trim() !== ''
  ) {
    qs.set('current_resource_id', String(params.current_resource_id));
  }
  qs.set('limit', String(params.limit ?? 20));

  try {
    const resp = await fetchJuthoriWithTimeout(
      `${JUTHORI_EDITIONS_CANDIDATES_URL}?${qs.toString()}`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        externalSignal: signal,
        timeoutMs: 12000,
      }
    );
    const parsed = await safeParseJsonResponse<
      Record<string, unknown> | unknown[]
    >(resp);
    if (!parsed.ok || !parsed.data) {
      return {
        ok: false,
        editions: [],
        error: parsed.error || `تعذر البحث في الكتالوج (HTTP ${resp.status})`,
      };
    }

    const rawList = Array.isArray(parsed.data)
      ? parsed.data
      : parsed.data.editions ??
        parsed.data.candidates ??
        parsed.data.results ??
        parsed.data.items ??
        [];

    return {
      ok: true,
      editions: normalizeAvailableEditions(rawList),
      error: null,
    };
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') {
      throw err;
    }
    return {
      ok: false,
      editions: [],
      error:
        err instanceof Error
          ? err.message
          : 'تعذر الاتصال بمحرك البحث عن الطبعات.',
    };
  }
}

export interface RebindCitationRequest {
  scope: 'single_citation' | 'book_default';
  target_resource_id: string | number;
  target_book_title: string;
  target_dig_id?: string | number | null;
  target_volume?: string | number | null;
  target_page?: number | string | null;
  record_key?: string | null;
  node_id?: string | number | null;
  orig_resource_id?: string | number | null;
  orig_book_title?: string | null;
  note?: string | null;
}

/**
 * Persists a live citation correction (`single_citation`) or book-wide default edition
 * (`book_default`) on the German backend & Neo4j via `POST /api/v1/juthori/sources-registry/rebind-citation`.
 */
export async function rebindSourceCitationOnServer(
  req: RebindCitationRequest
): Promise<{
  ok: boolean;
  applied_override?: AppliedCitationOverride | null;
  error?: string | null;
  raw?: unknown;
}> {
  const payload: Record<string, unknown> = {
    scope: req.scope,
    target_resource_id: req.target_resource_id,
    target_book_title: req.target_book_title.trim(),
  };

  if (
    req.target_dig_id !== undefined &&
    req.target_dig_id !== null &&
    String(req.target_dig_id).trim() !== ''
  ) {
    payload.target_dig_id = req.target_dig_id;
  }
  const cleanVol = extractNumericVolume(req.target_volume);
  if (cleanVol) {
    payload.target_volume = cleanVol;
  } else if (
    req.target_volume !== undefined &&
    req.target_volume !== null &&
    String(req.target_volume).trim() !== ''
  ) {
    payload.target_volume = String(req.target_volume).trim();
  }
  const cleanPage = extractNumericPage(req.target_page);
  if (cleanPage) {
    payload.target_page = cleanPage;
  }
  if (req.record_key && req.record_key.trim()) {
    payload.record_key = req.record_key.trim();
  }
  if (
    req.node_id !== undefined &&
    req.node_id !== null &&
    String(req.node_id).trim() !== ''
  ) {
    payload.node_id = req.node_id;
  }
  if (
    req.orig_resource_id !== undefined &&
    req.orig_resource_id !== null &&
    String(req.orig_resource_id).trim() !== ''
  ) {
    payload.orig_resource_id = req.orig_resource_id;
  }
  if (req.orig_book_title && req.orig_book_title.trim()) {
    payload.orig_book_title = req.orig_book_title.trim();
  }
  if (req.note && req.note.trim()) {
    payload.note = req.note.trim();
  }

  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_REBIND_CITATION_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      timeoutMs: 15000,
    });
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok) {
      return {
        ok: false,
        error:
          parsed.error ||
          `تعذر حفظ تصحيح التوثيق على الخادم (HTTP ${resp.status})`,
      };
    }
    const overrideFromResp =
      normalizeAppliedOverride(parsed.data?.applied_override) ?? {
        scope: req.scope,
        target_resource_id: req.target_resource_id,
        target_book_title: req.target_book_title.trim(),
        target_dig_id: req.target_dig_id ?? null,
        target_volume: cleanVol ?? req.target_volume ?? null,
        target_page: cleanPage ?? req.target_page ?? null,
        note: req.note?.trim() || null,
        updated_at: new Date().toISOString(),
      };
    return {
      ok: true,
      applied_override: overrideFromResp,
      error: null,
      raw: parsed.data,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'تعذر الاتصال بخادم حفظ تصحيح التوثيق.',
    };
  }
}

/**
 * Builds the direct HTTPS URL for rendering a single book page image (`thumb=0` full-res or `thumb=1` filmstrip).
 */
export function buildSourcePageImageUrl(params: {
  resource_id?: string | number | null;
  volume?: string | number | null;
  dig_id?: string | number | null;
  page: number;
  thumb?: 0 | 1;
  highlight?: string | null;
}): string {
  const qs = new URLSearchParams();
  if (
    params.resource_id !== undefined &&
    params.resource_id !== null &&
    String(params.resource_id).trim() !== ''
  ) {
    qs.set('resource_id', String(params.resource_id));
  }
  if (
    params.volume !== undefined &&
    params.volume !== null &&
    String(params.volume).trim() !== ''
  ) {
    qs.set('volume', String(params.volume));
  }
  if (
    params.dig_id !== undefined &&
    params.dig_id !== null &&
    String(params.dig_id).trim() !== ''
  ) {
    qs.set('dig_id', String(params.dig_id));
  }
  qs.set('page', String(Math.max(1, Math.round(params.page))));
  qs.set('thumb', String(params.thumb ?? 0));
  if (params.highlight && params.highlight.trim()) {
    qs.set('highlight', params.highlight.trim());
  }
  return `${JUTHORI_PAGE_IMAGE_URL}?${qs.toString()}`;
}

export interface FetchPageImageResult {
  ok: boolean;
  objectUrl: string | null;
  highlightBoxes: PageHighlightBox[];
  error?: string | null;
}

function parseHighlightBoxesHeader(rawHeader: string | null): PageHighlightBox[] {
  if (!rawHeader || !rawHeader.trim()) return [];
  try {
    const parsed = JSON.parse(rawHeader);
    if (!Array.isArray(parsed)) return [];
    const boxes: PageHighlightBox[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const x = Number(obj.x);
      const y = Number(obj.y);
      const w = Number(obj.w);
      const h = Number(obj.h);
      if (
        Number.isFinite(x) &&
        Number.isFinite(y) &&
        Number.isFinite(w) &&
        Number.isFinite(h) &&
        w > 0 &&
        h > 0 &&
        x >= 0 &&
        y >= 0 &&
        x <= 1 &&
        y <= 1
      ) {
        boxes.push({ x, y, w, h });
      }
    }
    return boxes;
  } catch {
    return [];
  }
}

/**
 * Fetches a high-resolution manuscript page image via `fetch` so we can read
 * the `X-Highlight-Boxes` response header (relative 0..1 OCR/text-layer highlight coordinates)
 * and convert the PNG blob into a local Object URL.
 */
export async function fetchSourcePageImageWithHighlights(
  params: {
    resource_id?: string | number | null;
    volume?: string | number | null;
    dig_id?: string | number | null;
    page: number;
    highlight?: string | null;
  },
  signal?: AbortSignal
): Promise<FetchPageImageResult> {
  const url = buildSourcePageImageUrl({
    ...params,
    thumb: 0,
  });

  try {
    const resp = await fetchJuthoriWithTimeout(url, {
      method: 'GET',
      headers: { Accept: 'image/png,image/*,*/*' },
      externalSignal: signal,
      timeoutMs: 25000,
    });

    if (!resp.ok) {
      return {
        ok: false,
        objectUrl: null,
        highlightBoxes: [],
        error: `تعذر جلب صورة الصفحة ${params.page} من الأرشيف (HTTP ${resp.status})`,
      };
    }

    const contentType = (resp.headers.get('content-type') || '').toLowerCase();
    if (!contentType.startsWith('image/')) {
      return {
        ok: false,
        objectUrl: null,
        highlightBoxes: [],
        error: `لم يُرجع الخادم صورة صالحة للصفحة ${params.page}.`,
      };
    }

    const highlightBoxes = parseHighlightBoxesHeader(
      resp.headers.get('X-Highlight-Boxes')
    );
    const blob = await resp.blob();
    const objectUrl = URL.createObjectURL(blob);

    return {
      ok: true,
      objectUrl,
      highlightBoxes,
      error: null,
    };
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') {
      throw err;
    }
    return {
      ok: false,
      objectUrl: null,
      highlightBoxes: [],
      error:
        err instanceof Error
          ? err.message
          : `تعذر تحميل الصفحة ${params.page} من خادم المخطوطات.`,
    };
  }
}

/**
 * Persists the calibrated page offset (`activePdfPage - printedPage`) for a specific
 * edition (`resource_id`) and volume/file (`volume`, `dig_id`) on the German backend.
 */
export async function saveSourcePageOffset(params: {
  resource_id: string | number;
  volume?: string | number | null;
  dig_id?: string | number | null;
  offset: number;
}): Promise<{ ok: boolean; saved_offset?: number; error?: string | null }> {
  const payload: Record<string, unknown> = {
    resource_id: params.resource_id,
    offset: Math.trunc(params.offset),
  };
  if (
    params.volume !== undefined &&
    params.volume !== null &&
    String(params.volume).trim() !== ''
  ) {
    payload.volume = params.volume;
  }
  if (
    params.dig_id !== undefined &&
    params.dig_id !== null &&
    String(params.dig_id).trim() !== ''
  ) {
    payload.dig_id = params.dig_id;
  }

  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_SAVE_OFFSET_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      timeoutMs: 12000,
    });
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok) {
      return {
        ok: false,
        error: parsed.error || `تعذر حفظ معايرة المجلد (HTTP ${resp.status})`,
      };
    }
    const returnedOffset = Number(parsed.data?.offset ?? parsed.data?.saved_offset ?? params.offset);
    return {
      ok: true,
      saved_offset: Number.isFinite(returnedOffset)
        ? Math.trunc(returnedOffset)
        : Math.trunc(params.offset),
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : 'تعذر الاتصال بخادم حفظ المعايرة.',
    };
  }
}

/**
 * Fetches live catalog statistics directly from the German HTTPS backend
 * (`GET https://2-28-111-169.sslip.io/api/v1/juthori/sources-registry/catalog-stats`)
 * with strict content-type JSON validation (zero mock numbers).
 */
export async function fetchServerSourcesCatalogStats(): Promise<ServerSourcesCatalogStats> {
  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_CATALOG_STATS_URL, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      timeoutMs: 12000,
    });
    const parsedResp = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsedResp.ok || !parsedResp.data) {
      return {
        ok: false,
        total_resources: 0,
        resources_with_pdf: 0,
        total_pdf_volumes: 0,
        error: parsedResp.error || `HTTP ${resp.status}`,
      };
    }
    const data = parsedResp.data;
    const ok = Boolean(
      data.ok !== false &&
        (typeof data.total_resources === 'number' ||
          typeof data.resources_with_pdf === 'number' ||
          typeof data.total_pdf_volumes === 'number')
    );
    return {
      ok,
      total_resources: Number(data.total_resources ?? 0) || 0,
      resources_with_pdf: Number(data.resources_with_pdf ?? 0) || 0,
      total_pdf_volumes: Number(data.total_pdf_volumes ?? 0) || 0,
      error: typeof data.error === 'string' ? data.error : null,
      raw: data,
    };
  } catch (err) {
    return {
      ok: false,
      total_resources: 0,
      resources_with_pdf: 0,
      total_pdf_volumes: 0,
      error:
        err instanceof Error ? err.message : 'تعذر الاتصال بخادم الكتالوج',
    };
  }
}

export interface InBookSearchHit {
  page: number;
  snippet: string;
}

export interface SearchInBookResponse {
  ok: boolean;
  total_pages: number;
  has_text_layer: boolean;
  hits_count: number;
  hits: InBookSearchHit[];
  suggested_index_pages: number[];
  error?: string | null;
}

/**
 * Free instant full-text search inside the currently opened digitized volume
 * (`GET /api/v1/juthori/sources-registry/search-in-book`).
 */
export async function searchInBookFromServer(
  params: {
    resource_id?: string | number | null;
    volume?: string | number | null;
    dig_id?: string | number | null;
    q: string;
  },
  signal?: AbortSignal
): Promise<SearchInBookResponse> {
  const query = params.q.trim();
  if (!query) {
    return {
      ok: true,
      total_pages: 0,
      has_text_layer: true,
      hits_count: 0,
      hits: [],
      suggested_index_pages: [],
    };
  }

  const qs = new URLSearchParams();
  if (
    params.resource_id !== undefined &&
    params.resource_id !== null &&
    String(params.resource_id).trim() !== ''
  ) {
    qs.set('resource_id', String(params.resource_id).trim());
  }
  if (
    params.volume !== undefined &&
    params.volume !== null &&
    String(params.volume).trim() !== ''
  ) {
    qs.set('volume', String(params.volume).trim());
  }
  if (
    params.dig_id !== undefined &&
    params.dig_id !== null &&
    String(params.dig_id).trim() !== ''
  ) {
    qs.set('dig_id', String(params.dig_id).trim());
  }
  qs.set('q', query);

  try {
    const resp = await fetchJuthoriWithTimeout(
      `${JUTHORI_SEARCH_IN_BOOK_URL}?${qs.toString()}`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeoutMs: 25000,
        externalSignal: signal,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      return {
        ok: false,
        total_pages: 0,
        has_text_layer: true,
        hits_count: 0,
        hits: [],
        suggested_index_pages: [],
        error:
          (parsed.data &&
          typeof (parsed.data.error || parsed.data.detail) === 'string'
            ? String(parsed.data.error || parsed.data.detail)
            : parsed.error) || 'تعذر تنفيذ البحث النصي داخل المجلد.',
      };
    }

    const d = parsed.data;
    const rawHits = Array.isArray(d.hits) ? d.hits : [];
    const hits: InBookSearchHit[] = rawHits
      .filter((h): h is Record<string, unknown> =>
        Boolean(h && typeof h === 'object')
      )
      .map((h) => ({
        page: Math.max(1, Number(h.page ?? 1) || 1),
        snippet: String(h.snippet ?? h.text ?? '').trim(),
      }));

    const rawSuggested = Array.isArray(d.suggested_index_pages)
      ? d.suggested_index_pages
      : [];
    const suggestedIndexPages = rawSuggested
      .map((p) => Number(p))
      .filter((p) => Number.isFinite(p) && p > 0)
      .map((p) => Math.trunc(p));

    return {
      ok: d.ok !== false,
      total_pages: Number(d.total_pages ?? 0) || 0,
      has_text_layer: d.has_text_layer !== false,
      hits_count: Number(d.hits_count ?? hits.length) || hits.length,
      hits,
      suggested_index_pages: suggestedIndexPages,
      error: typeof d.error === 'string' ? d.error : null,
    };
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    return {
      ok: false,
      total_pages: 0,
      has_text_layer: true,
      hits_count: 0,
      hits: [],
      suggested_index_pages: [],
      error: isAbort
        ? 'تم إلغاء البحث.'
        : 'تعذر الاتصال بخادم البحث النصي داخل الكتاب.',
    };
  }
}

