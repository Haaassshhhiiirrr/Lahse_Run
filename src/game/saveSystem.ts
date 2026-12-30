import { ENVIRONMENT_MAP } from './catalog';
import { CELESTIAL_RELICS, VOID_RELICS } from './collectibles';
import { clampHoverboardDurationLevel } from './hoverboards';
import { OUTFIT_MAP } from './outfits';
import {
  EnvironmentId,
  GraphicsQuality,
  HeadstartCharges,
  PowerUpType,
  PurchaseRecord,
  SaveData,
  StoreRegion,
} from './types';

const VALID_GRAPHICS_QUALITIES: readonly GraphicsQuality[] = [
  'low',
  'medium',
  'high',
  'ultra',
];

export function detectRecommendedGraphicsQuality(): GraphicsQuality {
  if (typeof window === 'undefined') return 'high';
  try {
    const isTouchMobile =
      /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '') ||
      (window.matchMedia?.('(pointer: coarse)').matches ?? false);
    const glMem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    if (typeof glMem === 'number' && glMem <= 2) return 'low';
    if (isTouchMobile) return 'medium';
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
      if (/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu)) {
        return 'low';
      }
    }
    return 'high';
  } catch {
    return 'medium';
  }
}

const STORAGE_KEY = 'lahse_run_save_v1';

const LEGACY_ENV_MAP: Record<string, EnvironmentId> = {
  neon_city: 'neon_metropolis',
  neon_district: 'neon_metropolis',
  tropical_paradise: 'celestial_gardens',
  celestial_garden: 'celestial_gardens',
  desert_highway: 'abandoned_world',
  fantasy_forest: 'enchanted_forest',
  forgotten_forest: 'haunted_district',
  midnight_carnival: 'haunted_district',
  cyberpunk_tokyo: 'neon_metropolis',
  the_abyss: 'ocean_depths',
  vintage_europe: 'royal_nocturne',
  retro_arcade: 'candy_dreamland',
  lost_in_space: 'cosmic_frontier',
  the_dreamscape: 'candy_dreamland',
  concert_world: 'neon_metropolis',
  eternal_night: 'shadow_realm',
};

const LEGACY_CHAR_MAP: Record<string, string> = {
  nova: 'kael',
  solana: 'solene',
  vex: 'nyra',
};

export const DEFAULT_POWERUP_LEVELS: Record<PowerUpType, number> = {
  magnet: 1,
  shield: 1,
  multiplier: 1,
  double_coins: 1,
  speed_boost: 1,
  rhythm_boost: 1,
  slow_motion: 1,
  stardust_trail: 1,
  zipline: 1,
  spring: 1,
  headstart: 1,
};

export const DEFAULT_HEADSTART_CHARGES: HeadstartCharges = {
  basic: 1,
  advanced: 0,
  ultimate: 0,
};

export const DEFAULT_SAVE: SaveData = {
  coins: 500,
  rhythmNotes: 5,
  xp: 0,
  level: 1,
  bestScore: 0,
  bestByTrack: {},
  unlockedCharacters: ['kael'],
  unlockedHoverboards: [], // Strictly obtainable through Mystery Boxes ONLY!
  equippedHoverboardId: null,
  hoverboardUses: 0, // Limited consumable uses earned from Mystery Boxes
  hoverboardDurationLevel: 1, // Shared duration upgrade: Lv 1 (15s) -> Lv 7 (45s)
  unlockedEnvironments: ['neon_metropolis'],
  unlockedTracks: ['midnight_velocity', 'cobalt_coast', 'sunset_overdrive'],
  unlockedCosmetics: [],
  equippedCosmetics: {},
  unlockedOutfits: [],
  equippedOutfits: {},
  unlockedRelics: [],
  mysteryBoxHistory: [],
  purchaseHistory: [],
  preferredRegion: 'USD',
  selectedCharacterId: 'kael',
  selectedEnvironmentId: 'neon_metropolis',
  selectedTrackId: 'midnight_velocity',
  powerUpLevels: { ...DEFAULT_POWERUP_LEVELS },
  headstartCharges: { ...DEFAULT_HEADSTART_CHARGES },
  favorites: ['midnight_velocity'],
  recentlyPlayed: ['midnight_velocity'],
  mysteryBoxes: 1,
  missionProgress: {},
  claimedMissions: [],
  totalRuns: 0,
  totalDistance: 0,
  metersSinceLastNote: 0,
  lastDailyClaimDate: '',
  dailyStreak: 0,
  settings: {
    musicVolume: 0.72,
    sfxVolume: 0.68,
    ambientVolume: 0.45,
    latencyOffsetMs: 0,
    graphicsQuality: 'high',
    cameraShake: 0.7,
    cameraSensitivity: 0.85,
    visualIntensity: 'balanced',
    rhythmIntensity: 'high',
    rhythmSpeedChanges: true,
    reducedFlashing: false,
    reducedMotion: false,
    speedMultiplier: 1.0,
    swipeSensitivity: 1.0,
    hoverboardKey: 'h',
    abilityKey: 'e',
    superpowerKey: 'f',
  },
};

