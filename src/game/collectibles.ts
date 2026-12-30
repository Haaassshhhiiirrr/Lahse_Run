import { CHARACTERS } from './catalog';
import { HOVERBOARD_DUPLICATE_COINS, HOVERBOARDS } from './hoverboards';
import { EXCLUSIVE_OUTFIT_DUPLICATE_COINS, EXCLUSIVE_OUTFITS } from './outfits';
import {
  CosmeticCategory,
  CosmeticItem,
  MysteryReward,
  MysteryRewardCategory,
  Rarity,
  RelicItem,
  SaveData,
} from './types';

/**
 * CONFIGURABLE MYSTERY BOX CATEGORY PROBABILITIES (sum = 100%)
 * Coins are most frequent, hoverboards are uncommon, characters rare,
 * and Stardust/Shadow world relics are ultra-valuable long-term chases.
 */
export const MYSTERY_CATEGORY_ODDS: {
  category: MysteryRewardCategory;
  label: string;
  chance: number;
  color: string;
}[] = [
  { category: 'coins', label: 'Coins', chance: 75, color: '#fbbf24' },
  { category: 'cosmetic', label: 'Cosmetics', chance: 12, color: '#38bdf8' },
  { category: 'hoverboard', label: 'Hoverboards', chance: 8, color: '#c084fc' },
  { category: 'character', label: 'Characters', chance: 3, color: '#fb923c' },
  { category: 'relic', label: 'World Relics', chance: 2, color: '#f472b6' },
];

/**
 * Share of the 12% Cosmetics category reserved for Stardust & Shadow
 * exclusive Mystery-Box-only outfits (~3.8% overall per Mystery Box).
 */
export const EXCLUSIVE_OUTFIT_SHARE_OF_COSMETICS = 0.32;

/**
 * Weighted coin payout table — strictly multiples of 10 (50 – 5,000 coins).
 */
export const MYSTERY_COIN_TABLE: { amount: number; weight: number; rarity: Rarity }[] = [
  { amount: 50, weight: 22.0, rarity: 'Common' },
  { amount: 100, weight: 20.0, rarity: 'Common' },
  { amount: 200, weight: 16.0, rarity: 'Common' },
  { amount: 300, weight: 12.0, rarity: 'Rare' },
  { amount: 500, weight: 10.0, rarity: 'Rare' },
  { amount: 750, weight: 6.5, rarity: 'Rare' },
  { amount: 1000, weight: 4.8, rarity: 'Epic' },
  { amount: 1500, weight: 3.2, rarity: 'Epic' },
  { amount: 2000, weight: 2.2, rarity: 'Epic' },
  { amount: 3000, weight: 1.5, rarity: 'Legendary' },
  { amount: 4000, weight: 1.1, rarity: 'Legendary' },
  { amount: 5000, weight: 0.7, rarity: 'Mythic' },
];

/**
 * Hoverboard tier weights inside the 8% Hoverboard category.
 */
export const HOVERBOARD_TIER_WEIGHTS: { rarity: Rarity; weight: number }[] = [
  { rarity: 'Common', weight: 42 },
  { rarity: 'Rare', weight: 30 },
  { rarity: 'Epic', weight: 18 },
  { rarity: 'Legendary', weight: 7.5 },
  { rarity: 'Mythic', weight: 2.5 },
];

export const COSMETIC_DUPLICATE_COINS: Record<Rarity, number> = {
  Common: 120,
  Rare: 260,
  Epic: 520,
  Legendary: 1100,
  Mythic: 2200,
  'Super Legendary': 4000,
};

export const COSMETIC_CATEGORY_LABELS: Record<CosmeticCategory, string> = {
  outfit: 'Outfits',
  hair: 'Hair Styles',
  head: 'Head Accessories',
  footwear: 'Footwear',
  accessory: 'Accessories',
  aura: 'Aura Effects',
  trail: 'Running Trails',
};

