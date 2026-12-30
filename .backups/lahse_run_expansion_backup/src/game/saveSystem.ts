import { EnvironmentId, PowerUpType, SaveData } from './types';

const STORAGE_KEY = 'lahse_run_save_v1';

const LEGACY_ENV_MAP: Record<string, EnvironmentId> = {
  neon_city: 'neon_district',
  tropical_paradise: 'celestial_garden',
  desert_highway: 'vintage_europe',
  fantasy_forest: 'forgotten_forest',
  retro_arcade: 'lost_in_space',
  concert_world: 'midnight_carnival',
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
};

export const DEFAULT_SAVE: SaveData = {
  coins: 500,
  xp: 0,
  level: 1,
  bestScore: 0,
  bestByTrack: {},
  unlockedCharacters: ['kael'],
  unlockedEnvironments: ['neon_district'],
  unlockedTracks: ['midnight_velocity', 'cobalt_coast', 'sunset_overdrive'],
  selectedCharacterId: 'kael',
  selectedEnvironmentId: 'neon_district',
  selectedTrackId: 'midnight_velocity',
  powerUpLevels: { ...DEFAULT_POWERUP_LEVELS },
  favorites: ['midnight_velocity'],
  recentlyPlayed: ['midnight_velocity'],
  mysteryBoxes: 1,
  missionProgress: {},
  claimedMissions: [],
  totalRuns: 0,
  totalDistance: 0,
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
  },
};

function migrateEnvId(raw: string | undefined): EnvironmentId {
  if (!raw) return 'neon_district';
  if (raw in LEGACY_ENV_MAP) return LEGACY_ENV_MAP[raw];
  return raw as EnvironmentId;
}

function migrateCharId(raw: string | undefined): string {
  if (!raw) return 'kael';
  if (raw in LEGACY_CHAR_MAP) return LEGACY_CHAR_MAP[raw];
  return raw;
}

export function loadSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SaveData>;

    const migratedChars = Array.isArray(parsed.unlockedCharacters)
      ? Array.from(new Set(['kael', ...parsed.unlockedCharacters.map(migrateCharId)]))
      : [...DEFAULT_SAVE.unlockedCharacters];

    const migratedEnvs = Array.isArray(parsed.unlockedEnvironments)
      ? Array.from(
          new Set([
            'neon_district' as EnvironmentId,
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

    return {
      ...DEFAULT_SAVE,
      ...parsed,
      settings: {
        ...DEFAULT_SAVE.settings,
        ...(parsed.settings ?? {}),
      },
      powerUpLevels,
      missionProgress: parsed.missionProgress ?? {},
      bestByTrack: parsed.bestByTrack ?? {},
      unlockedCharacters: migratedChars,
      unlockedEnvironments: migratedEnvs,
      selectedCharacterId: migrateCharId(parsed.selectedCharacterId),
      selectedEnvironmentId: migrateEnvId(parsed.selectedEnvironmentId),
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
