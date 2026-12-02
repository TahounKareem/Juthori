import { collection, doc, getDocs, setDoc } from 'firebase/firestore';
import { auth, db, staffAuth, staffDb } from './firebase';
import { isRuntimeStaffSession } from './firestoreService';
import { CorroboratingAlphaEvidence } from '../types/juthori';
import {
  JUTHORI_CATALOG_STATS_URL,
  JUTHORI_RESOLVE_PDF_URL,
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
  project_title?: string | null;
}

export interface NormalizedAvailableVolume {
  volume: number | string;
  label: string;
  fileName?: string;
  totalPages?: number | null;
}

export interface ResolvePdfResponse {
  found: boolean;
  has_pdf: boolean;
  resource_id?: string | number | null;
  clean_book_title?: string | null;
  author?: string | null;
  volume?: number | string | null;
  matched_file_volume?: number | string | null;
  matched_file_name?: string | null;
  total_pages?: number | null;
  page?: number | string | null;
  inline_url?: string | null;
  inline_base_url?: string | null;
  download_url?: string | null;
  available_volumes: NormalizedAvailableVolume[];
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

function normalizeAvailableVolumes(raw: unknown): NormalizedAvailableVolume[] {
  if (!Array.isArray(raw)) return [];
  const out: NormalizedAvailableVolume[] = [];
  for (const item of raw) {
    if (typeof item === 'number' || typeof item === 'string') {
      const num = extractNumericVolume(item);
      const val = num ?? String(item).trim();
      if (val !== '') {
        out.push({ volume: val, label: `ج ${val}` });
      }
    } else if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      const rawVol = obj.volume ?? obj.volume_number ?? obj.part ?? obj.vol;
      const num = extractNumericVolume(rawVol as string | number | null);
      const val = num ?? (rawVol !== undefined && rawVol !== null ? String(rawVol) : '');
      if (val !== '') {
        const totalPages =
          typeof obj.total_pages === 'number'
            ? obj.total_pages
            : typeof obj.pages === 'number'
            ? obj.pages
            : null;
        out.push({
          volume: val,
          label: `ج ${val}`,
          fileName:
            typeof obj.file_name === 'string'
              ? obj.file_name
              : typeof obj.matched_file_name === 'string'
              ? obj.matched_file_name
              : undefined,
          totalPages,
        });
      }
    }
  }
  return out;
}

/**
 * Calls the same-origin proxy `POST /api/v1/juthori/sources-registry/resolve-pdf`
 * to retrieve an AWS S3 Presigned `inline_url` (#page=X) and `download_url`
 * from the unified 22,960-source catalog on the German engine.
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
  }
  const cleanPage = extractNumericPage(req.page);
  if (cleanPage) {
    payload.page = cleanPage;
  }
  if (req.project_title && req.project_title.trim()) {
    payload.project_title = req.project_title.trim();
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
        available_volumes: [],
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

    return {
      found: Boolean(data.found),
      has_pdf: Boolean(data.has_pdf && finalInlineUrl),
      resource_id: (data.resource_id as string | number | null) ?? null,
      clean_book_title:
        typeof data.clean_book_title === 'string' && data.clean_book_title.trim()
          ? data.clean_book_title.trim()
          : null,
      author:
        typeof data.author === 'string' && data.author.trim()
          ? data.author.trim()
          : null,
      volume: (data.volume as number | string | null) ?? cleanVol ?? null,
      matched_file_volume:
        (data.matched_file_volume as number | string | null) ??
        (data.volume as number | string | null) ??
        cleanVol ??
        null,
      matched_file_name:
        typeof data.matched_file_name === 'string' &&
        data.matched_file_name.trim()
          ? data.matched_file_name.trim()
          : null,
      total_pages:
        typeof data.total_pages === 'number' && data.total_pages > 0
          ? data.total_pages
          : null,
      page: resolvedPage ?? null,
      inline_url: finalInlineUrl,
      inline_base_url: inlineBase,
      download_url:
        typeof data.download_url === 'string' && data.download_url.trim()
          ? data.download_url.trim()
          : inlineBase,
      available_volumes: normalizeAvailableVolumes(data.available_volumes),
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
      available_volumes: [],
      error:
        err instanceof Error
          ? err.message
          : 'تعذر الاتصال بخادم الأرشيف الرقمي',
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

