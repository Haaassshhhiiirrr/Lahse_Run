/**
 * Universal Player Account & Cloud Save architecture for LAHSE RUN.
 *
 * Security & Honesty Rules:
 * - Never simulates a signed-in user or pretends cloud saves are live without real credentials.
 * - Reads ONLY public browser environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`,
 *   `VITE_AUTH_PROVIDERS`). Never references service-role keys or provider secrets in frontend code.
 * - Paid entitlements are modeled separately from client-writable save state and cannot be
 *   self-granted from local JSON.
 * - Local guest saves (`lahse_run_save_v1`) are preserved untouched unless a user explicitly
 *   chooses a conflict resolution action.
 */

import { sanitizeSave } from './saveSystem';
import { EnvironmentId, PowerUpType, SaveData } from './types';

export type AccountStatus = 'guest' | 'connected' | 'syncing';
export type AuthProviderId = 'guest' | 'google' | 'apple' | 'email' | 'x';

export interface ProviderAvailability {
  id: Exclude<AuthProviderId, 'guest'>;
  label: string;
  configured: boolean;
  reason: string;
}

/**
 * Server-verified paid entitlement record (read-only on the client).
 * Never written back from local save JSON.
 */
export interface VerifiedEntitlement {
  id: string;
  itemType: 'character' | 'hoverboard' | 'world' | 'outfit' | 'cosmetic' | 'bundle';
  itemId: string;
  sourceOrderId: string;
  grantedAt: string;
}

/**
 * Portable save payload synced to `player_saves.save_payload`.
 * Excludes server-authoritative `claimedOrderIds` and paid entitlement grants.
 */
export type CloudSavePayload = Omit<SaveData, 'claimedOrderIds'>;

export interface CloudSaveEnvelope {
  schemaVersion: 1;
  revision: number;
  updatedAt: string;
  deviceId: string;
  data: CloudSavePayload;
  /** Populated exclusively by server responses; ignored when uploaded from client. */
  verifiedEntitlements?: VerifiedEntitlement[];
}

export interface ConflictDecision {
  status: 'in_sync' | 'use_local' | 'use_cloud' | 'conflict';
  cloudNewer: boolean;
  reason: string;
  mergedPreview: SaveData;
}

export interface CloudSyncState {
  status: AccountStatus;
  provider: AuthProviderId;
  userId: string | null;
  email: string | null;
  displayName: string | null;
  backendConfigured: boolean;
  lastSyncedAt: string | null;
  lastError: string | null;
  revision: number;
  pendingConflict: {
    local: CloudSaveEnvelope;
    cloud: CloudSaveEnvelope;
    decision: ConflictDecision;
  } | null;
}

export interface CloudActionResult {
  ok: boolean;
  code:
    | 'ok'
    | 'backend_not_configured'
    | 'provider_not_configured'
    | 'not_authenticated'
    | 'conflict';
  message: string;
}

const VALID_PROVIDER_LIST = new Set<Exclude<AuthProviderId, 'guest'>>([
  'google',
  'apple',
  'email',
  'x',
]);

function readPublicEnv(key: string): string {
  const env = (import.meta as unknown as { env?: Record<string, unknown> }).env;
  const val = env?.[key];
  return typeof val === 'string' ? val.trim() : '';
}

/**
 * Returns true only when public Supabase URL and anon key are configured via env vars.
 * Never checks or accepts service-role keys in browser code.
 */
export function isSupabaseConfigured(): boolean {
  const url = readPublicEnv('VITE_SUPABASE_URL');
  const anonKey = readPublicEnv('VITE_SUPABASE_ANON_KEY');
  if (!url || !anonKey) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.hostname === 'localhost';
  } catch {
    return false;
  }
}