/**
 * Unlockable character outfits & cosmetic accessories across 7 categories.
 * Strictly visual — never alters character abilities or gameplay balance.
 */
export const COSMETICS: CosmeticItem[] = [
  // Alternative Outfits
  {
    id: 'cos_outfit_starlight_gown',
    name: 'Starlight Sovereign Attire',
    category: 'outfit',
    rarity: 'Legendary',
    description: 'Pearlescent white & champagne gold celestial attire woven for Stardust.',
    primaryColor: '#f8fafc',
    accentColor: '#fde68a',
    compatibleCharacterIds: ['stardust'],
  },
  {
    id: 'cos_outfit_void_mantle',
    name: 'Obsidian Void Mantle',
    category: 'outfit',
    rarity: 'Legendary',
    description: 'Matte obsidian armor coat etched with subtle crimson void seams.',
    primaryColor: '#09090b',
    accentColor: '#dc2626',
    compatibleCharacterIds: ['shadow'],
  },
  {
    id: 'cos_outfit_neon_streetwear',
    name: 'Neon Pulse Jacket',
    category: 'outfit',
    rarity: 'Rare',
    description: 'High-contrast cyan & violet urban techwear jacket built for night runs.',
    primaryColor: '#0ea5e9',
    accentColor: '#a855f7',
    compatibleCharacterIds: ['kael', 'zayn', 'kairo', 'aria', 'solene'],
  },
  {
    id: 'cos_outfit_royal_gilded',
    name: 'Gilded Nocturne Suit',
    category: 'outfit',
    rarity: 'Epic',
    description: 'Velvet midnight tailoring bordered with shimmering gold filigree.',
    primaryColor: '#1e1b4b',
    accentColor: '#fbbf24',
    compatibleCharacterIds: ['seraphine', 'lucien', 'orion', 'vesper'],
  },

  // Hair Styles
  {
    id: 'cos_hair_prism_flow',
    name: 'Prism Cascade',
    category: 'hair',
    rarity: 'Rare',
    description: 'Sleek sweeping locks shimmering with subtle cyan-lavender highlights.',
    primaryColor: '#38bdf8',
    accentColor: '#c084fc',
    compatibleCharacterIds: 'all',
  },
  {
    id: 'cos_hair_lunar_silver',
    name: 'Lunar Silver Cut',
    category: 'hair',
    rarity: 'Epic',
    description: 'Radiant moonlit silver styling inspired by the Celestial Realm.',
    primaryColor: '#e2e8f0',
    accentColor: '#f5d0fe',
    compatibleCharacterIds: ['stardust', 'seraphine', 'elara', 'orion'],
  },
  {
    id: 'cos_hair_ember_spikes',
    name: 'Ember Crest',
    category: 'hair',
    rarity: 'Common',
    description: 'Dynamic street-runner silhouette streaked with warm sunset amber.',
    primaryColor: '#f97316',
    accentColor: '#fde047',
    compatibleCharacterIds: 'all',
  },

  // Head Accessories
  {
    id: 'cos_head_cyber_visor',
    name: 'Holo Visor MK-II',
    category: 'head',
    rarity: 'Common',
    description: 'Translucent wrap-around cyan visor with crisp neon edge trim.',
    primaryColor: '#06b6d4',
    accentColor: '#e0f2fe',
    compatibleCharacterIds: 'all',
  },
  {
    id: 'cos_head_synth_phones',
    name: 'Pulse Headphones',
    category: 'head',
    rarity: 'Rare',
    description: 'Oversized metallic DJ headphones echoing the track’s tempo.',
    primaryColor: '#a855f7',
    accentColor: '#f472b6',
    compatibleCharacterIds: 'all',
  },
  {
    id: 'cos_head_starlight_halo',
    name: 'Celestial Circlet',
    category: 'head',
    rarity: 'Epic',
    description: 'Weightless silver & champagne-gold floating ring crown.',
    primaryColor: '#fde68a',
    accentColor: '#f8fafc',
    compatibleCharacterIds: 'all',
  },

  // Footwear
  {
    id: 'cos_feet_neon_kicks',
    name: 'Velocity High-Tops',
    category: 'footwear',
    rarity: 'Common',
    description: 'Lightweight street sneakers lined with crisp LED sole piping.',
    primaryColor: '#38bdf8',
    accentColor: '#f8fafc',
    compatibleCharacterIds: 'all',
  },
  {
    id: 'cos_feet_gold_striders',
    name: 'Gilded Aero Boots',
    category: 'footwear',
    rarity: 'Rare',
    description: 'Polished champagne-gold runners styled for grand stages.',
    primaryColor: '#fbbf24',
    accentColor: '#fef08a',
    compatibleCharacterIds: 'all',
  },
  {
    id: 'cos_feet_void_greaves',
    name: 'Eclipse Greaves',
    category: 'footwear',
    rarity: 'Epic',
    description: 'Obsidian armored boots accented with deep violet glow lines.',
    primaryColor: '#18181b',
    accentColor: '#9333ea',
    compatibleCharacterIds: 'all',
  },

  // Clothing Accessories
  {
    id: 'cos_acc_holo_scarf',
    name: 'Prism Runner Scarf',
    category: 'accessory',
    rarity: 'Common',
    description: 'Airy glowing scarf flowing dynamically behind every jump.',
    primaryColor: '#22d3ee',
    accentColor: '#818cf8',
    compatibleCharacterIds: 'all',
  },
  {
    id: 'cos_acc_star_cape',
    name: 'Astral Shoulder Mantle',
    category: 'accessory',
    rarity: 'Legendary',
    description: 'Graceful pearlescent short cape shimmering with silver stardust.',
    primaryColor: '#e9d5ff',
    accentColor: '#fef08a',
    compatibleCharacterIds: ['stardust', 'seraphine', 'elara', 'nyra'],
  },
  {
    id: 'cos_acc_shadow_cloak',
    name: 'Phantom Clasp Cloak',
    category: 'accessory',
    rarity: 'Legendary',
    description: 'Dark metallic shoulder drape trailing wispy obsidian energy.',
    primaryColor: '#09090b',
    accentColor: '#7c3aed',
    compatibleCharacterIds: ['shadow', 'ashen', 'lucien', 'atlas'],
  },

  // Aura Effects
  {
    id: 'cos_aura_cyan_pulse',
    name: 'Electric Beat Aura',
    category: 'aura',
    rarity: 'Rare',
    description: 'Subtle cyan harmonic ring softly orbiting your runner.',
    primaryColor: '#22d3ee',
    accentColor: '#bae6fd',
    compatibleCharacterIds: 'all',
  },
  {
    id: 'cos_aura_celestial_mist',
    name: 'Starfall Shimmer',
    category: 'aura',
    rarity: 'Epic',
    description: 'Delicate lavender & silver stardust floating around your silhouette.',
    primaryColor: '#e9d5ff',
    accentColor: '#fde68a',
    compatibleCharacterIds: 'all',
  },
  {
    id: 'cos_aura_void_haze',
    name: 'Void Distortion Aura',
    category: 'aura',
    rarity: 'Legendary',
    description: 'Dark violet-obsidian ring flickering with crimson sparks.',
    primaryColor: '#581c87',
    accentColor: '#ef4444',
    compatibleCharacterIds: 'all',
  },

  // Running Trails
  {
    id: 'cos_trail_neon_ribbon',
    name: 'Neon Slipstream',
    category: 'trail',
    rarity: 'Common',
    description: 'Clean twin cyan ribbons tracing every quick lane switch.',
    primaryColor: '#38bdf8',
    accentColor: '#c084fc',
    compatibleCharacterIds: 'all',
  },
  {
    id: 'cos_trail_gold_spark',
    name: 'Champagne Sparks',
    category: 'trail',
    rarity: 'Rare',
    description: 'Warm golden sparkles drifting smoothly behind your stride.',
    primaryColor: '#fbbf24',
    accentColor: '#fef3c7',
    compatibleCharacterIds: 'all',
  },
  {
    id: 'cos_trail_eclipse_arc',
    name: 'Crimson Eclipse Wake',
    category: 'trail',
    rarity: 'Epic',
    description: 'Deep violet and crimson energy streaks trailing at high speed.',
    primaryColor: '#7c3aed',
    accentColor: '#ef4444',
    compatibleCharacterIds: 'all',
  },
];

