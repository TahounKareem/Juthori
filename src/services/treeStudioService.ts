import {
  JUTHORI_TREE_STUDIO_PROFILE_URL,
  JUTHORI_TREE_STUDIO_SAVE_OR_EXPORT_URL,
  fetchJuthoriWithTimeout,
  safeParseJsonResponse,
} from '../config/juthoriApiConfig';
import type { PosterTemplateId } from '../components/tree-studio/treePosterLayoutEngine';

export type StudioPaperSizeId = 'A4' | 'A3' | 'A2' | 'A1' | 'A0' | 'scroll';
export type StudioPaperOrientation = 'portrait' | 'landscape';
export type StudioTilingGrid = '1x1' | '2x2' | '3x3' | '4x4';

export interface TreeStudioProfileData {
  template: PosterTemplateId;
  posterTitle: string;
  subtitle: string;
  tribeOrHouseName: string;
  homelands: string;
  rootAncestorsChain: string[];
  bismillah: string;
  quranVerse: string;
  hadithText: string;
  historicalIntro: string;
  sourcesAndNotes: string;
  preparedBy: string;
  reviewedBy: string;
  approverRole: string;
  approverName: string;
  sealTitle: string;
  customSealDataUrl?: string | null;
  paperSize: StudioPaperSizeId;
  orientation: StudioPaperOrientation;
  tilingGrid: StudioTilingGrid;
  showDates: boolean;
  showTitles: boolean;
  showDeceasedMarkers: boolean;
  rootScope?: 'tribal_roots' | 'family_only' | 'full_adam';
}

export interface TreeStudioEditionArchiveEntry {
  edition_number: number;
  edition_label: string;
  document_code: string;
  hijri_date: string;
  gregorian_date: string;
  nodes_count: number;
  tree_structure_signature: string;
  template?: string;
  exported_at?: string;
  change_summary?: string;
}

export interface TreeStudioServerState {
  ok: boolean;
  source: 'server' | 'local_fallback';
  tree_id: string;
  current_edition_number: number;
  current_edition_label: string;
  next_edition_number: number;
  next_edition_label: string;
  will_increment_on_export: boolean;
  document_code: string;
  hijri_date: string;
  gregorian_date: string;
  last_tree_hash?: string | null;
  profile: Partial<TreeStudioProfileData> | null;
  editions_history: TreeStudioEditionArchiveEntry[];
  message?: string;
  error?: string;
}

const ARABIC_ORDINALS = [
  'الإصدار الأول',
  'الإصدار الثاني',
  'الإصدار الثالث',
  'الإصدار الرابع',
  'الإصدار الخامس',
  'الإصدار السادس',
  'الإصدار السابع',
  'الإصدار الثامن',
  'الإصدار التاسع',
  'الإصدار العاشر',
];

export function formatArabicEditionLabel(editionNumber: number): string {
  const n = Math.max(1, Math.round(editionNumber || 1));
  if (n <= ARABIC_ORDINALS.length) return ARABIC_ORDINALS[n - 1];
  return `الإصدار رقم ${n}`;
}

export function getCurrentArabicDates(): { hijri: string; gregorian: string } {
  const now = new Date();
  let hijri = '١٤٤٧ هـ';
  let gregorian = '٢٠٢٦ م';
  try {
    hijri = new Intl.DateTimeFormat('ar-SA-u-ca-islamic', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(now);
  } catch {
    // Fallback static
  }
  try {
    gregorian = new Intl.DateTimeFormat('ar-EG', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(now);
  } catch {
    gregorian = now.toISOString().slice(0, 10);
  }
  return { hijri, gregorian };
}

function getLocalFallbackKey(treeId: string): string {
  return `juthori_tree_studio_profile_v1::${treeId}`;
}

function buildLocalFallbackDocCode(treeId: string, editionNumber: number): string {
  let hash = 2166136261;
  for (let i = 0; i < treeId.length; i++) {
    hash ^= treeId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(6, '0').slice(0, 6);
  return `JTH-${hex}-E${String(Math.max(1, editionNumber)).padStart(2, '0')}`;
}

interface LocalStoredStudioBundle {
  current_edition_number: number;
  last_tree_hash: string;
  last_profile_hash: string;
  document_code: string;
  profile: Partial<TreeStudioProfileData>;
  editions_history: TreeStudioEditionArchiveEntry[];
}

function computeSimpleStringHash(input: string): string {
  let h = 5381;
  for (let i = 0; i < input.length; i++) {
    h = (h * 33) ^ input.charCodeAt(i);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function readLocalFallbackBundle(treeId: string): LocalStoredStudioBundle | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(getLocalFallbackKey(treeId));
    if (!raw) return null;
    return JSON.parse(raw) as LocalStoredStudioBundle;
  } catch {
    return null;
  }
}

function writeLocalFallbackBundle(
  treeId: string,
  bundle: LocalStoredStudioBundle
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      getLocalFallbackKey(treeId),
      JSON.stringify(bundle)
    );
  } catch {
    // Ignore quota errors
  }
}

function normalizeServerHistory(raw: unknown): TreeStudioEditionArchiveEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item, idx) => {
      const edNum = Number(item.edition_number ?? item.edition ?? idx + 1) || 1;
      return {
        edition_number: edNum,
        edition_label: String(
          item.edition_label || formatArabicEditionLabel(edNum)
        ),
        document_code: String(
          item.document_code || item.doc_code || `JTH-ED-${edNum}`
        ),
        hijri_date: String(item.hijri_date || ''),
        gregorian_date: String(item.gregorian_date || ''),
        nodes_count: Number(item.nodes_count ?? 0) || 0,
        tree_structure_signature: String(
          item.tree_structure_signature || item.tree_hash || ''
        ),
        template: item.template ? String(item.template) : undefined,
        exported_at: item.exported_at
          ? String(item.exported_at)
          : item.created_at
            ? String(item.created_at)
            : undefined,
        change_summary: item.change_summary
          ? String(item.change_summary)
          : undefined,
      };
    });
}

