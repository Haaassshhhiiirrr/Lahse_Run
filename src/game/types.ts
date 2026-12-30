export type EnvironmentId =
  | 'neon_metropolis'
  | 'celestial_gardens'
  | 'shadow_realm'
  | 'haunted_district'
  | 'enchanted_forest'
  | 'abandoned_world'
  | 'candy_dreamland'
  | 'ocean_depths'
  | 'royal_nocturne'
  | 'cosmic_frontier'
  | 'stardust_eternity'
  | 'shadows_realm';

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
  | 'stardust_trail'
  | 'zipline'
  | 'spring'
  | 'headstart';

export type MusicMood = 'edm' | 'phonk' | 'pop' | 'classical' | 'lofi' | 'horror';

export type Rarity =
  | 'Common'
  | 'Rare'
  | 'Epic'
  | 'Legendary'
  | 'Mythic'
  | 'Super Legendary';

export type HoverboardRarity = 'Common' | 'Rare' | 'Epic' | 'Legendary' | 'Mythic';

export type HoverboardAbilityId =
  | 'speed_up'
  | 'coin_magnet'
  | 'extended_protect'
  | 'explosive_break'
  | 'frost_freeze'
  | 'electric_burst'
  | 'ghost_phase'
  | 'galaxy_attract'
  | 'score_mult'
  | 'aqua_control'
  | 'golden_coins'
  | 'toxic_clear'
  | 'lunar_slow'
  | 'inferno_trail'
  | 'cyber_dodge'
  | 'aurora_duration'
  | 'void_invuln'
  | 'prism_mult'
  | 'sonic_rhythm'
  | 'celestial_combo';

export type HoverboardSuperpowerId =
  | 'gravity_well'
  | 'inferno_wave'
  | 'phase_shift'
  | 'aurora_flight'
  | 'rhythm_surge'
  | 'celestial_magnet'
  | 'shadow_eclipse'
  | 'prism_overdrive';

export interface HoverboardSuperpowerConfig {
  id: HoverboardSuperpowerId;
  name: string;
  description: string;
  durationSec: number;
  cooldownSec: number;
  color: string;
}

export interface HoverboardConfig {
  id: string;
  name: string;
  theme: string;
  rarity: HoverboardRarity;
  baseDuration: number;
  abilityId: HoverboardAbilityId;
  abilityName: string;
  abilityDescription: string;
  superpower?: HoverboardSuperpowerConfig;
  description: string;
  deckShape: 'sleek' | 'twin_wing' | 'prism' | 'blade' | 'crescent' | 'imperial';
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  trailColor: string;
}

export type CharacterAbilityId = 'none' | 'time_freeze' | 'void_phase';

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

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type SongSection = 'intro' | 'verse' | 'buildup' | 'drop' | 'breakdown';

export type RhythmJudgment = 'PERFECT' | 'GREAT' | 'GOOD' | 'MISS' | 'NEAR MISS' | 'DROP!';

export type MenuDrawer =
  | null
  | 'music'
  | 'characters'
  | 'hoverboards'
  | 'worlds'
  | 'powerups'
  | 'rewards'
  | 'collection'
  | 'store'
  | 'settings';

export type AmbientWorldType = EnvironmentId;

export interface EnvironmentConfig {
  id: EnvironmentId;
  name: string;
  tagline: string;
  atmosphere: string;
  genreMatch: string;
  reactionSummary: string;
  unlockCost: number;
  unlockType?: 'coins' | 'relics';
  relicSetId?: RelicSetId;
  isStarter?: boolean;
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
  beatOffsetSec?: number;
  mood?: MusicMood;
  hasReliableBeat?: boolean;
  beatConfidence?: number;
  dropTimestamps?: number[];
}