function migrateEnvId(raw: string | undefined): EnvironmentId {
  if (!raw) return 'neon_metropolis';
  if (raw in LEGACY_ENV_MAP) return LEGACY_ENV_MAP[raw];
  return raw as EnvironmentId;
}

function migrateCharId(raw: string | undefined): string {
  if (!raw) return 'kael';
  if (raw in LEGACY_CHAR_MAP) return LEGACY_CHAR_MAP[raw];
  return raw;
}

export function sanitizeSave(parsed: Partial<SaveData>): SaveData {
    const migratedChars = Array.isArray(parsed.unlockedCharacters)
      ? Array.from(new Set(['kael', ...parsed.unlockedCharacters.map(migrateCharId)]))
      : [...DEFAULT_SAVE.unlockedCharacters];

    const migratedEnvs = Array.isArray(parsed.unlockedEnvironments)
      ? Array.from(
          new Set([
            'neon_metropolis' as EnvironmentId,
            ...parsed.unlockedEnvironments.map(migrateEnvId),
          ]),
        )
      : [...DEFAULT_SAVE.unlockedEnvironments];

    const powerUpLevels: Record<PowerUpType, number> = {
      ...DEFAULT_POWERUP_LEVELS,
      ...(parsed.powerUpLevels ?? {}),
    };
    (Object.keys(powerUpLevels) as PowerUpType[]).forEach((k) => {
      powerUpLevels[k] = Math.max(1, Math.min(5, Math.floor(powerUpLevels[k] || 1)));
    });

    const unlockedHoverboards = Array.isArray(parsed.unlockedHoverboards)
      ? Array.from(new Set(parsed.unlockedHoverboards.filter((x) => typeof x === 'string')))
      : [];
    const equippedHoverboardId =
      typeof parsed.equippedHoverboardId === 'string' &&
      unlockedHoverboards.includes(parsed.equippedHoverboardId)
        ? parsed.equippedHoverboardId
        : null;
    // Safe migration from legacy unlimited hoverboard system:
    // - New players (0 boards) start with 0 uses.
    // - Existing players who previously earned boards receive 1 use per unlocked board.
    // - Saved counts are strictly clamped >= 0 to prevent negative inventory.
    const hoverboardUses =
      typeof parsed.hoverboardUses === 'number' && Number.isFinite(parsed.hoverboardUses)
        ? Math.max(0, Math.floor(parsed.hoverboardUses))
        : unlockedHoverboards.length;
    const hoverboardDurationLevel = clampHoverboardDurationLevel(
      typeof parsed.hoverboardDurationLevel === 'number'
        ? parsed.hoverboardDurationLevel
        : 1,
    );

    const headstartCharges: HeadstartCharges = {
      basic: Math.max(0, Math.floor(parsed.headstartCharges?.basic ?? DEFAULT_HEADSTART_CHARGES.basic)),
      advanced: Math.max(0, Math.floor(parsed.headstartCharges?.advanced ?? 0)),
      ultimate: Math.max(0, Math.floor(parsed.headstartCharges?.ultimate ?? 0)),
    };

    const rawGfx = parsed.settings?.graphicsQuality;
    const validGfx: GraphicsQuality = VALID_GRAPHICS_QUALITIES.includes(
      rawGfx as GraphicsQuality,
    )
      ? (rawGfx as GraphicsQuality)
      : detectRecommendedGraphicsQuality();

    const settings = {
      ...DEFAULT_SAVE.settings,
      ...(parsed.settings ?? {}),
      graphicsQuality: validGfx,
      hoverboardKey:
        typeof parsed.settings?.hoverboardKey === 'string' &&
        parsed.settings.hoverboardKey.length > 0
          ? parsed.settings.hoverboardKey.toLowerCase()
          : DEFAULT_SAVE.settings.hoverboardKey,
      abilityKey:
        typeof parsed.settings?.abilityKey === 'string' &&
        parsed.settings.abilityKey.length > 0
          ? parsed.settings.abilityKey.toLowerCase()
          : DEFAULT_SAVE.settings.abilityKey,
      superpowerKey:
        typeof parsed.settings?.superpowerKey === 'string' &&
        parsed.settings.superpowerKey.length > 0
          ? parsed.settings.superpowerKey.toLowerCase()
          : DEFAULT_SAVE.settings.superpowerKey,
    };

    const unlockedRelics = Array.isArray(parsed.unlockedRelics)
      ? Array.from(new Set(parsed.unlockedRelics.filter((x) => typeof x === 'string')))
      : [];

    // Ensure players who already collected all 5 relics have the exclusive worlds unlocked
    const enrichedEnvs = new Set<EnvironmentId>(
      migratedEnvs.filter((id) => id in ENVIRONMENT_MAP),
    );
    enrichedEnvs.add('neon_metropolis');
    if (CELESTIAL_RELICS.every((r) => unlockedRelics.includes(r.id))) {
      enrichedEnvs.add('stardust_eternity');
    }
    if (VOID_RELICS.every((r) => unlockedRelics.includes(r.id))) {
      enrichedEnvs.add('shadows_realm');
    }
    const finalUnlockedEnvs = Array.from(enrichedEnvs);

    const rawSelectedEnv = migrateEnvId(parsed.selectedEnvironmentId);
    const validSelectedEnv: EnvironmentId = finalUnlockedEnvs.includes(rawSelectedEnv)
      ? rawSelectedEnv
      : 'neon_metropolis';

    const clampNonNegInt = (val: unknown, fallback: number): number =>
      typeof val === 'number' && Number.isFinite(val)
        ? Math.max(0, Math.floor(val))
        : fallback;

    const cleanMissionProgress: Record<string, number> = {};
    if (parsed.missionProgress && typeof parsed.missionProgress === 'object') {
      for (const [k, v] of Object.entries(parsed.missionProgress)) {
        if (typeof v === 'number' && Number.isFinite(v)) {
          cleanMissionProgress[k] = Math.max(0, v);
        }
      }
    }

    const cleanBestByTrack: Record<string, number> = {};
    if (parsed.bestByTrack && typeof parsed.bestByTrack === 'object') {
      for (const [k, v] of Object.entries(parsed.bestByTrack)) {
        if (typeof v === 'number' && Number.isFinite(v)) {
          cleanBestByTrack[k] = Math.max(0, Math.floor(v));
        }
      }
    }

    const rawSelectedChar = migrateCharId(parsed.selectedCharacterId);
    const validSelectedChar = migratedChars.includes(rawSelectedChar)
      ? rawSelectedChar
      : 'kael';

    return {
      ...DEFAULT_SAVE,
      ...parsed,
      coins: clampNonNegInt(parsed.coins, DEFAULT_SAVE.coins),
      rhythmNotes: clampNonNegInt(parsed.rhythmNotes, DEFAULT_SAVE.rhythmNotes),
      xp: clampNonNegInt(parsed.xp, DEFAULT_SAVE.xp),
      level: Math.max(1, clampNonNegInt(parsed.level, DEFAULT_SAVE.level)),
      bestScore: clampNonNegInt(parsed.bestScore, DEFAULT_SAVE.bestScore),
      mysteryBoxes: clampNonNegInt(parsed.mysteryBoxes, DEFAULT_SAVE.mysteryBoxes),
      totalRuns: clampNonNegInt(parsed.totalRuns, DEFAULT_SAVE.totalRuns),
      totalDistance: clampNonNegInt(parsed.totalDistance, DEFAULT_SAVE.totalDistance),
      metersSinceLastNote: clampNonNegInt(parsed.metersSinceLastNote, 0),
      dailyStreak: clampNonNegInt(parsed.dailyStreak, DEFAULT_SAVE.dailyStreak),
      settings,
      powerUpLevels,
      headstartCharges,
      unlockedHoverboards,
      equippedHoverboardId,
      hoverboardUses,
      hoverboardDurationLevel,
      unlockedCosmetics: Array.isArray(parsed.unlockedCosmetics)
        ? Array.from(new Set(parsed.unlockedCosmetics.filter((x) => typeof x === 'string')))
        : [],
      equippedCosmetics:
        parsed.equippedCosmetics && typeof parsed.equippedCosmetics === 'object'
          ? { ...parsed.equippedCosmetics }
          : {},
      unlockedOutfits: Array.isArray(parsed.unlockedOutfits)
        ? Array.from(
            new Set(
              parsed.unlockedOutfits.filter(
                (x): x is string => typeof x === 'string' && x in OUTFIT_MAP,
              ),
            ),
          )
        : [],
      equippedOutfits: (() => {
        const owned = new Set(
          Array.isArray(parsed.unlockedOutfits)
            ? parsed.unlockedOutfits.filter(
                (x): x is string => typeof x === 'string' && x in OUTFIT_MAP,
              )
            : [],
        );
        const clean: Record<string, string> = {};
        if (parsed.equippedOutfits && typeof parsed.equippedOutfits === 'object') {
          for (const [rawCharId, outfitId] of Object.entries(parsed.equippedOutfits)) {
            if (typeof outfitId !== 'string') continue;
            const charId = migrateCharId(rawCharId);
            const outfit = OUTFIT_MAP[outfitId];
            if (!outfit) continue;
            // Strict cross-character & ownership guard
            if (outfit.characterId !== charId) continue;
            if (!owned.has(outfitId)) continue;
            clean[charId] = outfitId;
          }
        }
        return clean;
      })(),
      unlockedRelics,
      mysteryBoxHistory: Array.isArray(parsed.mysteryBoxHistory)
        ? parsed.mysteryBoxHistory.slice(0, 25)
        : [],
      purchaseHistory: Array.isArray(parsed.purchaseHistory)
        ? parsed.purchaseHistory
            .filter(
              (r): r is PurchaseRecord =>
                Boolean(r) &&
                typeof r === 'object' &&
                typeof r.id === 'string' &&
                typeof r.productId === 'string' &&
                typeof r.productName === 'string' &&
                typeof r.status === 'string',
            )
            .slice(0, 40)
        : [],
      preferredRegion: ((): StoreRegion => {
        const valid: StoreRegion[] = ['USD', 'INR', 'EUR', 'GBP'];
        return valid.includes(parsed.preferredRegion as StoreRegion)
          ? (parsed.preferredRegion as StoreRegion)
          : 'USD';
      })(),
      missionProgress: cleanMissionProgress,
      bestByTrack: cleanBestByTrack,
      unlockedCharacters: migratedChars,
      unlockedEnvironments: finalUnlockedEnvs,
      selectedCharacterId: validSelectedChar,
      selectedEnvironmentId: validSelectedEnv,
      unlockedTracks: Array.isArray(parsed.unlockedTracks)
        ? parsed.unlockedTracks
        : [...DEFAULT_SAVE.unlockedTracks],
      favorites: Array.isArray(parsed.favorites)
        ? parsed.favorites
        : [...DEFAULT_SAVE.favorites],
      recentlyPlayed: Array.isArray(parsed.recentlyPlayed)
        ? parsed.recentlyPlayed
        : [...DEFAULT_SAVE.recentlyPlayed],
      claimedMissions: Array.isArray(parsed.claimedMissions)
        ? parsed.claimedMissions
        : [],
    };
}

export function loadSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = structuredClone(DEFAULT_SAVE);
      fresh.settings.graphicsQuality = detectRecommendedGraphicsQuality();
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return sanitizeSave(parsed);
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function persistSave(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function xpForNextLevel(level: number): number {
  return 250 + (level - 1) * 160;
}

export function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