export function getConfiguredAuthProviders(): Set<Exclude<AuthProviderId, 'guest'>> {
  if (!isSupabaseConfigured()) return new Set();
  const raw = readPublicEnv('VITE_AUTH_PROVIDERS');
  if (!raw) return new Set();
  const out = new Set<Exclude<AuthProviderId, 'guest'>>();
  for (const part of raw.split(',')) {
    const normalized = part.trim().toLowerCase() as Exclude<AuthProviderId, 'guest'>;
    if (VALID_PROVIDER_LIST.has(normalized)) {
      out.add(normalized);
    }
  }
  return out;
}

export function getAuthProvidersStatus(): ProviderAvailability[] {
  const backendReady = isSupabaseConfigured();
  const enabled = getConfiguredAuthProviders();
  const defs: { id: Exclude<AuthProviderId, 'guest'>; label: string }[] = [
    { id: 'google', label: 'Google' },
    { id: 'apple', label: 'Apple' },
    { id: 'email', label: 'Email' },
    { id: 'x', label: 'X (Twitter)' },
  ];
  return defs.map((d) => {
    if (!backendReady) {
      return {
        ...d,
        configured: false,
        reason: 'Supabase backend credentials are not configured yet.',
      };
    }
    if (!enabled.has(d.id)) {
      return {
        ...d,
        configured: false,
        reason: `${d.label} OAuth is not enabled in VITE_AUTH_PROVIDERS / Supabase Auth.`,
      };
    }
    return {
      ...d,
      configured: true,
      reason: 'Ready',
    };
  });
}

export function createInitialCloudSyncState(): CloudSyncState {
  return {
    status: 'guest',
    provider: 'guest',
    userId: null,
    email: null,
    displayName: null,
    backendConfigured: isSupabaseConfigured(),
    lastSyncedAt: null,
    lastError: null,
    revision: 0,
    pendingConflict: null,
  };
}

/**
 * Extracts all legitimate player progression fields for cloud upload while
 * stripping server-authoritative purchase claim IDs and paid entitlements.
 */
export function buildCloudSavePayload(save: SaveData): CloudSavePayload {
  const safe = sanitizeSave(save);
  const { claimedOrderIds: _ignoredServerClaims, ...portable } = safe;
  void _ignoredServerClaims;
  return portable;
}

export function createCloudSaveEnvelope(
  save: SaveData,
  deviceId: string,
  revision: number,
  updatedAt: string = new Date().toISOString(),
): CloudSaveEnvelope {
  return {
    schemaVersion: 1,
    revision: Math.max(0, Math.floor(revision)),
    updatedAt,
    deviceId,
    data: buildCloudSavePayload(save),
  };
}

/**
 * Safely merges a guest local save and an account cloud save without losing
 * unlocked items, scores, stats, or completed missions.
 * Paid entitlements are never granted from client save JSON.
 */