export interface CharacterConfig {
  id: string;
  name: string;
  title: string;
  gender: CharacterGender;
  rarity: Rarity;
  unlockCost: number;
  rhythmNotesCost?: number;
  isStarter?: boolean;
  isSuperLegendary?: boolean;
  personality: string;
  description: string;
  perkLabel: string;
  abilityId: CharacterAbilityId;
  abilityName?: string;
  abilityDescription?: string;
  abilityDurationSec?: number;
  abilityCooldownSec?: number;
  outfitStyle: OutfitStyle;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  skinColor: string;
  hairColor: string;
  eyeColor: string;
  lipColor: string;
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
  upgradeCosts: [number, number, number, number];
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
  rewardHoverboardUses?: number;
}

export type HeadstartTier = 0 | 1 | 2 | 3;

export interface HeadstartCharges {
  basic: number;
  advanced: number;
  ultimate: number;
}

export type CosmeticCategory =
  | 'outfit'
  | 'hair'
  | 'head'
  | 'footwear'
  | 'accessory'
  | 'aura'
  | 'trail';

export interface CosmeticItem {
  id: string;
  name: string;
  category: CosmeticCategory;
  rarity: Rarity;
  description: string;
  primaryColor: string;
  accentColor: string;
  /** 'all' for universal items or list of compatible character ids */
  compatibleCharacterIds: 'all' | string[];
}

export type OutfitTier = 'basic' | 'premium' | 'rare' | 'special' | 'exclusive';

export type OutfitSilhouette =
  | 'streetwear'
  | 'trench'
  | 'armor'
  | 'royal_gown'
  | 'floral_dress'
  | 'ceremonial_robe'
  | 'tactical'
  | 'cyber_jacket'
  | 'stage_coat'
  | 'imperial_cloak';

export type OutfitMaterialStyle =
  | 'matte'
  | 'silk'
  | 'metallic'
  | 'obsidian'
  | 'pearlescent'
  | 'velvet';

export interface CharacterOutfit {
  id: string;
  characterId: string;
  name: string;
  tier: OutfitTier;
  rarity: Rarity;
  isExclusive: boolean;
  coinPrice?: number;
  notePrice?: number;
  silhouette: OutfitSilhouette;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  shoeColor: string;
  trailColor: string;
  hairColorOverride?: string;
  headwearOverride?: CharacterConfig['headwear'];
  specialVfx:
    | 'none'
    | 'stardust'
    | 'shadow'
    | 'floral'
    | 'royal'
    | 'eclipse'
    | 'void_smoke'
    | 'spark';
  materialStyle: OutfitMaterialStyle;
  lightingTint: string;
  hasWingsOrCape?: boolean;
  hasFloatingHalo?: boolean;
  hasShoulderArmor?: boolean;
  hasSkirtFlare?: boolean;
  hasFloralAccents?: boolean;
  hasGlowingTrim?: boolean;
  hasMaskOrVisor?: boolean;
}

export type RelicSetId = 'celestial' | 'void';

export type RelicModelKind =
  | 'pendant'
  | 'lunar_crown'
  | 'crystal'
  | 'feather'
  | 'starlight'
  | 'void_shard'
  | 'shadow_crown'
  | 'eclipse_heart'
  | 'phantom_sigil'
  | 'eternal_darkness';

export interface RelicItem {
  id: string;
  setId: RelicSetId;
  name: string;
  rarity: Rarity;
  description: string;
  modelKind: RelicModelKind;
  primaryColor: string;
  accentColor: string;
  unlocksWorldId: EnvironmentId;
}

export type MysteryRewardCategory =
  | 'coins'
  | 'cosmetic'
  | 'hoverboard'
  | 'character'
  | 'relic';

export interface MysteryReward {
  id: string;
  rarity: Rarity;
  label: string;
  category?: MysteryRewardCategory;
  kind:
    | 'coins'
    | 'rhythm_notes'
    | 'hoverboard'
    | 'powerup'
    | 'cosmetic'
    | 'outfit'
    | 'character'
    | 'relic'
    | 'environment'
    | 'track'
    | 'box_token';
  amount?: number;
  targetId?: string;
  isDuplicate?: boolean;
  compensationCoins?: number;
  relicSetId?: RelicSetId;
  worldUnlockedName?: string;
  description?: string;
  timestamp?: number;
  subLabel?: string;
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
  hoverboardKey: string;
  abilityKey: string;
  superpowerKey: string;
}

