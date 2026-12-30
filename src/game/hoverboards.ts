import * as THREE from 'three';
import { HoverboardConfig, HoverboardRarity } from './types';
import { applyFresnelRim } from './materialShaders';
import { PbrMapSet } from './pbrTextures';

/**
 * Configurable baseline durations by hoverboard rarity (easy to tune later).
 */
export const HOVERBOARD_DURATION_BY_RARITY: Record<HoverboardRarity, number> = {
  Common: 15,
  Rare: 18,
  Epic: 22,
  Legendary: 25,
  Mythic: 30,
};

/**
 * Duplicate reward coins granted when rolling an already-owned hoverboard
 * inside a Mystery Box (protects player value while keeping economy balanced).
 */
export const HOVERBOARD_DUPLICATE_COINS: Record<HoverboardRarity, number> = {
  Common: 110,
  Rare: 220,
  Epic: 450,
  Legendary: 950,
  Mythic: 2200,
};

/**
 * Configurable starting cooldown targets for active hoverboard superpowers.
 * Common & Rare boards have no active superpower (standard 1-hit protection).
 */
export const HOVERBOARD_SUPERPOWER_COOLDOWNS = {
  Epic: 30,
  Legendary: 40,
} as const;

export interface HoverboardDurationTier {
  level: number;
  durationSec: number;
  coinCost: number;
}

/**
 * Shared hoverboard duration upgrade table (applies to all owned hoverboards).
 * Duration upgrades are strictly separate from consumable hoverboard uses.
 */
export const HOVERBOARD_DURATION_UPGRADES: readonly HoverboardDurationTier[] = [
  { level: 1, durationSec: 15, coinCost: 0 },
  { level: 2, durationSec: 20, coinCost: 1000 },
  { level: 3, durationSec: 25, coinCost: 2000 },
  { level: 4, durationSec: 30, coinCost: 3500 },
  { level: 5, durationSec: 35, coinCost: 5000 },
  { level: 6, durationSec: 40, coinCost: 7000 },
  { level: 7, durationSec: 45, coinCost: 10000 },
] as const;

export const HOVERBOARD_MIN_DURATION_LEVEL = 1;
export const HOVERBOARD_MAX_DURATION_LEVEL = HOVERBOARD_DURATION_UPGRADES.length;

export function clampHoverboardDurationLevel(level: number): number {
  if (!Number.isFinite(level)) return HOVERBOARD_MIN_DURATION_LEVEL;
  return Math.max(
    HOVERBOARD_MIN_DURATION_LEVEL,
    Math.min(HOVERBOARD_MAX_DURATION_LEVEL, Math.floor(level)),
  );
}

export function getHoverboardDurationForLevel(level: number): number {
  const safeLevel = clampHoverboardDurationLevel(level);
  const tier =
    HOVERBOARD_DURATION_UPGRADES[safeLevel - 1] ?? HOVERBOARD_DURATION_UPGRADES[0];
  return tier.durationSec;
}

export function getNextHoverboardUpgrade(level: number): HoverboardDurationTier | null {
  const safeLevel = clampHoverboardDurationLevel(level);
  if (safeLevel >= HOVERBOARD_MAX_DURATION_LEVEL) return null;
  return HOVERBOARD_DURATION_UPGRADES[safeLevel] ?? null;
}

/**
 * 20 UNIQUE HOVERBOARDS — STRICTLY OBTAINABLE FROM MYSTERY BOXES ONLY.
 */