export function mergeGuestAndCloudSave(guest: SaveData, cloud: SaveData): SaveData {
  const g = sanitizeSave(guest);
  const c = sanitizeSave(cloud);

  const unionStrings = (a: string[], b: string[]) => Array.from(new Set([...a, ...b]));
  const unionEnvs = (a: EnvironmentId[], b: EnvironmentId[]) =>
    Array.from(new Set([...a, ...b]));

  const bestByTrack: Record<string, number> = { ...c.bestByTrack };
  for (const [trackId, val] of Object.entries(g.bestByTrack)) {
    bestByTrack[trackId] = Math.max(bestByTrack[trackId] ?? 0, val);
  }

  const missionProgress: Record<string, number> = { ...c.missionProgress };
  for (const [id, val] of Object.entries(g.missionProgress)) {
    missionProgress[id] = Math.max(missionProgress[id] ?? 0, val);
  }

  const powerUpLevels = { ...c.powerUpLevels } as Record<PowerUpType, number>;
  for (const key of Object.keys(g.powerUpLevels) as PowerUpType[]) {
    powerUpLevels[key] = Math.max(powerUpLevels[key] ?? 1, g.powerUpLevels[key] ?? 1);
  }

  const merged: SaveData = {
    ...c,
    playerId: c.playerId ?? g.playerId,
    // Keep server-verified claim IDs strictly as-is from the cloud record only
    claimedOrderIds: c.claimedOrderIds ?? [],
    coins: Math.max(g.coins, c.coins),
    rhythmNotes: Math.max(g.rhythmNotes, c.rhythmNotes),
    xp: Math.max(g.xp, c.xp),
    level: Math.max(g.level, c.level),
    bestScore: Math.max(g.bestScore, c.bestScore),
    bestByTrack,
    unlockedCharacters: unionStrings(g.unlockedCharacters, c.unlockedCharacters),
    unlockedHoverboards: unionStrings(g.unlockedHoverboards, c.unlockedHoverboards),
    hoverboardUses: Math.max(g.hoverboardUses, c.hoverboardUses),
    hoverboardDurationLevel: Math.max(g.hoverboardDurationLevel, c.hoverboardDurationLevel),
    unlockedEnvironments: unionEnvs(g.unlockedEnvironments, c.unlockedEnvironments),
    unlockedTracks: unionStrings(g.unlockedTracks, c.unlockedTracks),
    unlockedCosmetics: unionStrings(g.unlockedCosmetics, c.unlockedCosmetics),
    unlockedOutfits: unionStrings(g.unlockedOutfits, c.unlockedOutfits),
    unlockedRelics: unionStrings(g.unlockedRelics, c.unlockedRelics),
    equippedCosmetics: { ...g.equippedCosmetics, ...c.equippedCosmetics },
    equippedOutfits: { ...g.equippedOutfits, ...c.equippedOutfits },
    powerUpLevels,
    headstartCharges: {
      basic: Math.max(g.headstartCharges.basic, c.headstartCharges.basic),
      advanced: Math.max(g.headstartCharges.advanced, c.headstartCharges.advanced),
      ultimate: Math.max(g.headstartCharges.ultimate, c.headstartCharges.ultimate),
    },
    favorites: unionStrings(g.favorites, c.favorites),
    recentlyPlayed: unionStrings(c.recentlyPlayed, g.recentlyPlayed).slice(0, 12),
    mysteryBoxes: Math.max(g.mysteryBoxes, c.mysteryBoxes),
    missionProgress,
    claimedMissions: unionStrings(g.claimedMissions, c.claimedMissions),
    totalRuns: Math.max(g.totalRuns, c.totalRuns),
    totalDistance: Math.max(g.totalDistance, c.totalDistance),
    dailyStreak: Math.max(g.dailyStreak, c.dailyStreak),
    lastDailyClaimDate:
      c.lastDailyClaimDate >= g.lastDailyClaimDate
        ? c.lastDailyClaimDate
        : g.lastDailyClaimDate,
    settings: { ...c.settings },
  };

  return sanitizeSave(merged);
}

function hasConsumableDivergence(a: CloudSavePayload, b: CloudSavePayload): boolean {
  return (
    a.coins !== b.coins ||
    a.rhythmNotes !== b.rhythmNotes ||
    a.hoverboardUses !== b.hoverboardUses ||
    a.mysteryBoxes !== b.mysteryBoxes ||
    a.selectedCharacterId !== b.selectedCharacterId ||
    a.selectedEnvironmentId !== b.selectedEnvironmentId ||
    a.equippedHoverboardId !== b.equippedHoverboardId ||
    a.bestScore !== b.bestScore
  );
}

/**
 * Compares a local save envelope against a cloud envelope.
 * Never silently overwrites newer cloud progress with an older local save;
 * flags a conflict requiring explicit player choice whenever saves diverge.
 */