function normalizeServerResponse(
  raw: Record<string, unknown>,
  treeId: string,
  treeHash: string
): TreeStudioServerState {
  const dates = getCurrentArabicDates();
  const currentEd =
    Number(
      raw.current_edition_number ??
        raw.edition_number ??
        raw.issued_edition_number ??
        0
    ) || 0;
  const nextEd =
    Number(raw.next_edition_number ?? (currentEd > 0 ? currentEd + 1 : 1)) || 1;
  const lastHash =
    raw.last_tree_hash || raw.last_tree_structure_signature
      ? String(raw.last_tree_hash || raw.last_tree_structure_signature)
      : null;
  const willIncrement =
    typeof raw.will_increment_on_export === 'boolean'
      ? raw.will_increment_on_export
      : typeof raw.needs_new_edition === 'boolean'
        ? raw.needs_new_edition
        : currentEd === 0 || (Boolean(lastHash) && lastHash !== treeHash);

  const effectiveEdNum = currentEd > 0 ? currentEd : 1;
  const profileObj =
    raw.profile && typeof raw.profile === 'object'
      ? (raw.profile as Partial<TreeStudioProfileData>)
      : null;

  const history = normalizeServerHistory(
    raw.editions_history ?? raw.history ?? raw.editions
  );

  return {
    ok: true,
    source: 'server',
    tree_id: String(raw.tree_id || treeId),
    current_edition_number: currentEd,
    current_edition_label: String(
      raw.current_edition_label ||
        raw.edition_label ||
        formatArabicEditionLabel(effectiveEdNum)
    ),
    next_edition_number: nextEd,
    next_edition_label: String(
      raw.next_edition_label || formatArabicEditionLabel(nextEd)
    ),
    will_increment_on_export: willIncrement,
    document_code: String(
      raw.document_code ||
        raw.doc_code ||
        buildLocalFallbackDocCode(treeId, effectiveEdNum)
    ),
    hijri_date: String(raw.hijri_date || dates.hijri),
    gregorian_date: String(raw.gregorian_date || dates.gregorian),
    last_tree_hash: lastHash,
    profile: profileObj,
    editions_history: history,
    message: typeof raw.message === 'string' ? raw.message : undefined,
  };
}

/**
 * Fetches saved Tree Studio profile, sequential edition info, dates, and archive
 * from the German backend (`GET /api/v1/juthori/tree-studio/profile`).
 */