export type StoreRegion = 'USD' | 'INR' | 'EUR' | 'GBP';

export type PaymentStatus =
  | 'pending'
  | 'verified'
  | 'failed'
  | 'cancelled'
  | 'refunded'
  | 'not_configured';

export type DistributionPlatform = 'web' | 'android_app' | 'ios_app';

export type PaymentProviderId =
  | 'razorpay'
  | 'stripe'
  | 'google_play'
  | 'apple_storekit'
  | 'unconfigured';

export interface PurchaseRecord {
  id: string;
  orderId?: string;
  providerOrderId?: string;
  providerPaymentId?: string;
  productId: string;
  productName: string;
  category:
    | 'coins'
    | 'notes'
    | 'bundle'
    | 'collectibles'
    | 'worlds'
    | 'hoverboards'
    | 'outfit';
  amountDisplay: string;
  currencyCode: StoreRegion | 'COINS' | 'NOTES';
  status: PaymentStatus;
  provider: string;
  createdAt: number;
  summary: string;
}

export interface SaveData {
  playerId?: string;
  claimedOrderIds?: string[];
  coins: number;
  rhythmNotes: number;
  xp: number;
  level: number;
  bestScore: number;
  bestByTrack: Record<string, number>;
  unlockedCharacters: string[];
  unlockedHoverboards: string[];
  equippedHoverboardId: string | null;
  hoverboardUses: number;
  hoverboardDurationLevel: number;
  unlockedEnvironments: EnvironmentId[];
  unlockedTracks: string[];
  unlockedCosmetics: string[];
  equippedCosmetics: Partial<Record<CosmeticCategory, string | null>>;
  unlockedOutfits: string[];
  equippedOutfits: Record<string, string>;
  unlockedRelics: string[];
  mysteryBoxHistory: MysteryReward[];
  purchaseHistory: PurchaseRecord[];
  preferredRegion: StoreRegion;
  selectedCharacterId: string;
  selectedEnvironmentId: EnvironmentId;
  selectedTrackId: string;
  powerUpLevels: Record<PowerUpType, number>;
  headstartCharges: HeadstartCharges;
  favorites: string[];
  recentlyPlayed: string[];
  mysteryBoxes: number;
  missionProgress: Record<string, number>;
  claimedMissions: string[];
  totalRuns: number;
  totalDistance: number;
  metersSinceLastNote: number;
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
  mood: MusicMood;
  beatStrength: number;
  isDropMoment: boolean;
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
  isZiplining?: boolean;
  isSpringing?: boolean;
  speedLineIntensity?: number;
  audioReady?: boolean;
  hoverboardActive?: boolean;
  hoverboardName?: string | null;
  hoverboardRarity?: HoverboardRarity | null;
  hoverboardAccent?: string | null;
  hoverboardAbilityLabel?: string | null;
  hoverboardRemaining?: number;
  hoverboardDuration?: number;
  hoverboardEquipped?: boolean;
  hoverboardUses?: number;
  hoverboardEmptyNoticeId?: number;
  hoverboardCooldown?: number;
  boardSuperpowerId?: HoverboardSuperpowerId | null;
  boardSuperpowerName?: string | null;
  boardSuperpowerColor?: string | null;
  boardSuperpowerActive?: boolean;
  boardSuperpowerRemaining?: number;
  boardSuperpowerDuration?: number;
  boardSuperpowerCooldown?: number;
  boardSuperpowerCooldownMax?: number;
  slotsFullNoticeId?: number;
  abilityId?: CharacterAbilityId;
  abilityName?: string | null;
  abilityActive?: boolean;
  abilityRemaining?: number;
  abilityDuration?: number;
  abilityCooldown?: number;
  abilityCooldownMax?: number;
  timeFreezeActive?: boolean;
  voidPhaseActive?: boolean;
  headstartActive?: boolean;
  headstartTier?: HeadstartTier;
  headstartRemaining?: number;
  headstartDuration?: number;
}
