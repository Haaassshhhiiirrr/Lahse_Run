export type EnvironmentId =
  | 'neon_district'
  | 'forgotten_forest'
  | 'midnight_carnival'
  | 'celestial_garden'
  | 'cyberpunk_tokyo'
  | 'the_abyss'
  | 'vintage_europe'
  | 'lost_in_space'
  | 'the_dreamscape'
  | 'eternal_night';

export type TrackCategory = 'official' | 'original' | 'imported';

export type TrackDifficulty = 'Chill' | 'Balanced' | 'Intense' | 'Extreme';

export type GameMode = 'endless' | 'rhythm' | 'song' | 'practice';

export type GamePhase = 'menu' | 'playing' | 'paused' | 'gameover';

export type PowerUpType =
  | 'magnet'
  | 'shield'
  | 'multiplier'
  | 'double_coins'
  | 'speed_boost'
  | 'rhythm_boost'
  | 'slow_motion'
  | 'stardust_trail';

export type Rarity =
  | 'Common'
  | 'Rare'
  | 'Epic'
  | 'Legendary'
  | 'Mythic'
  | 'Super Legendary';

export type CharacterGender = 'female' | 'male';

export type OutfitStyle =
  | 'celestial_gown'
  | 'shadow_cloak'
  | 'long_coat'
  | 'cyber_suit'
  | 'moon_cape'
  | 'street_jacket'
  | 'stage_rig'
  | 'art_wrap'
  | 'star_armor'
  | 'vintage_trench'
  | 'gothic_mantle'
  | 'explorer_pack';

export type VisualIntensity = 'calm' | 'balanced' | 'energetic' | 'extreme';

export type RhythmIntensity = 'low' | 'medium' | 'high' | 'extreme';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type SongSection = 'intro' | 'verse' | 'buildup' | 'drop' | 'breakdown';

export type RhythmJudgment = 'PERFECT' | 'GREAT' | 'GOOD' | 'MISS' | 'NEAR MISS' | 'DROP!';

export type MenuDrawer =
  | null
  | 'music'
  | 'characters'
  | 'worlds'
  | 'powerups'
  | 'rewards'
  | 'settings';

export type AmbientWorldType =
  | 'neon_district'
  | 'forgotten_forest'
  | 'midnight_carnival'
  | 'celestial_garden'
  | 'cyberpunk_tokyo'
  | 'the_abyss'
  | 'vintage_europe'
  | 'lost_in_space'
  | 'the_dreamscape'
  | 'eternal_night';

export interface EnvironmentConfig {
  id: EnvironmentId;
  name: string;
  tagline: string;
  atmosphere: string;
  genreMatch: string;
  reactionSummary: string;
  unlockCost: number;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  fogDensity: number;
  groundColor: string;
  roadBase: string;
  roadStripe: string;
  roadEdge: string;
  accentPrimary: string;
  accentSecondary: string;
  keyLightColor: string;
  keyLightIntensity: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  rimLightColor: string;
  rimLightIntensity: number;
  obstacleTint: string;
  propPalette: string[];
  ambientType: AmbientWorldType;
}

export interface SynthRecipe {
  rootMidi: number;
  scale: number[];
  kickPattern: number[];
  snarePattern: number[];
  hatPattern: number[];
  bassPattern: number[];
  arpPattern: number[];
  chordIntervals: number[][];
  waveformBass: OscillatorType;
  waveformLead: OscillatorType;
  dropMeasureStart: number;
  buildupLength: number;
  dropLength: number;
}

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  genre: string;
  category: TrackCategory;
  bpm: number;
  durationSec: number;
  difficulty: TrackDifficulty;
  environmentId: EnvironmentId;
  accentFrom: string;
  accentTo: string;
  unlockCost: number;
  description: string;
  synth?: SynthRecipe;
  isImported?: boolean;
  fileName?: string;
}