export const COSMETIC_MAP: Record<string, CosmeticItem> = Object.fromEntries(
  COSMETICS.map((c) => [c.id, c]),
);

/**
 * STARDUST: 5-Piece CELESTIAL RELICS Set
 * Collecting all 5 automatically unlocks STARDUST'S ETERNITY (stardust_eternity).
 */
export const CELESTIAL_RELICS: RelicItem[] = [
  {
    id: 'cel_starfall_pendant',
    setId: 'celestial',
    name: 'Starfall Pendant',
    rarity: 'Mythic',
    description: 'A teardrop star-gem suspended in silver filigree from the upper heavens.',
    modelKind: 'pendant',
    primaryColor: '#e2e8f0',
    accentColor: '#fde68a',
    unlocksWorldId: 'stardust_eternity',
  },
  {
    id: 'cel_lunar_crown',
    setId: 'celestial',
    name: 'Lunar Crown',
    rarity: 'Mythic',
    description: 'A delicate crescent diadem forged from pearlescent moonlight and gold.',
    modelKind: 'lunar_crown',
    primaryColor: '#f8fafc',
    accentColor: '#e9d5ff',
    unlocksWorldId: 'stardust_eternity',
  },
  {
    id: 'cel_stardust_crystal',
    setId: 'celestial',
    name: 'Stardust Crystal',
    rarity: 'Mythic',
    description: 'A faceted lavender crystal cluster humming softly with cosmic energy.',
    modelKind: 'crystal',
    primaryColor: '#e9d5ff',
    accentColor: '#f8fafc',
    unlocksWorldId: 'stardust_eternity',
  },
  {
    id: 'cel_celestial_feather',
    setId: 'celestial',
    name: 'Celestial Feather',
    rarity: 'Mythic',
    description: 'A weightless silver-gold quill glowing gently with pearlescent dust.',
    modelKind: 'feather',
    primaryColor: '#fef9c3',
    accentColor: '#e2e8f0',
    unlocksWorldId: 'stardust_eternity',
  },
  {
    id: 'cel_eternal_starlight',
    setId: 'celestial',
    name: 'Eternal Starlight',
    rarity: 'Mythic',
    description: "A radiant floating star-core sealing the gateway to Stardust's Eternity.",
    modelKind: 'starlight',
    primaryColor: '#fde68a',
    accentColor: '#c084fc',
    unlocksWorldId: 'stardust_eternity',
  },
];

