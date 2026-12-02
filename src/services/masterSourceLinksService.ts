import { collection, doc, getDocs, setDoc } from 'firebase/firestore';
import { auth, db, staffAuth, staffDb } from './firebase';
import { isRuntimeStaffSession } from './firestoreService';
import { CorroboratingAlphaEvidence } from '../types/juthori';

export interface MasterSourceLinkRecord {
  id: string;
  bookTitle: string;
  normalizedTitleKey: string;
  s3Url: string;
  notes?: string;
  updatedByName: string;
  updatedAt: string;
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
};

export function normalizeBookTitleKey(title?: string | null): string {
  if (!title) return '';
  return title
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function extractNumericPage(pageRaw?: string | number | null): number | null {
  if (pageRaw === null || pageRaw === undefined) return null;
  const ascii = String(pageRaw).replace(/[٠-٩]/g, (d) => ARABIC_DIGITS_MAP[d] || d);
  const match = ascii.match(/\d+/);
  if (!match) return null;
  const parsed = Number.parseInt(match[0], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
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

export function indexMasterSourceLinks(
  records: MasterSourceLinkRecord[]
): Record<string, MasterSourceLinkRecord> {
  const map: Record<string, MasterSourceLinkRecord> = {};
  for (const rec of records) {
    const key = rec.normalizedTitleKey || normalizeBookTitleKey(rec.bookTitle);
    if (key) {
      map[key] = rec;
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
        const record: MasterSourceLinkRecord = {
          id: docSnap.id,
          bookTitle: String(data.bookTitle).trim(),
          normalizedTitleKey:
            String(data.normalizedTitleKey || '').trim() ||
            normalizeBookTitleKey(String(data.bookTitle)),
          s3Url: String(data.s3Url).trim(),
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
}): Promise<{ ok: boolean; record?: MasterSourceLinkRecord; errorAr?: string }> {
  const cleanTitle = params.bookTitle.trim();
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
  const record: MasterSourceLinkRecord = {
    id,
    bookTitle: cleanTitle.slice(0, 260),
    normalizedTitleKey: normalizedTitleKey.slice(0, 260),
    s3Url: cleanUrl.slice(0, 1000),
    ...(params.notes?.trim() ? { notes: params.notes.trim().slice(0, 300) } : {}),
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

export interface ResolvedSourceDocument {
  baseUrl: string | null;
  deepPageUrl: string | null;
  pageNumber: number | null;
  matchedFromCatalog: boolean;
  matchedLinkRecord?: MasterSourceLinkRecord;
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

export function resolveSourceDocumentUrl(
  source: CorroboratingAlphaEvidence,
  linksMap: Record<string, MasterSourceLinkRecord>
): ResolvedSourceDocument {
  const pageNumber = extractNumericPage(source.page);

  // 1. Check direct URL fields on source object (API / backend payload)
  const directCandidates = [
    source.s3_url,
    source.pdf_url,
    source.file_url,
    source.source_url,
    source.url,
    source.book_url,
    source.download_url,
  ];
  for (const cand of directCandidates) {
    if (typeof cand === 'string' && /^https?:\/\/\S+/i.test(cand.trim())) {
      const baseUrl = cand.trim();
      return {
        baseUrl,
        deepPageUrl: buildDeepPageUrl(baseUrl, pageNumber),
        pageNumber,
        matchedFromCatalog: false,
      };
    }
  }

  // 2. Match against master_source_links by normalized book title
  const normBook = normalizeBookTitleKey(source.source_book);
  if (normBook) {
    const exact = linksMap[normBook];
    if (exact && /^https?:\/\/\S+/i.test(exact.s3Url)) {
      return {
        baseUrl: exact.s3Url,
        deepPageUrl: buildDeepPageUrl(exact.s3Url, pageNumber),
        pageNumber,
        matchedFromCatalog: true,
        matchedLinkRecord: exact,
      };
    }

    // Soft containment lookup for slightly varied editions / prefixes
    if (normBook.length >= 6) {
      for (const [k, rec] of Object.entries(linksMap)) {
        if (
          k.length >= 6 &&
          (normBook.includes(k) || k.includes(normBook)) &&
          /^https?:\/\/\S+/i.test(rec.s3Url)
        ) {
          return {
            baseUrl: rec.s3Url,
            deepPageUrl: buildDeepPageUrl(rec.s3Url, pageNumber),
            pageNumber,
            matchedFromCatalog: true,
            matchedLinkRecord: rec,
          };
        }
      }
    }
  }

  return {
    baseUrl: null,
    deepPageUrl: null,
    pageNumber,
    matchedFromCatalog: false,
  };
}