export interface CharacterConfig {
  id: string;
  name: string;
  title: string;
  gender: CharacterGender;
  rarity: Rarity;
  unlockCost: number;
  isStarter?: boolean;
  isSuperLegendary?: boolean;
  personality: string;
  description: string;
  perkLabel: string;
  outfitStyle: OutfitStyle;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  skinColor: string;
  hairColor: string;
  shoeColor: string;
  trailColor: string;
  specialVfx: 'none' | 'stardust' | 'shadow' | 'spark' | 'lunar' | 'ember';
  headwear:
    | 'visor'
    | 'headset'
    | 'shades'
    | 'halo'
    | 'hood'
    | 'star_crown'
    | 'beret'
    | 'horns'
    | 'crescent'
    | 'none';
  scoreBonus: number;
  coinBonus: number;
  magnetBonusSec: number;
  rhythmStreakBonus: number;
}

export interface PowerUpConfig {
  type: PowerUpType;
  name: string;
  short: string;
  color: string;
  description: string;
  baseDuration: number;
  upgradeCosts: [number, number, number, number]; // L1->2, L2->3, L3->4, L4->5
  levelBenefitLabel: (level: number) => string;
}

export interface MissionDef {
  id: string;
  title: string;
  target: number;
  unit: string;
  metric: 'distance' | 'coins' | 'notes' | 'dodges' | 'perfects' | 'score';
  rewardCoins: number;
  rewardXp: number;
}

export interface MysteryReward {
  id: string;
  rarity: Rarity;
  label: string;
  kind: 'coins' | 'character' | 'environment' | 'track' | 'box_token';
  amount?: number;
  targetId?: string;
}

export interface GameSettings {
  musicVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  latencyOffsetMs: number;
  graphicsQuality: GraphicsQuality;
  cameraShake: number;
  cameraSensitivity: number;
  visualIntensity: VisualIntensity;
  rhythmIntensity: RhythmIntensity;
  rhythmSpeedChanges: boolean;
  reducedFlashing: boolean;
  reducedMotion: boolean;
  speedMultiplier: number;
  swipeSensitivity: number;
}

export interface SaveData {
  coins: number;
  xp: number;
  level: number;
  bestScore: number;
  bestByTrack: Record<string, number>;
  unlockedCharacters: string[];
  unlockedEnvironments: EnvironmentId[];
  unlockedTracks: string[];
  selectedCharacterId: string;
  selectedEnvironmentId: EnvironmentId;
  selectedTrackId: string;
  powerUpLevels: Record<PowerUpType, number>;
  favorites: string[];
  recentlyPlayed: string[];
  mysteryBoxes: number;
  missionProgress: Record<string, number>;
  claimedMissions: string[];
  totalRuns: number;
  totalDistance: number;
  lastDailyClaimDate: string;
  dailyStreak: number;
  settings: GameSettings;
}

export interface AudioFrame {
  bass: number;
  mid: number;
  high: number;
  energy: number;
  beatPulse: number;
  beatPhase: number;
  currentBeat: number;
  isNewBeat: boolean;
  section: SongSection;
  songTime: number;
  songDuration: number;
  songProgress: number;
  bpm: number;
  isPlaying: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  score: number;
  bestScore: number;
  distance: number;
  coins: number;
  notesCollected: number;
  speedKmh: number;
  multiplier: number;
  streak: number;
  maxStreak: number;
  obstaclesDodged: number;
  perfectCount: number;
  greatCount: number;
  goodCount: number;
  missCount: number;
  rhythmAccuracy: number;
  beatPhase: number;
  beatPulse: number;
  section: SongSection;
  songProgress: number;
  songTime: number;
  songDuration: number;
  bpm: number;
  activePowerUps: { type: PowerUpType; remaining: number; duration: number; level: number }[];
  hasShield: boolean;
  reviveUsed: boolean;
  boxesEarned: number;
  mysteryBoxFoundThisRun: boolean;
  judgmentText: RhythmJudgment | null;
  judgmentId: number;
  xpEarned: number;
  newBest: boolean;
}