export function resolveCloudConflict(
  local: CloudSaveEnvelope,
  cloud: CloudSaveEnvelope,
): ConflictDecision {
  const mergedPreview = mergeGuestAndCloudSave(
    sanitizeSave(local.data),
    sanitizeSave(cloud.data),
  );
  const localTime = Date.parse(local.updatedAt) || 0;
  const cloudTime = Date.parse(cloud.updatedAt) || 0;
  const divergent = hasConsumableDivergence(local.data, cloud.data);

  if (local.revision === cloud.revision && !divergent) {
    return {
      status: 'in_sync',
      cloudNewer: false,
      reason: 'Local and cloud saves match.',
      mergedPreview,
    };
  }

  if (cloud.revision > local.revision) {
    if (divergent) {
      return {
        status: 'conflict',
        cloudNewer: true,
        reason: 'A newer cloud save exists with different progress or inventory.',
        mergedPreview,
      };
    }
    return {
      status: 'use_cloud',
      cloudNewer: true,
      reason: 'Cloud save is newer with no local divergence.',
      mergedPreview,
    };
  }

  if (cloud.revision < local.revision && cloudTime > localTime && divergent) {
    return {
      status: 'conflict',
      cloudNewer: true,
      reason: 'Cloud save has a newer timestamp from another device.',
      mergedPreview,
    };
  }

  if (local.revision === cloud.revision && divergent) {
    return {
      status: 'conflict',
      cloudNewer: cloudTime > localTime,
      reason: 'Local and cloud saves diverged on the same revision.',
      mergedPreview,
    };
  }

  return {
    status: 'use_local',
    cloudNewer: false,
    reason: 'Local save is strictly ahead of cloud revision.',
    mergedPreview,
  };
}

/**
 * Sanitizes incoming untrusted save JSON while explicitly blocking any
 * client-supplied entitlement injection (`verifiedEntitlements`, `entitlements`, `paidItems`).
 */
export function applyCloudSaveSafely(
  current: SaveData,
  incoming: unknown,
): SaveData {
  if (!incoming || typeof incoming !== 'object') return sanitizeSave(current);
  const record = { ...(incoming as Record<string, unknown>) };
  delete record.verifiedEntitlements;
  delete record.entitlements;
  delete record.paidItems;
  delete record.claimedOrderIds;

  const mergedIncoming: Partial<SaveData> = {
    ...(record as Partial<SaveData>),
    // Preserve server-owned claim references already attached to current record
    claimedOrderIds: current.claimedOrderIds ?? [],
  };
  return sanitizeSave(mergedIncoming);
}

/**
 * Honest provider sign-in entry point.
 * Returns `backend_not_configured` / `provider_not_configured` instead of faking auth.
 */
export async function requestProviderSignIn(
  provider: Exclude<AuthProviderId, 'guest'>,
): Promise<CloudActionResult> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      code: 'backend_not_configured',
      message:
        'Cloud accounts require VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY. Guest local save remains active and safe.',
    };
  }
  if (!getConfiguredAuthProviders().has(provider)) {
    return {
      ok: false,
      code: 'provider_not_configured',
      message: `${provider} sign-in is not yet enabled in Supabase Auth / VITE_AUTH_PROVIDERS.`,
    };
  }
  return {
    ok: false,
    code: 'provider_not_configured',
    message:
      'Install @supabase/supabase-js and deploy supabase/schema.sql to activate live OAuth sign-in.',
  };
}

export async function requestLinkGuestAccount(
  provider: Exclude<AuthProviderId, 'guest'>,
): Promise<CloudActionResult> {
  return requestProviderSignIn(provider);
}

export async function requestSyncNow(): Promise<CloudActionResult> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      code: 'backend_not_configured',
      message:
        'Cloud sync is not configured yet. Your progress is safely saved locally on this device.',
    };
  }
  return {
    ok: false,
    code: 'not_authenticated',
    message: 'Sign in with a linked account to sync progress to the cloud.',
  };
}

export async function requestSignOutSafely(): Promise<CloudActionResult> {
  return {
    ok: true,
    code: 'ok',
    message: 'Returned to Guest mode. Local progress on this device was preserved.',
  };
}