/**
 * SHADOW: 5-Piece VOID RELICS Set
 * Collecting all 5 automatically unlocks SHADOW'S REALM (shadows_realm).
 */
export const VOID_RELICS: RelicItem[] = [
  {
    id: 'void_shard',
    setId: 'void',
    name: 'Void Shard',
    rarity: 'Mythic',
    description: 'A razor-edged obsidian fragment torn from the rift between worlds.',
    modelKind: 'void_shard',
    primaryColor: '#18181b',
    accentColor: '#7c3aed',
    unlocksWorldId: 'shadows_realm',
  },
  {
    id: 'void_shadow_crown',
    setId: 'void',
    name: 'Shadow Crown',
    rarity: 'Mythic',
    description: 'A spiked dark-silver tiara forged in eternal twilight.',
    modelKind: 'shadow_crown',
    primaryColor: '#09090b',
    accentColor: '#cbd5e1',
    unlocksWorldId: 'shadows_realm',
  },
  {
    id: 'void_eclipse_heart',
    setId: 'void',
    name: 'Eclipse Heart',
    rarity: 'Mythic',
    description: 'A pulsing obsidian sphere encircled by a crimson eclipse ring.',
    modelKind: 'eclipse_heart',
    primaryColor: '#09090b',
    accentColor: '#ef4444',
    unlocksWorldId: 'shadows_realm',
  },
  {
    id: 'void_phantom_sigil',
    setId: 'void',
    name: 'Phantom Sigil',
    rarity: 'Mythic',
    description: 'An ancient floating violet seal drifting inside distorted energy.',
    modelKind: 'phantom_sigil',
    primaryColor: '#4c1d95',
    accentColor: '#dc2626',
    unlocksWorldId: 'shadows_realm',
  },
  {
    id: 'void_eternal_darkness',
    setId: 'void',
    name: 'Eternal Darkness',
    rarity: 'Mythic',
    description: "A miniature event horizon opening the path to Shadow's Realm.",
    modelKind: 'eternal_darkness',
    primaryColor: '#020617',
    accentColor: '#a855f7',
    unlocksWorldId: 'shadows_realm',
  },
];