export const HOVERBOARDS: HoverboardConfig[] = [
  // --- COMMON (5) — 15s (Standard 1-hit collision protection, clean style) ---
  {
    id: 'neon_drift',
    name: 'Neon Drift',
    theme: 'Cyberpunk',
    rarity: 'Common',
    baseDuration: HOVERBOARD_DURATION_BY_RARITY.Common,
    abilityId: 'speed_up',
    abilityName: 'Standard Protection',
    abilityDescription: 'Standard 1-hit collision protection with crisp cyberpunk plasma rails.',
    description: 'Carbon-matte cyberpunk deck framed by twin electric cyan plasma rails.',
    deckShape: 'sleek',
    primaryColor: '#0f172a',
    secondaryColor: '#1e293b',
    accentColor: '#22d3ee',
    trailColor: '#06b6d4',
  },
  {
    id: 'aqua_pulse',
    name: 'Aqua Pulse',
    theme: 'Ocean',
    rarity: 'Common',
    baseDuration: HOVERBOARD_DURATION_BY_RARITY.Common,
    abilityId: 'aqua_control',
    abilityName: 'Standard Protection',
    abilityDescription: 'Standard 1-hit collision protection with turquoise wave-carved hull styling.',
    description: 'Hydrodynamic wave-carved hull humming with abyssal turquoise thrust.',
    deckShape: 'crescent',
    primaryColor: '#0e7490',
    secondaryColor: '#083344',
    accentColor: '#5eead4',
    trailColor: '#2dd4bf',
  },
  {
    id: 'thunderline',
    name: 'Thunderline',
    theme: 'Electricity',
    rarity: 'Common',
    baseDuration: HOVERBOARD_DURATION_BY_RARITY.Common,
    abilityId: 'electric_burst',
    abilityName: 'Standard Protection',
    abilityDescription: 'Standard 1-hit collision protection with crackling storm-yellow edge lighting.',
    description: 'Storm-forged rails crackling with bright yellow arc conduits.',
    deckShape: 'blade',
    primaryColor: '#1e293b',
    secondaryColor: '#0f172a',
    accentColor: '#facc15',
    trailColor: '#fde047',
  },
  {
    id: 'golden_mirage',
    name: 'Golden Mirage',
    theme: 'Luxury Gold',
    rarity: 'Common',
    baseDuration: HOVERBOARD_DURATION_BY_RARITY.Common,
    abilityId: 'golden_coins',
    abilityName: 'Standard Protection',
    abilityDescription: 'Standard 1-hit collision protection with brushed obsidian and gold finish.',
    description: 'Brushed obsidian chassis inlaid with shimmering champagne gold trim.',
    deckShape: 'imperial',
    primaryColor: '#292524',
    secondaryColor: '#451a03',
    accentColor: '#fbbf24',
    trailColor: '#fcd34d',
  },
  {
    id: 'toxic_bloom',
    name: 'Toxic Bloom',
    theme: 'Poison',
    rarity: 'Common',
    baseDuration: HOVERBOARD_DURATION_BY_RARITY.Common,
    abilityId: 'toxic_clear',
    abilityName: 'Standard Protection',
    abilityDescription: 'Standard 1-hit collision protection with bio-reactive emerald vapor vents.',
    description: 'Bio-reactive neon spore deck emitting emerald vapor vents.',
    deckShape: 'twin_wing',
    primaryColor: '#14532d',
    secondaryColor: '#052e16',
    accentColor: '#a3e635',
    trailColor: '#84cc16',
  },

  // --- RARE (5) — 18s (Standard 1-hit protection + enhanced glow & visual trails) ---
  {
    id: 'solar_flare',
    name: 'Solar Flare',
    theme: 'Fire',
    rarity: 'Rare',
    baseDuration: HOVERBOARD_DURATION_BY_RARITY.Rare,
    abilityId: 'explosive_break',
    abilityName: 'Enhanced Visuals & Guard',
    abilityDescription: 'Standard 1-hit collision protection with twin radiant solar afterburner trails.',
    description: 'Heat-shielded alloy deck with roaring twin solar afterburners.',
    deckShape: 'blade',
    primaryColor: '#7c2d12',
    secondaryColor: '#450a0a',
    accentColor: '#fb923c',
    trailColor: '#f97316',
  },
  {
    id: 'frostbite',
    name: 'Frostbite',
    theme: 'Ice',
    rarity: 'Rare',
    baseDuration: HOVERBOARD_DURATION_BY_RARITY.Rare,
    abilityId: 'frost_freeze',
    abilityName: 'Enhanced Visuals & Guard',
    abilityDescription: 'Standard 1-hit collision protection with crystalline glacier sheen and frost trail.',
    description: 'Crystalline glacier glass carved into razor-sharp aero wings.',
    deckShape: 'prism',
    primaryColor: '#1d4ed8',
    secondaryColor: '#0c4a6e',
    accentColor: '#bae6fd',
    trailColor: '#7dd3fc',
  },
  {
    id: 'phantom_ride',
    name: 'Phantom Ride',
    theme: 'Ghost',
    rarity: 'Rare',
    baseDuration: HOVERBOARD_DURATION_BY_RARITY.Rare,
    abilityId: 'ghost_phase',
    abilityName: 'Enhanced Visuals & Guard',
    abilityDescription: 'Standard 1-hit collision protection with spectral mist trim and luminous indigo wake.',
    description: 'Translucent mist-framed board drifting silently above the lane.',
    deckShape: 'crescent',
    primaryColor: '#334155',
    secondaryColor: '#1e1b4b',
    accentColor: '#c7d2fe',
    trailColor: '#a5b4fc',
  },
  {
    id: 'crimson_vortex',
    name: 'Crimson Vortex',
    theme: 'Dark Red Energy',
    rarity: 'Rare',
    baseDuration: HOVERBOARD_DURATION_BY_RARITY.Rare,
    abilityId: 'score_mult',
    abilityName: 'Enhanced Visuals & Guard',
    abilityDescription: 'Standard 1-hit collision protection with swirling scarlet turbine exhaust.',
    description: 'Obsidian turbine deck feeding a swirling scarlet energy ring.',
    deckShape: 'twin_wing',
    primaryColor: '#450a0a',
    secondaryColor: '#18181b',
    accentColor: '#ef4444',
    trailColor: '#f43f5e',
  },
  {
    id: 'moonlight',
    name: 'Moonlight',
    theme: 'Lunar',
    rarity: 'Rare',
    baseDuration: HOVERBOARD_DURATION_BY_RARITY.Rare,
    abilityId: 'lunar_slow',
    abilityName: 'Enhanced Visuals & Guard',
    abilityDescription: 'Standard 1-hit collision protection with pearl-silver astral shimmer.',
    description: 'Pearl-silver crescent cruiser glowing with calm astral serenity.',
    deckShape: 'crescent',
    primaryColor: '#1e293b',
    secondaryColor: '#312e81',
    accentColor: '#e2e8f0',
    trailColor: '#cbd5e1',
  },

  // --- EPIC (5) — 22s (Each has ONE unique active superpower · 30s cooldown) ---
  {
    id: 'galaxy_cruiser',
    name: 'Galaxy Cruiser',
    theme: 'Space',
    rarity: 'Epic',
    baseDuration: HOVERBOARD_DURATION_BY_RARITY.Epic,
    abilityId: 'galaxy_attract',
    abilityName: 'Gravity Well',
    abilityDescription: 'Active Superpower (5s · 30s CD): Unleashes a nebula field pulling nearby coins and Rhythm Notes.',
    superpower: {
      id: 'gravity_well',
      name: 'Gravity Well',
      description: 'Pulls nearby coins and Rhythm Notes across all lanes into your path for 5s.',
      durationSec: 5.0,
      cooldownSec: HOVERBOARD_SUPERPOWER_COOLDOWNS.Epic,
      color: '#c084fc',
    },
    description: 'Deep-space star cruiser orbiting a miniature nebula ring.',
    deckShape: 'twin_wing',
    primaryColor: '#1e1b4b',
    secondaryColor: '#020617',
    accentColor: '#c084fc',
    trailColor: '#a855f7',
  },
  {
    id: 'inferno_x',
    name: 'Inferno X',
    theme: 'Magma',
    rarity: 'Epic',
    baseDuration: HOVERBOARD_DURATION_BY_RARITY.Epic,
    abilityId: 'inferno_trail',
    abilityName: 'Inferno Wave',
    abilityDescription: 'Active Superpower (30s CD): Fires a blazing forward wave clearing up to 4 obstacles ahead.',
    superpower: {
      id: 'inferno_wave',
      name: 'Inferno Wave',
      description: 'Launches a forward fire wave destroying up to 4 obstacles with a scorching trail.',
      durationSec: 1.8,
      cooldownSec: HOVERBOARD_SUPERPOWER_COOLDOWNS.Epic,
      color: '#f97316',
    },
    description: 'Cracked volcanic plate glowing with molten amber reactors.',
    deckShape: 'blade',
    primaryColor: '#1c1917',
    secondaryColor: '#7f1d1d',
    accentColor: '#f97316',
    trailColor: '#ef4444',
  },
  {
    id: 'cyber_spectre',
    name: 'Cyber Spectre',
    theme: 'Futuristic',
    rarity: 'Epic',
    baseDuration: HOVERBOARD_DURATION_BY_RARITY.Epic,
    abilityId: 'cyber_dodge',
    abilityName: 'Phase Shift',
    abilityDescription: 'Active Superpower (3.2s · 30s CD): Turns intangible to pass safely through obstacles.',
    superpower: {
      id: 'phase_shift',
      name: 'Phase Shift',
      description: 'Spectral cloak makes you intangible to obstacles for 3.2s.',
      durationSec: 3.2,
      cooldownSec: HOVERBOARD_SUPERPOWER_COOLDOWNS.Epic,
      color: '#34d399',
    },
    description: 'Stealth diamond-cut hover deck with optical targeting fins.',
    deckShape: 'prism',
    primaryColor: '#0f172a',
    secondaryColor: '#022c22',
    accentColor: '#10b981',
    trailColor: '#34d399',
  },
  {
    id: 'aurora_wing',
    name: 'Aurora Wing',
    theme: 'Aurora',
    rarity: 'Epic',
    baseDuration: 28,
    abilityId: 'aurora_duration',
    abilityName: 'Aurora Flight',
    abilityDescription: 'Active Superpower (4s · 30s CD): Lifts you above ground obstacles on an iridescent polar beam.',
    superpower: {
      id: 'aurora_flight',
      name: 'Aurora Flight',
      description: 'Smoothly lifts above ground obstacles for 4s while collecting airborne rewards.',
      durationSec: 4.0,
      cooldownSec: HOVERBOARD_SUPERPOWER_COOLDOWNS.Epic,
      color: '#67e8f9',
    },
    description: 'Iridescent polar wings shimmering across teal, cyan, and violet light.',
    deckShape: 'twin_wing',
    primaryColor: '#0f766e',
    secondaryColor: '#312e81',
    accentColor: '#67e8f9',
    trailColor: '#2dd4bf',
  },
  {
    id: 'sonic_wave',
    name: 'Sonic Wave',
    theme: 'Music Energy',
    rarity: 'Epic',
    baseDuration: HOVERBOARD_DURATION_BY_RARITY.Epic,
    abilityId: 'sonic_rhythm',
    abilityName: 'Rhythm Surge',
    abilityDescription: 'Active Superpower (5s · 30s CD): Sound-wave ring grants +1.5x score boost and attracts Rhythm Notes.',
    superpower: {
      id: 'rhythm_surge',
      name: 'Rhythm Surge',
      description: 'Expanding sound-wave grants +1.5x score multiplier and draws Rhythm Notes for 5s.',
      durationSec: 5.0,
      cooldownSec: HOVERBOARD_SUPERPOWER_COOLDOWNS.Epic,
      color: '#f472b6',
    },
    description: 'Equalizer-ribbed harmonic board pulsing directly with the bassline.',
    deckShape: 'sleek',
    primaryColor: '#3b0764',
    secondaryColor: '#0f172a',
    accentColor: '#f472b6',
    trailColor: '#ec4899',
  },

  // --- LEGENDARY (3) — 25s (Powerful unique active superpower · 40s cooldown) ---
  {
    id: 'stardust_glider',
    name: 'Stardust Glider',
    theme: 'Celestial',
    rarity: 'Legendary',
    baseDuration: HOVERBOARD_DURATION_BY_RARITY.Legendary,
    abilityId: 'coin_magnet',
    abilityName: 'Celestial Magnet',
    abilityDescription: 'Active Superpower (7s · 40s CD): Vast golden-violet field pulling coins and Rhythm Notes from afar.',
    superpower: {
      id: 'celestial_magnet',
      name: 'Celestial Magnet',
      description: 'Large golden-violet energy field pulls coins & Rhythm Notes from far ahead for 7s.',
      durationSec: 7.0,
      cooldownSec: HOVERBOARD_SUPERPOWER_COOLDOWNS.Legendary,
      color: '#fde68a',
    },
    description: 'Ethereal pearl-and-lavender wingboard shedding floating star motes.',
    deckShape: 'imperial',
    primaryColor: '#312e81',
    secondaryColor: '#4c1d95',
    accentColor: '#f5d0fe',
    trailColor: '#e9d5ff',
  },
  {
    id: 'shadow_reaver',
    name: 'Shadow Reaver',
    theme: 'Dark Energy',
    rarity: 'Legendary',
    baseDuration: HOVERBOARD_DURATION_BY_RARITY.Legendary,
    abilityId: 'extended_protect',
    abilityName: 'Shadow Eclipse',
    abilityDescription: 'Active Superpower (5s · 40s CD): Dark distortion field phases safely through obstacles on your run.',
    superpower: {
      id: 'shadow_eclipse',
      name: 'Shadow Eclipse',
      description: 'Engulfs you in dark void energy to phase harmlessly through obstacles for 5s.',
      durationSec: 5.0,
      cooldownSec: HOVERBOARD_SUPERPOWER_COOLDOWNS.Legendary,
      color: '#a78bfa',
    },
    description: 'Razor-winged obsidian cruiser wreathed in smoky silver runes.',
    deckShape: 'blade',
    primaryColor: '#09090b',
    secondaryColor: '#18181b',
    accentColor: '#e2e8f0',
    trailColor: '#94a3b8',
  },
  {
    id: 'prism_rider',
    name: 'Prism Rider',
    theme: 'Rainbow Crystal',
    rarity: 'Legendary',
    baseDuration: HOVERBOARD_DURATION_BY_RARITY.Legendary,
    abilityId: 'prism_mult',
    abilityName: 'Prism Overdrive',
    abilityDescription: 'Active Superpower (7s · 40s CD): Prismatic field grants +2.0x score boost with dazzling collectible bursts.',
    superpower: {
      id: 'prism_overdrive',
      name: 'Prism Overdrive',
      description: 'Prism energy field boosts collectible score by +2.0x with radiant bursts for 7s.',
      durationSec: 7.0,
      cooldownSec: HOVERBOARD_SUPERPOWER_COOLDOWNS.Legendary,
      color: '#38bdf8',
    },
    description: 'Faceted crystal chassis splitting light into radiant prismatic trails.',
    deckShape: 'prism',
    primaryColor: '#1e1b4b',
    secondaryColor: '#312e81',
    accentColor: '#38bdf8',
    trailColor: '#f472b6',
  },

  // --- MYTHIC (2) — 30s ---
  {
    id: 'void_runner',
    name: 'Void Runner',
    theme: 'Cosmic Darkness',
    rarity: 'Mythic',
    baseDuration: HOVERBOARD_DURATION_BY_RARITY.Mythic,
    abilityId: 'void_invuln',
    abilityName: 'Event Horizon',
    abilityDescription: 'Brief 4s temporary invulnerability window upon launch.',
    description: 'Abyssal singularity craft ringed by pulsing ultraviolet gravity arcs.',
    deckShape: 'imperial',
    primaryColor: '#050608',
    secondaryColor: '#2e1065',
    accentColor: '#a78bfa',
    trailColor: '#7c3aed',
  },
  {
    id: 'celestial_crown',
    name: 'Celestial Crown',
    theme: 'Divine Celestial',
    rarity: 'Mythic',
    baseDuration: HOVERBOARD_DURATION_BY_RARITY.Mythic,
    abilityId: 'celestial_combo',
    abilityName: 'Sovereign Halo',
    abilityDescription: 'Combines a short 5s coin magnet with a +0.6x score boost.',
    description: 'Sacred gold-and-ivory sovereign deck crowned with orbiting light halos.',
    deckShape: 'imperial',
    primaryColor: '#1e1b4b',
    secondaryColor: '#451a03',
    accentColor: '#fde68a',
    trailColor: '#f5d0fe',
  },
];