export async function fetchTreeStudioProfile(
  treeId: string,
  treeHash: string,
  signal?: AbortSignal
): Promise<TreeStudioServerState> {
  const dates = getCurrentArabicDates();
  const qs = new URLSearchParams({
    tree_id: treeId,
    tree_hash: treeHash,
  });

  try {
    const resp = await fetchJuthoriWithTimeout(
      `${JUTHORI_TREE_STUDIO_PROFILE_URL}?${qs.toString()}`,
      {
        method: 'GET',
        timeoutMs: 12000,
        externalSignal: signal,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (parsed.ok && parsed.data) {
      return normalizeServerResponse(parsed.data, treeId, treeHash);
    }
  } catch {
    // Graceful local fallback below
  }

  const local = readLocalFallbackBundle(treeId);
  const currentEd = local?.current_edition_number || 0;
  const changed =
    currentEd === 0 || (Boolean(local?.last_tree_hash) && local?.last_tree_hash !== treeHash);
  const nextEd = changed ? currentEd + 1 : Math.max(1, currentEd);

  return {
    ok: true,
    source: 'local_fallback',
    tree_id: treeId,
    current_edition_number: currentEd,
    current_edition_label: formatArabicEditionLabel(Math.max(1, currentEd)),
    next_edition_number: nextEd,
    next_edition_label: formatArabicEditionLabel(nextEd),
    will_increment_on_export: changed,
    document_code:
      local?.document_code ||
      buildLocalFallbackDocCode(treeId, Math.max(1, currentEd || 1)),
    hijri_date: dates.hijri,
    gregorian_date: dates.gregorian,
    last_tree_hash: local?.last_tree_hash || null,
    profile: local?.profile || null,
    editions_history: local?.editions_history || [],
  };
}

export interface SaveOrExportTreeStudioPayload {
  tree_id: string;
  tree_structure_signature: string;
  nodes_count: number;
  issue_official_edition: boolean;
  force_new_edition?: boolean;
  profile: TreeStudioProfileData;
}

/**
 * Persists Tree Studio profile and optionally issues/increments an official sequential edition
 * on the German backend (`POST /api/v1/juthori/tree-studio/save-or-export`).
 */
export async function saveOrExportTreeStudioProfile(
  payload: SaveOrExportTreeStudioPayload
): Promise<TreeStudioServerState> {
  const dates = getCurrentArabicDates();

  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_TREE_STUDIO_SAVE_OR_EXPORT_URL,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        timeoutMs: 15000,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (parsed.ok && parsed.data) {
      const normalized = normalizeServerResponse(
        parsed.data,
        payload.tree_id,
        payload.tree_structure_signature
      );
      // Mirror into local storage so offline preview stays synced
      writeLocalFallbackBundle(payload.tree_id, {
        current_edition_number: normalized.current_edition_number,
        last_tree_hash: payload.tree_structure_signature,
        last_profile_hash: computeSimpleStringHash(JSON.stringify(payload.profile)),
        document_code: normalized.document_code,
        profile: payload.profile,
        editions_history: normalized.editions_history,
      });
      return normalized;
    }
  } catch {
    // Graceful local edition tracking fallback below
  }

  const prev = readLocalFallbackBundle(payload.tree_id);
  const profileHash = computeSimpleStringHash(JSON.stringify(payload.profile));
  const prevEd = prev?.current_edition_number || 0;
  const hasAnyDiff =
    prevEd === 0 ||
    prev?.last_tree_hash !== payload.tree_structure_signature ||
    prev?.last_profile_hash !== profileHash;

  let issuedEd = prevEd || 1;
  const history = [...(prev?.editions_history || [])];

  if (payload.issue_official_edition && (hasAnyDiff || payload.force_new_edition || prevEd === 0)) {
    issuedEd = prevEd + 1;
    const docCode = buildLocalFallbackDocCode(payload.tree_id, issuedEd);
    history.unshift({
      edition_number: issuedEd,
      edition_label: formatArabicEditionLabel(issuedEd),
      document_code: docCode,
      hijri_date: dates.hijri,
      gregorian_date: dates.gregorian,
      nodes_count: payload.nodes_count,
      tree_structure_signature: payload.tree_structure_signature,
      template: payload.profile.template,
      exported_at: new Date().toISOString(),
      change_summary:
        prevEd === 0
          ? 'الإصدار التأسيسي الأول للمشجرة'
          : prev?.last_tree_hash !== payload.tree_structure_signature
            ? 'ترقية تلقائية لتحديث بيانات أفراد «شجرتي»'
            : 'ترقية لتحديث بيانات الاعتماد أو التصميم',
    });
  }

  const docCode = buildLocalFallbackDocCode(payload.tree_id, issuedEd);
  const nextBundle: LocalStoredStudioBundle = {
    current_edition_number: payload.issue_official_edition ? issuedEd : prevEd,
    last_tree_hash: payload.issue_official_edition
      ? payload.tree_structure_signature
      : prev?.last_tree_hash || '',
    last_profile_hash: payload.issue_official_edition
      ? profileHash
      : prev?.last_profile_hash || '',
    document_code: docCode,
    profile: payload.profile,
    editions_history: history.slice(0, 25),
  };
  writeLocalFallbackBundle(payload.tree_id, nextBundle);

  return {
    ok: true,
    source: 'local_fallback',
    tree_id: payload.tree_id,
    current_edition_number: nextBundle.current_edition_number,
    current_edition_label: formatArabicEditionLabel(
      Math.max(1, nextBundle.current_edition_number || 1)
    ),
    next_edition_number: nextBundle.current_edition_number + 1,
    next_edition_label: formatArabicEditionLabel(
      nextBundle.current_edition_number + 1
    ),
    will_increment_on_export: !payload.issue_official_edition && hasAnyDiff,
    document_code: docCode,
    hijri_date: dates.hijri,
    gregorian_date: dates.gregorian,
    last_tree_hash: nextBundle.last_tree_hash,
    profile: payload.profile,
    editions_history: nextBundle.editions_history,
  };
}