export const ALL_RELICS: RelicItem[] = [...CELESTIAL_RELICS, ...VOID_RELICS];
export const RELIC_MAP: Record<string, RelicItem> = Object.fromEntries(
  ALL_RELICS.map((r) => [r.id, r]),
);

function pickWeighted<T extends { weight: number }>(items: T[], rng: () => number): T {
  const total = items.reduce((acc, it) => acc + it.weight, 0);
  let roll = rng() * total;
  for (const it of items) {
    roll -= it.weight;
    if (roll <= 0) return it;
  }
  return items[items.length - 1];
}

function pickCategory(rng: () => number): MysteryRewardCategory {
  const roll = rng() * 100;
  let accum = 0;
  for (const row of MYSTERY_CATEGORY_ODDS) {
    accum += row.chance;
    if (roll <= accum) return row.category;
  }
  return 'coins';
}

export interface MysteryRollOutcome {
  reward: MysteryReward;
  nextSave: (prev: SaveData) => SaveData;
}

/**
 * Fair, transparent Mystery Box RNG Engine:
 * - Coins: 75% (weighted 50 – 5,000 coins in multiples of 10)
 * - Cosmetics: 12% (unowned preferred, duplicate -> rarity coins)
 * - Hoverboards: 8% (all 20 boards weighted by rarity, duplicate -> rarity coins)
 * - Characters: 3% (non-Super-Legendary unowned prioritized; Stardust & Shadow stay protected!)
 * - Special World Relics: 2% (unique Celestial or Void relic; completes 5/5 -> unlocks world!)
 */
