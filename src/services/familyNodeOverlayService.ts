import { JUTHORI_FAMILY_NODE_CUSTOM_OVERLAY_URL } from '../config/juthoriApiConfig';

export interface FamilyNodeCustomOverlay {
  kunya: string;
  epithet: string;
  wasmOrAzwa: string;
  detailedHomelands: string;
  historicalBioNotes: string;
  updatedAt?: string;
}

export const EMPTY_FAMILY_NODE_CUSTOM_OVERLAY: FamilyNodeCustomOverlay = {
  kunya: '',
  epithet: '',
  wasmOrAzwa: '',
  detailedHomelands: '',
  historicalBioNotes: '',
};

export interface FamilyNodeOverlayScopeParams {
  userId: string;
  treeId: string;
  familyNodeId: string;
}

const LOCAL_OVERLAY_KEY_PREFIX = 'juthori_family_node_custom_overlay_v1::';

function buildLocalOverlayKey(params: FamilyNodeOverlayScopeParams): string {
  const uid = (params.userId || 'anon').trim();
  const tid = (params.treeId || 'default').trim();
  const fnid = (params.familyNodeId || 'direct_family').trim();
  return `${LOCAL_OVERLAY_KEY_PREFIX}${uid}::${tid}::${fnid}`;
}

function normalizeOverlayPayload(raw: unknown): FamilyNodeCustomOverlay {
  if (!raw || typeof raw !== 'object') {
    return { ...EMPTY_FAMILY_NODE_CUSTOM_OVERLAY };
  }
  const obj = raw as Record<string, unknown>;
  const nested =
    obj.overlay && typeof obj.overlay === 'object'
      ? (obj.overlay as Record<string, unknown>)
      : obj.data && typeof obj.data === 'object'
      ? (obj.data as Record<string, unknown>)
      : obj;

  const str = (...keys: string[]): string => {
    for (const k of keys) {
      const v = nested[k];
      if (typeof v === 'string' && v.trim()) return v.trim();
    }
    return '';
  };

  return {
    kunya: str('kunya'),
    epithet: str('epithet', 'laqab', 'title'),
    wasmOrAzwa: str('wasmOrAzwa', 'wasm_or_azwa', 'wasm', 'azwa'),
    detailedHomelands: str(
      'detailedHomelands',
      'detailed_homelands',
      'homelands'
    ),
    historicalBioNotes: str(
      'historicalBioNotes',
      'historical_bio_notes',
      'notes',
      'bio'
    ),
    updatedAt: str('updatedAt', 'updated_at') || undefined,
  };
}

export function hasAnyFamilyNodeOverlayData(
  overlay?: FamilyNodeCustomOverlay | null
): boolean {
  if (!overlay) return false;
  return Boolean(
    overlay.kunya.trim() ||
      overlay.epithet.trim() ||
      overlay.wasmOrAzwa.trim() ||
      overlay.detailedHomelands.trim() ||
      overlay.historicalBioNotes.trim()
  );
}

export function formatFamilyNodeOverlaySummary(
  overlay?: FamilyNodeCustomOverlay | null
): string {
  if (!overlay) return '';
  return [
    overlay.kunya.trim(),
    overlay.epithet.trim(),
    overlay.wasmOrAzwa.trim(),
    overlay.detailedHomelands.trim(),
  ]
    .filter(Boolean)
    .join(' · ');
}

function readLocalOverlay(
  params: FamilyNodeOverlayScopeParams
): FamilyNodeCustomOverlay | null {
  try {
    const raw = window.localStorage.getItem(buildLocalOverlayKey(params));
    if (!raw) return null;
    return normalizeOverlayPayload(JSON.parse(raw));
  } catch {
    return null;
  }
}

function writeLocalOverlay(
  params: FamilyNodeOverlayScopeParams,
  overlay: FamilyNodeCustomOverlay
): void {
  try {
    window.localStorage.setItem(
      buildLocalOverlayKey(params),
      JSON.stringify(overlay)
    );
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Fetches the user-isolated custom overlay for the Direct Family node from the
 * official German backend without ever touching canonical Adam Tree reference data.
 */
export async function fetchFamilyNodeCustomOverlay(
  params: FamilyNodeOverlayScopeParams & { signal?: AbortSignal }
): Promise<{
  overlay: FamilyNodeCustomOverlay;
  source: 'server' | 'local' | 'empty';
}> {
  const localCached = readLocalOverlay(params);
  try {
    const qs = new URLSearchParams({
      user_id: params.userId || 'guest',
      tree_id: params.treeId || 'default',
      family_node_id: params.familyNodeId || 'direct_family',
    });
    const res = await fetch(
      `${JUTHORI_FAMILY_NODE_CUSTOM_OVERLAY_URL}?${qs.toString()}`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: params.signal,
      }
    );
    if (res.ok) {
      const json = await res.json();
      const parsed = normalizeOverlayPayload(json);
      if (hasAnyFamilyNodeOverlayData(parsed)) {
        writeLocalOverlay(params, parsed);
        return { overlay: parsed, source: 'server' };
      }
      if (localCached && hasAnyFamilyNodeOverlayData(localCached)) {
        return { overlay: localCached, source: 'local' };
      }
      return { overlay: parsed, source: 'server' };
    }
  } catch {
    // Network / abort fallback to user-scoped local cache
  }

  if (localCached) {
    return { overlay: localCached, source: 'local' };
  }
  return { overlay: { ...EMPTY_FAMILY_NODE_CUSTOM_OVERLAY }, source: 'empty' };
}

/**
 * Saves user-isolated custom overlay details for the Direct Family node to the
 * official German backend (`POST /api/v1/juthori/family-node/custom-overlay`).
 */
export async function saveFamilyNodeCustomOverlay(
  params: FamilyNodeOverlayScopeParams & { overlay: FamilyNodeCustomOverlay }
): Promise<{
  overlay: FamilyNodeCustomOverlay;
  source: 'server' | 'local';
}> {
  const cleanOverlay: FamilyNodeCustomOverlay = {
    kunya: params.overlay.kunya.trim(),
    epithet: params.overlay.epithet.trim(),
    wasmOrAzwa: params.overlay.wasmOrAzwa.trim(),
    detailedHomelands: params.overlay.detailedHomelands.trim(),
    historicalBioNotes: params.overlay.historicalBioNotes.trim(),
    updatedAt: new Date().toISOString(),
  };

  writeLocalOverlay(params, cleanOverlay);

  try {
    const res = await fetch(JUTHORI_FAMILY_NODE_CUSTOM_OVERLAY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        user_id: params.userId || 'guest',
        tree_id: params.treeId || 'default',
        family_node_id: params.familyNodeId || 'direct_family',
        kunya: cleanOverlay.kunya,
        epithet: cleanOverlay.epithet,
        wasm_or_azwa: cleanOverlay.wasmOrAzwa,
        detailed_homelands: cleanOverlay.detailedHomelands,
        historical_bio_notes: cleanOverlay.historicalBioNotes,
      }),
    });

    if (res.ok) {
      const json = await res.json().catch(() => null);
      const synced = json ? normalizeOverlayPayload(json) : cleanOverlay;
      const finalOverlay = hasAnyFamilyNodeOverlayData(synced)
        ? { ...cleanOverlay, ...synced }
        : cleanOverlay;
      writeLocalOverlay(params, finalOverlay);
      return { overlay: finalOverlay, source: 'server' };
    }
  } catch {
    // Fallback to user-scoped local mirror
  }

  return { overlay: cleanOverlay, source: 'local' };
}
