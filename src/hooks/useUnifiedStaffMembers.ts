/**
 * Unified Staff Directory Hook (`useUnifiedStaffMembers`).
 * Merges every active staff/admin/researcher member by normalized `email.toLowerCase()` across:
 *   1. Firestore `team_members` + any staff-roled documents in `users`
 *   2. German backend `researcher_scopes` (`/api/v1/juthori/executive/overview` & `master-stats`)
 *   3. Approved founding & core team accounts (so no real team member is ever hidden)
 * Every returned member's `role` is strictly normalized to one of the 12 official roles
 * from `src/constants/rolesRegistry.ts`.
 */

import { useCallback, useEffect, useState } from 'react';
import {
  JUTHORI_EXECUTIVE_OVERVIEW_URL,
  fetchJuthoriWithTimeout,
  safeParseJsonResponse,
} from '../config/juthoriApiConfig';
import {
  getRoleSortOrder,
  normalizeStaffRole,
} from '../constants/rolesRegistry';
import {
  DEFAULT_GENERAL_MANAGER_MEMBER,
  DEFAULT_KNOWLEDGE_EDITOR_MEMBER,
  FOUNDING_MAESTRO_MEMBER,
  TeamMemberRecord,
  fetchAllTeamMembersFromFirebase,
  getPermissionsForTeamRole,
} from '../services/firestoreService';

const APPROVED_CORE_STAFF_FALLBACKS: TeamMemberRecord[] = [
  {
    ...FOUNDING_MAESTRO_MEMBER,
    role: normalizeStaffRole(FOUNDING_MAESTRO_MEMBER.role),
  },
  {
    ...DEFAULT_GENERAL_MANAGER_MEMBER,
    role: normalizeStaffRole(DEFAULT_GENERAL_MANAGER_MEMBER.role),
  },
  {
    ...DEFAULT_KNOWLEDGE_EDITOR_MEMBER,
    role: normalizeStaffRole(DEFAULT_KNOWLEDGE_EDITOR_MEMBER.role),
  },
];

function makeCanonicalMemberId(email: string): string {
  return `team_usr_${email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
}

function resolveFriendlyScopeName(
  displayName?: string | null,
  email?: string | null
): string {
  const cleanName = String(displayName || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (
    cleanName &&
    !cleanName.startsWith('team_usr_') &&
    !cleanName.includes('@')
  ) {
    return cleanName;
  }
  if (cleanEmail === 'eng.kareemsherif@gmail.com') return 'الباحث كريم';
  if (cleanEmail === 'hassan.alamri@adamresearchcenter.net') return 'حسن العامري';
  if (cleanEmail === 'kaouther.douzi@adamresearchcenter.net') return 'كوثر دوزي';
  if (cleanEmail === 'kareem.tahoun@adamresearchcenter.net') return 'كريم طاحون';
  if (cleanEmail.includes('orders') || cleanEmail.includes('support')) {
    return 'طلبات العملاء';
  }
  const localPart = cleanEmail.split('@')[0] || 'عضو فريق';
  return localPart
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export async function fetchUnifiedStaffMembers(): Promise<TeamMemberRecord[]> {
  const byEmail = new Map<string, TeamMemberRecord>();

  // 1. Firestore `team_members` + staff-roled docs in `users` (highest precedence)
  try {
    const firebaseMembers = await fetchAllTeamMembersFromFirebase();
    for (const m of firebaseMembers) {
      const emailKey = String(m.email || '').trim().toLowerCase();
      if (!emailKey) continue;
      const cleanRole = normalizeStaffRole(m.role);
      byEmail.set(emailKey, {
        ...m,
        email: m.email.trim(),
        role: cleanRole,
        permissions:
          m.permissions && m.permissions.length > 0
            ? m.permissions
            : getPermissionsForTeamRole(cleanRole),
      });
    }
  } catch {
    // Continue merging other sources gracefully
  }

  // 2. German Backend `researcher_scopes` from `/api/v1/juthori/executive/overview`
  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_EXECUTIVE_OVERVIEW_URL, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      timeoutMs: 9000,
    });
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (parsed.ok && parsed.data) {
      const sf = (parsed.data.scientific_factory || {}) as Record<string, unknown>;
      const rawScopes = Array.isArray(sf.researcher_scopes)
        ? sf.researcher_scopes
        : [];
      for (const s of rawScopes) {
        if (!s || typeof s !== 'object') continue;
        const obj = s as Record<string, unknown>;
        const email = String(obj.email || '').trim();
        const emailKey = email.toLowerCase();
        if (!emailKey || !emailKey.includes('@')) continue;

        const existing = byEmail.get(emailKey);
        const normRole = normalizeStaffRole(String(obj.role_title || 'مدير البحوث'));
        if (!existing) {
          byEmail.set(emailKey, {
            id:
              String(obj.researcher_id || '').trim() ||
              makeCanonicalMemberId(emailKey),
            name: resolveFriendlyScopeName(
              String(obj.display_name || ''),
              email
            ),
            email,
            passwordHash: '',
            role: normRole,
            status: obj.is_active === 0 ? 'موقوف' : 'نشط',
            assignedTickets: 0,
            completedTickets: 0,
            avgCompletionTime: 'نشط',
            permissions: getPermissionsForTeamRole(normRole),
            createdAt: new Date().toISOString(),
          });
        } else if (
          existing.name.startsWith('team_usr_') ||
          existing.name === existing.email
        ) {
          byEmail.set(emailKey, {
            ...existing,
            name: resolveFriendlyScopeName(
              String(obj.display_name || ''),
              email
            ),
          });
        }
      }
    }
  } catch {
    // Non-blocking fallback
  }

  // 3. Ensure approved core team accounts are always represented
  for (const core of APPROVED_CORE_STAFF_FALLBACKS) {
    const emailKey = core.email.trim().toLowerCase();
    if (!byEmail.has(emailKey)) {
      byEmail.set(emailKey, {
        ...core,
        role: normalizeStaffRole(core.role),
      });
    }
  }

  // Sort deterministically by official 12-role rank, then alphabetically by name
  return Array.from(byEmail.values()).sort((a, b) => {
    const orderDiff = getRoleSortOrder(a.role) - getRoleSortOrder(b.role);
    if (orderDiff !== 0) return orderDiff;
    return (a.name || '').localeCompare(b.name || '', 'ar');
  });
}

export function useUnifiedStaffMembers(enabled = true) {
  const [members, setMembers] = useState<TeamMemberRecord[]>(
    APPROVED_CORE_STAFF_FALLBACKS
  );
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      const merged = await fetchUnifiedStaffMembers();
      setMembers(merged);
      return merged;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void refresh();
  }, [enabled, refresh]);

  return {
    members,
    setMembers,
    isLoading,
    refresh,
  };
}