export function rollMysteryBoxReward(
  save: SaveData,
  rng: () => number = Math.random,
): MysteryRollOutcome {
  const category = pickCategory(rng);
  const now = Date.now();
  const id = `rw_${now}_${Math.floor(rng() * 10000)}`;

  // 1. COINS (75%)
  if (category === 'coins') {
    const picked = pickWeighted(MYSTERY_COIN_TABLE, rng);
    const reward: MysteryReward = {
      id,
      category: 'coins',
      kind: 'coins',
      rarity: picked.rarity,
      amount: picked.amount,
      label: `+${picked.amount.toLocaleString()} Coins`,
      subLabel:
        picked.amount >= 3000
          ? 'High-value jackpot payout!'
          : picked.amount >= 1000
            ? 'Generous coin stash'
            : 'Added to your coin balance',
      description: 'Use coins to unlock worlds, upgrade power-ups, and collect characters.',
      timestamp: now,
    };
    return {
      reward,
      nextSave: (prev) => ({
        ...prev,
        mysteryBoxes: Math.max(0, prev.mysteryBoxes - 1),
        coins: prev.coins + picked.amount,
        mysteryBoxHistory: [reward, ...prev.mysteryBoxHistory].slice(0, 25),
      }),
    };
  }

  // 2. CHARACTER COSMETICS & EXCLUSIVE OUTFITS (12%)
  if (category === 'cosmetic') {
    // Sub-roll for Stardust & Shadow exclusive Mystery-Box-only outfits (~3.8% per box)
    if (EXCLUSIVE_OUTFITS.length > 0 && rng() < EXCLUSIVE_OUTFIT_SHARE_OF_COSMETICS) {
      const unownedExcl = EXCLUSIVE_OUTFITS.filter(
        (o) => !save.unlockedOutfits.includes(o.id),
      );
      const pool = unownedExcl.length > 0 ? unownedExcl : EXCLUSIVE_OUTFITS;
      const picked = pool[Math.floor(rng() * pool.length)];
      const isDuplicate = save.unlockedOutfits.includes(picked.id);
      const charName =
        CHARACTERS.find((c) => c.id === picked.characterId)?.name ??
        picked.characterId;

      if (isDuplicate) {
        const comp = EXCLUSIVE_OUTFIT_DUPLICATE_COINS[picked.rarity];
        const reward: MysteryReward = {
          id,
          category: 'cosmetic',
          kind: 'coins',
          rarity: picked.rarity,
          amount: comp,
          compensationCoins: comp,
          targetId: picked.id,
          isDuplicate: true,
          label: `Duplicate: ${picked.name}`,
          subLabel: `${charName} Exclusive · +${comp.toLocaleString()} coins`,
          description: picked.description,
          timestamp: now,
        };
        return {
          reward,
          nextSave: (prev) => ({
            ...prev,
            mysteryBoxes: Math.max(0, prev.mysteryBoxes - 1),
            coins: prev.coins + comp,
            mysteryBoxHistory: [reward, ...prev.mysteryBoxHistory].slice(0, 25),
          }),
        };
      }

      const reward: MysteryReward = {
        id,
        category: 'cosmetic',
        kind: 'outfit',
        rarity: picked.rarity,
        targetId: picked.id,
        label: picked.name,
        subLabel: `${charName} Exclusive Outfit · Mystery Box`,
        description: picked.description,
        timestamp: now,
      };
      return {
        reward,
        nextSave: (prev) => ({
          ...prev,
          mysteryBoxes: Math.max(0, prev.mysteryBoxes - 1),
          unlockedOutfits: Array.from(new Set([...prev.unlockedOutfits, picked.id])),
          mysteryBoxHistory: [reward, ...prev.mysteryBoxHistory].slice(0, 25),
        }),
      };
    }

    const unowned = COSMETICS.filter((c) => !save.unlockedCosmetics.includes(c.id));
    const pool = unowned.length > 0 ? unowned : COSMETICS;
    const picked = pool[Math.floor(rng() * pool.length)];
    const isDuplicate = save.unlockedCosmetics.includes(picked.id);

    if (isDuplicate) {
      const comp = COSMETIC_DUPLICATE_COINS[picked.rarity];
      const reward: MysteryReward = {
        id,
        category: 'cosmetic',
        kind: 'coins',
        rarity: picked.rarity,
        amount: comp,
        compensationCoins: comp,
        targetId: picked.id,
        isDuplicate: true,
        label: `Duplicate: ${picked.name}`,
        subLabel: `Converted to +${comp.toLocaleString()} coins`,
        description: picked.description,
        timestamp: now,
      };
      return {
        reward,
        nextSave: (prev) => ({
          ...prev,
          mysteryBoxes: Math.max(0, prev.mysteryBoxes - 1),
          coins: prev.coins + comp,
          mysteryBoxHistory: [reward, ...prev.mysteryBoxHistory].slice(0, 25),
        }),
      };
    }

    const reward: MysteryReward = {
      id,
      category: 'cosmetic',
      kind: 'cosmetic',
      rarity: picked.rarity,
      targetId: picked.id,
      label: picked.name,
      subLabel: `${COSMETIC_CATEGORY_LABELS[picked.category]} · Cosmetic only`,
      description: picked.description,
      timestamp: now,
    };
    return {
      reward,
      nextSave: (prev) => ({
        ...prev,
        mysteryBoxes: Math.max(0, prev.mysteryBoxes - 1),
        unlockedCosmetics: Array.from(new Set([...prev.unlockedCosmetics, picked.id])),
        mysteryBoxHistory: [reward, ...prev.mysteryBoxHistory].slice(0, 25),
      }),
    };
  }

  // 3. HOVERBOARDS (8%)
  if (category === 'hoverboard') {
    const tierRow = pickWeighted(HOVERBOARD_TIER_WEIGHTS, rng);
    const tierPool = HOVERBOARDS.filter((b) => b.rarity === tierRow.rarity);
    const unownedInTier = tierPool.filter((b) => !save.unlockedHoverboards.includes(b.id));
    const pool = unownedInTier.length > 0 ? unownedInTier : tierPool;
    const picked = pool[Math.floor(rng() * pool.length)];
    const isDuplicate = save.unlockedHoverboards.includes(picked.id);

    if (isDuplicate) {
      const comp = HOVERBOARD_DUPLICATE_COINS[picked.rarity];
      const reward: MysteryReward = {
        id,
        category: 'hoverboard',
        kind: 'coins',
        rarity: picked.rarity,
        amount: comp,
        compensationCoins: comp,
        targetId: picked.id,
        isDuplicate: true,
        label: `Duplicate: ${picked.name}`,
        subLabel: `+1 Hoverboard Use · +${comp.toLocaleString()} coins`,
        description: `${picked.abilityName} (${picked.rarity}) — added +1 hoverboard use plus duplicate coin payout.`,
        timestamp: now,
      };
      return {
        reward,
        nextSave: (prev) => ({
          ...prev,
          mysteryBoxes: Math.max(0, prev.mysteryBoxes - 1),
          coins: prev.coins + comp,
          hoverboardUses: Math.max(0, prev.hoverboardUses) + 1,
          mysteryBoxHistory: [reward, ...prev.mysteryBoxHistory].slice(0, 25),
        }),
      };
    }

    const reward: MysteryReward = {
      id,
      category: 'hoverboard',
      kind: 'hoverboard',
      rarity: picked.rarity,
      targetId: picked.id,
      label: picked.name,
      subLabel: `${picked.abilityName} · +1 Use`,
      description: picked.abilityDescription,
      timestamp: now,
    };
    return {
      reward,
      nextSave: (prev) => ({
        ...prev,
        mysteryBoxes: Math.max(0, prev.mysteryBoxes - 1),
        unlockedHoverboards: Array.from(new Set([...prev.unlockedHoverboards, picked.id])),
        equippedHoverboardId: prev.equippedHoverboardId ?? picked.id,
        hoverboardUses: Math.max(0, prev.hoverboardUses) + 1,
        mysteryBoxHistory: [reward, ...prev.mysteryBoxHistory].slice(0, 25),
      }),
    };
  }

  // 4. CHARACTERS (3% — Stardust & Shadow stay Super Legendary 1,000,000-coin unlocks!)
  if (category === 'character') {
    const eligible = CHARACTERS.filter((c) => !c.isSuperLegendary);
    const unowned = eligible.filter((c) => !save.unlockedCharacters.includes(c.id));

    if (unowned.length === 0) {
      const comp = 2500;
      const reward: MysteryReward = {
        id,
        category: 'character',
        kind: 'coins',
        rarity: 'Legendary',
        amount: comp,
        compensationCoins: comp,
        isDuplicate: true,
        label: 'All Standard Characters Owned',
        subLabel: `Converted to +${comp.toLocaleString()} coins`,
        description: 'Stardust & Shadow remain exclusive Super Legendary unlocks.',
        timestamp: now,
      };
      return {
        reward,
        nextSave: (prev) => ({
          ...prev,
          mysteryBoxes: Math.max(0, prev.mysteryBoxes - 1),
          coins: prev.coins + comp,
          mysteryBoxHistory: [reward, ...prev.mysteryBoxHistory].slice(0, 25),
        }),
      };
    }

    const picked = unowned[Math.floor(rng() * unowned.length)];
    const reward: MysteryReward = {
      id,
      category: 'character',
      kind: 'character',
      rarity: picked.rarity,
      targetId: picked.id,
      label: picked.name,
      subLabel: `${picked.title} · ${picked.rarity}`,
      description: picked.description,
      timestamp: now,
    };
    return {
      reward,
      nextSave: (prev) => ({
        ...prev,
        mysteryBoxes: Math.max(0, prev.mysteryBoxes - 1),
        unlockedCharacters: Array.from(new Set([...prev.unlockedCharacters, picked.id])),
        mysteryBoxHistory: [reward, ...prev.mysteryBoxHistory].slice(0, 25),
      }),
    };
  }

  // 5. SPECIAL WORLD RELICS (2% — unique Celestial or Void artifact; never duplicates unowned!)
  const unownedRelics = ALL_RELICS.filter((rel) => !save.unlockedRelics.includes(rel.id));
  if (unownedRelics.length === 0) {
    const comp = 4000;
    const reward: MysteryReward = {
      id,
      category: 'relic',
      kind: 'coins',
      rarity: 'Mythic',
      amount: comp,
      compensationCoins: comp,
      isDuplicate: true,
      label: 'Relic Archives Complete',
      subLabel: `Converted to +${comp.toLocaleString()} coins`,
      description: 'You already own all 5 Celestial Relics and all 5 Void Relics!',
      timestamp: now,
    };
    return {
      reward,
      nextSave: (prev) => ({
        ...prev,
        mysteryBoxes: Math.max(0, prev.mysteryBoxes - 1),
        coins: prev.coins + comp,
        mysteryBoxHistory: [reward, ...prev.mysteryBoxHistory].slice(0, 25),
      }),
    };
  }

  const picked = unownedRelics[Math.floor(rng() * unownedRelics.length)];
  const nextRelicsSet = new Set([...save.unlockedRelics, picked.id]);
  const setList = picked.setId === 'celestial' ? CELESTIAL_RELICS : VOID_RELICS;
  const setCount = setList.filter((x) => nextRelicsSet.has(x.id)).length;
  const completedWorld = setCount === 5;
  const worldUnlockedName = completedWorld
    ? picked.setId === 'celestial'
      ? "Stardust's Eternity"
      : "Shadow's Realm"
    : undefined;

  const reward: MysteryReward = {
    id,
    category: 'relic',
    kind: 'relic',
    rarity: 'Mythic',
    targetId: picked.id,
    relicSetId: picked.setId,
    worldUnlockedName,
    label: picked.name,
    subLabel:
      picked.setId === 'celestial'
        ? `Celestial Relics · ${setCount}/5`
        : `Void Relics · ${setCount}/5`,
    description: completedWorld
      ? `${picked.description} Set complete — ${worldUnlockedName} is now unlocked!`
      : picked.description,
    timestamp: now,
  };

  return {
    reward,
    nextSave: (prev) => {
      const updatedRelics = Array.from(new Set([...prev.unlockedRelics, picked.id]));
      const hasAllSet = setList.every((x) => updatedRelics.includes(x.id));
      const updatedEnvs = hasAllSet
        ? Array.from(new Set([...prev.unlockedEnvironments, picked.unlocksWorldId]))
        : prev.unlockedEnvironments;
      return {
        ...prev,
        mysteryBoxes: Math.max(0, prev.mysteryBoxes - 1),
        unlockedRelics: updatedRelics,
        unlockedEnvironments: updatedEnvs,
        mysteryBoxHistory: [reward, ...prev.mysteryBoxHistory].slice(0, 25),
      };
    },
  };
}