export const HOVERBOARD_MAP: Record<string, HoverboardConfig> = Object.fromEntries(
  HOVERBOARDS.map((b) => [b.id, b]),
);

export const HOVERBOARD_MYSTERY_RARITY_ORDER: HoverboardRarity[] = [
  'Common',
  'Rare',
  'Epic',
  'Legendary',
  'Mythic',
];

export interface HoverboardMeshBundle {
  group: THREE.Group;
  glowMats: THREE.MeshStandardMaterial[];
  orbitParts: THREE.Object3D[];
}

/**
 * Builds a sleek, mobile-optimized, visually distinct 3D hoverboard model for
 * each of the 20 boards — usable both live beneath the runner and inside the
 * rotatable 3D Hoverboards Collection preview.
 */
export function buildHoverboardMesh(
  board: HoverboardConfig,
  brushedMetalMaps?: PbrMapSet,
): HoverboardMeshBundle {
  const group = new THREE.Group();
  const glowMats: THREE.MeshStandardMaterial[] = [];
  const orbitParts: THREE.Object3D[] = [];

  const isPremiumBoard =
    board.rarity === 'Mythic' ||
    board.rarity === 'Legendary' ||
    board.rarity === 'Epic';
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: board.primaryColor,
    roughness:
      board.rarity === 'Mythic' || board.rarity === 'Legendary'
        ? 0.14
        : board.rarity === 'Epic'
          ? 0.2
          : 0.28,
    metalness: isPremiumBoard ? 0.82 : 0.64,
    clearcoat: isPremiumBoard ? 1.0 : 0.82,
    clearcoatRoughness: isPremiumBoard ? 0.08 : 0.16,
    iridescence: board.rarity === 'Mythic' ? 0.78 : board.rarity === 'Legendary' ? 0.45 : 0,
    iridescenceIOR: 1.38,
    normalMap: brushedMetalMaps?.normalMap,
    normalScale: brushedMetalMaps ? new THREE.Vector2(0.18, 0.18) : undefined,
    roughnessMap: brushedMetalMaps?.roughnessMap,
    envMapIntensity: isPremiumBoard ? 1.35 : 1.12,
  });
  applyFresnelRim(
    bodyMat,
    board.accentColor,
    board.rarity === 'Mythic'
      ? 0.58
      : board.rarity === 'Legendary'
        ? 0.48
        : board.rarity === 'Epic'
          ? 0.38
          : 0.24,
    2.9,
  );
  const secMat = new THREE.MeshPhysicalMaterial({
    color: board.secondaryColor,
    roughness: 0.28,
    metalness: 0.78,
    anisotropy: 0.72,
    anisotropyRotation: Math.PI * 0.5,
    normalMap: brushedMetalMaps?.normalMap,
    normalScale: brushedMetalMaps ? new THREE.Vector2(0.32, 0.32) : undefined,
    roughnessMap: brushedMetalMaps?.roughnessMap,
    metalnessMap: brushedMetalMaps?.metalnessMap,
    envMapIntensity: 1.2,
  });
  applyFresnelRim(secMat, board.accentColor, 0.22, 3.5);
  const accentMat = new THREE.MeshStandardMaterial({
    color: board.accentColor,
    emissive: board.accentColor,
    emissiveIntensity:
      board.rarity === 'Mythic'
        ? 1.75
        : board.rarity === 'Legendary'
          ? 1.48
          : board.rarity === 'Epic'
            ? 1.22
            : board.rarity === 'Rare'
              ? 1.02
              : 0.78,
    roughness: 0.16,
    metalness: 0.85,
  });
  glowMats.push(accentMat);

  // Core sculpted deck shaped per deckShape
  let deckGeo: THREE.BufferGeometry;
  if (board.deckShape === 'prism') {
    deckGeo = new THREE.CylinderGeometry(0.42, 0.42, 2.25, 6);
    deckGeo.rotateX(Math.PI / 2);
    deckGeo.scale(1.05, 0.2, 1.0);
  } else if (board.deckShape === 'blade') {
    deckGeo = new THREE.BoxGeometry(0.76, 0.11, 2.38);
  } else if (board.deckShape === 'crescent') {
    deckGeo = new THREE.CylinderGeometry(0.46, 0.4, 2.15, 16);
    deckGeo.rotateX(Math.PI / 2);
    deckGeo.scale(1.18, 0.18, 1.0);
  } else if (board.deckShape === 'imperial') {
    deckGeo = new THREE.BoxGeometry(0.9, 0.12, 2.48);
  } else {
    deckGeo = new THREE.BoxGeometry(0.82, 0.1, 2.26);
  }

  const deck = new THREE.Mesh(deckGeo, bodyMat);
  deck.position.y = 0.08;
  deck.castShadow = true;
  group.add(deck);

  // Tapered nose & tail aerodynamic caps
  const noseGeo =
    board.deckShape === 'blade' || board.deckShape === 'prism'
      ? new THREE.ConeGeometry(0.36, 0.56, 4)
      : new THREE.SphereGeometry(0.36, 12, 8);
  const nose = new THREE.Mesh(noseGeo, secMat);
  if (board.deckShape === 'blade' || board.deckShape === 'prism') {
    nose.rotation.x = -Math.PI / 2;
    nose.rotation.z = Math.PI / 4;
    nose.scale.set(1.05, 1.0, 0.22);
    nose.position.set(0, 0.08, -1.36);
  } else {
    nose.scale.set(1.1, 0.2, 0.9);
    nose.position.set(0, 0.08, -1.12);
  }
  group.add(nose);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.1, 0.36), secMat);
  tail.position.set(0, 0.12, 1.15);
  tail.rotation.x = 0.28;
  group.add(tail);

  // Glowing side plasma edge rails
  const railGeo = new THREE.BoxGeometry(0.065, 0.06, 2.02);
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(railGeo, accentMat);
    rail.position.set(side * 0.43, 0.09, 0);
    group.add(rail);
  }

  // Foot pad grip plates (clean riding cue)
  const padGeo = new THREE.BoxGeometry(0.56, 0.025, 0.42);
  for (const z of [-0.42, 0.42]) {
    const pad = new THREE.Mesh(padGeo, secMat);
    pad.position.set(0, 0.145, z);
    group.add(pad);
  }

  // Twin rear thruster turbines with glowing cores
  for (const side of [-1, 1]) {
    const nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.14, 0.3, 12),
      secMat,
    );
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(side * 0.24, 0.04, 1.18);
    group.add(nozzle);

    const core = new THREE.Mesh(new THREE.CircleGeometry(0.095, 12), accentMat);
    core.position.set(side * 0.24, 0.04, 1.34);
    group.add(core);
  }

  // Anti-gravity underglow emitter rings
  for (const z of [-0.62, 0.62]) {
    const repulsor = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.028, 8, 20), accentMat);
    repulsor.rotation.x = Math.PI / 2;
    repulsor.position.set(0, -0.015, z);
    group.add(repulsor);
  }

  // Shape-specific heroic silhouette accents
  if (board.deckShape === 'twin_wing') {
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.045, 0.95), secMat);
      wing.position.set(side * 0.6, 0.11, 0.28);
      wing.rotation.y = side * 0.38;
      wing.rotation.z = side * 0.14;
      group.add(wing);

      const wingEdge = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.025, 0.06), accentMat);
      wingEdge.position.set(side * 0.6, 0.125, -0.18);
      wingEdge.rotation.y = side * 0.38;
      group.add(wingEdge);
    }
  } else if (board.deckShape === 'imperial') {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.03, 8, 36), accentMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.06;
    group.add(halo);
    orbitParts.push(halo);

    // Floating crown/star spikes at rear corners
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.56, 4), accentMat);
      fin.rotation.x = -0.6;
      fin.rotation.z = -side * 0.35;
      fin.position.set(side * 0.52, 0.26, 0.95);
      group.add(fin);
    }
  } else if (board.deckShape === 'prism') {
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), accentMat);
    crystal.scale.set(0.85, 0.65, 1.8);
    crystal.position.set(0, 0.2, -0.92);
    group.add(crystal);
    orbitParts.push(crystal);
  } else if (board.deckShape === 'blade') {
    for (const side of [-1, 1]) {
      const bladeFin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.72), accentMat);
      bladeFin.position.set(side * 0.44, 0.2, 0.72);
      bladeFin.rotation.x = 0.25;
      group.add(bladeFin);
    }
  } else if (board.deckShape === 'crescent') {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.035, 8, 28, Math.PI), accentMat);
    arc.rotation.x = Math.PI / 2;
    arc.position.set(0, 0.07, -0.2);
    group.add(arc);
  }

  // Mythic / Legendary orbiting energy motes
  if (board.rarity === 'Mythic' || board.rarity === 'Legendary') {
    const orbit = new THREE.Group();
    const moteCount = board.rarity === 'Mythic' ? 6 : 4;
    const moteGeo = new THREE.OctahedronGeometry(board.rarity === 'Mythic' ? 0.075 : 0.06, 0);
    for (let i = 0; i < moteCount; i++) {
      const a = (i / moteCount) * Math.PI * 2;
      const mote = new THREE.Mesh(moteGeo, accentMat);
      mote.position.set(Math.cos(a) * 0.92, 0.22 + (i % 2) * 0.14, Math.sin(a) * 1.15);
      orbit.add(mote);
    }
    group.add(orbit);
    orbitParts.push(orbit);
  }

  return { group, glowMats, orbitParts };
}
