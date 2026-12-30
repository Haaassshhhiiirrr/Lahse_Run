import { ENVIRONMENT_MAP } from './catalog';
import {
  ALL_RELICS,
  CELESTIAL_RELICS,
  COSMETIC_MAP,
  VOID_RELICS,
} from './collectibles';
import { HOVERBOARD_MAP } from './hoverboards';
import { OUTFIT_MAP } from './outfits';
import { EnvironmentId, StoreRegion } from './types';

export interface RegionalPrices {
  USD: number;
  INR: number;
  EUR: number;
  GBP: number;
}

export const REGION_META: Record<
  StoreRegion,
  { code: StoreRegion; symbol: string; label: string }
> = {
  USD: { code: 'USD', symbol: '$', label: 'US Dollar ($)' },
  INR: { code: 'INR', symbol: '₹', label: 'India (₹)' },
  EUR: { code: 'EUR', symbol: '€', label: 'Europe (€)' },
  GBP: { code: 'GBP', symbol: '£', label: 'UK (£)' },
};

export interface RealMoneyProduct {
  id: string;
  sku: string;
  name: string;
  subtitle: string;
  category:
    | 'coins'
    | 'notes'
    | 'bundle'
    | 'collectibles'
    | 'worlds'
    | 'hoverboards';
  badge?: string;
  accentFrom: string;
  accentTo: string;
  featured?: boolean;
  /** Exact localized prices (display-only; server validates authoritative amount!) */
  prices: RegionalPrices;
  /** Optional genuine combined retail value in USD for honest savings badges */
  combinedValueUsd?: number;
  coins?: number;
  rhythmNotes?: number;
  outfitIds?: string[];
  cosmeticIds?: string[];
  hoverboardIds?: string[];
  relicIds?: string[];
  worldIds?: EnvironmentId[];
  /** Explicit itemized contents disclosed upfront — never randomized odds */
  contentsSummary: string[];
}

export function formatLocalPrice(
  product: Pick<RealMoneyProduct, 'prices'>,
  region: StoreRegion,
): string {
  const val = product.prices[region];
  const sym = REGION_META[region].symbol;
  if (region === 'INR') {
    return `${sym}${Math.round(val).toLocaleString('en-IN')}`;
  }
  return `${sym}${val.toFixed(2)}`;
}

export function formatUsdValue(usd: number): string {
  return `$${usd.toFixed(2)}`;
}

export function getGenuineSavingsPercent(product: RealMoneyProduct): number | null {
  if (!product.combinedValueUsd || product.combinedValueUsd <= product.prices.USD) {
    return null;
  }
  const pct = Math.round(
    ((product.combinedValueUsd - product.prices.USD) / product.combinedValueUsd) * 100,
  );
  return pct > 0 ? pct : null;
}

/**
 * 1. CONFIGURABLE COIN PACKAGES (exact requested tiers)
 */
export const COIN_PACKAGES: RealMoneyProduct[] = [
  {
    id: 'coins_starter_5k',
    sku: 'lahse.coins.5000',
    name: 'Starter Pack',
    subtitle: '5,000 Coins',
    category: 'coins',
    accentFrom: '#f59e0b',
    accentTo: '#fbbf24',
    prices: { USD: 0.99, INR: 89, EUR: 0.99, GBP: 0.89 },
    coins: 5000,
    contentsSummary: ['5,000 Coins delivered instantly after verified payment'],
  },
  {
    id: 'coins_small_15k',
    sku: 'lahse.coins.15000',
    name: 'Small Pack',
    subtitle: '15,000 Coins',
    category: 'coins',
    accentFrom: '#d97706',
    accentTo: '#fde047',
    prices: { USD: 1.99, INR: 179, EUR: 1.99, GBP: 1.79 },
    coins: 15000,
    contentsSummary: ['15,000 Coins delivered instantly after verified payment'],
  },
  {
    id: 'coins_medium_40k',
    sku: 'lahse.coins.40000',
    name: 'Medium Pack',
    subtitle: '40,000 Coins',
    category: 'coins',
    badge: 'Popular',
    accentFrom: '#ea580c',
    accentTo: '#fbbf24',
    featured: true,
    prices: { USD: 4.99, INR: 449, EUR: 4.99, GBP: 4.49 },
    coins: 40000,
    contentsSummary: ['40,000 Coins delivered instantly after verified payment'],
  },
  {
    id: 'coins_large_100k',
    sku: 'lahse.coins.100000',
    name: 'Large Pack',
    subtitle: '100,000 Coins',
    category: 'coins',
    accentFrom: '#b45309',
    accentTo: '#facc15',
    prices: { USD: 9.99, INR: 899, EUR: 9.99, GBP: 8.99 },
    coins: 100000,
    contentsSummary: ['100,000 Coins delivered instantly after verified payment'],
  },
  {
    id: 'coins_mega_250k',
    sku: 'lahse.coins.250000',
    name: 'Mega Pack',
    subtitle: '250,000 Coins',
    category: 'coins',
    badge: 'Best Value',
    accentFrom: '#9333ea',
    accentTo: '#fbbf24',
    prices: { USD: 19.99, INR: 1799, EUR: 19.99, GBP: 17.99 },
    coins: 250000,
    contentsSummary: ['250,000 Coins delivered instantly after verified payment'],
  },
  {
    id: 'coins_ultimate_600k',
    sku: 'lahse.coins.600000',
    name: 'Ultimate Pack',
    subtitle: '600,000 Coins',
    category: 'coins',
    accentFrom: '#ec4899',
    accentTo: '#fde047',
    prices: { USD: 39.99, INR: 3499, EUR: 39.99, GBP: 34.99 },
    coins: 600000,
    contentsSummary: ['600,000 Coins delivered instantly after verified payment'],
  },
];

/**
 * 2. CONFIGURABLE RHYTHM NOTE PACKAGES (exact requested tiers)
 */
export const RHYTHM_NOTE_PACKAGES: RealMoneyProduct[] = [
  {
    id: 'notes_mini_50',
    sku: 'lahse.notes.50',
    name: 'Mini Pack',
    subtitle: '50 Rhythm Notes',
    category: 'notes',
    accentFrom: '#06b6d4',
    accentTo: '#38bdf8',
    prices: { USD: 0.99, INR: 89, EUR: 0.99, GBP: 0.89 },
    rhythmNotes: 50,
    contentsSummary: ['50 Rhythm Notes delivered instantly after verified payment'],
  },
  {
    id: 'notes_small_150',
    sku: 'lahse.notes.150',
    name: 'Small Pack',
    subtitle: '150 Rhythm Notes',
    category: 'notes',
    accentFrom: '#0284c7',
    accentTo: '#67e8f9',
    prices: { USD: 1.99, INR: 179, EUR: 1.99, GBP: 1.79 },
    rhythmNotes: 150,
    contentsSummary: ['150 Rhythm Notes delivered instantly after verified payment'],
  },
  {
    id: 'notes_medium_400',
    sku: 'lahse.notes.400',
    name: 'Medium Pack',
    subtitle: '400 Rhythm Notes',
    category: 'notes',
    badge: 'Popular',
    accentFrom: '#2563eb',
    accentTo: '#22d3ee',
    prices: { USD: 4.99, INR: 449, EUR: 4.99, GBP: 4.49 },
    rhythmNotes: 400,
    contentsSummary: ['400 Rhythm Notes delivered instantly after verified payment'],
  },
  {
    id: 'notes_large_1000',
    sku: 'lahse.notes.1000',
    name: 'Large Pack',
    subtitle: '1,000 Rhythm Notes',
    category: 'notes',
    accentFrom: '#4f46e5',
    accentTo: '#38bdf8',
    prices: { USD: 9.99, INR: 899, EUR: 9.99, GBP: 8.99 },
    rhythmNotes: 1000,
    contentsSummary: ['1,000 Rhythm Notes delivered instantly after verified payment'],
  },
  {
    id: 'notes_ultimate_2500',
    sku: 'lahse.notes.2500',
    name: 'Ultimate Pack',
    subtitle: '2,500 Rhythm Notes',
    category: 'notes',
    badge: 'Best Value',
    accentFrom: '#7c3aed',
    accentTo: '#22d3ee',
    prices: { USD: 19.99, INR: 1799, EUR: 19.99, GBP: 17.99 },
    rhythmNotes: 2500,
    contentsSummary: ['2,500 Rhythm Notes delivered instantly after verified payment'],
  },
];

/**
 * 3. FIVE FIXED-CONTENT SPECIAL BUNDLES
 * Every bundle explicitly lists guaranteed exact items — NO random Mystery Box odds.
 * Combined value reflects standalone USD value of included packs/items.
 */
export const SPECIAL_BUNDLES: RealMoneyProduct[] = [
  {
    id: 'bundle_stardust_collection',
    sku: 'lahse.bundle.stardust',
    name: 'Stardust Collection',
    subtitle: 'Celestial Couture, Accessories & Relics',
    category: 'bundle',
    badge: 'Curated',
    featured: true,
    accentFrom: '#c084fc',
    accentTo: '#fde68a',
    prices: { USD: 12.99, INR: 1149, EUR: 12.99, GBP: 10.99 },
    combinedValueUsd: 19.99,
    outfitIds: ['stardust_celestial_elegance', 'stardust_eternal_bloom'],
    cosmeticIds: [
      'cos_acc_star_cape',
      'cos_head_starlight_halo',
      'cos_aura_celestial_mist',
    ],
    relicIds: ['cel_starfall_pendant', 'cel_lunar_crown'],
    coins: 15000,
    contentsSummary: [
      'Outfit: Celestial Elegance (Stardust)',
      'Outfit: Eternal Bloom (Stardust)',
      'Accessory: Astral Shoulder Mantle',
      'Headwear: Celestial Circlet',
      'Aura: Starfall Shimmer',
      'Relics: Starfall Pendant & Lunar Crown (2/5 Celestial Set)',
      'Bonus: 15,000 Coins',
    ],
  },
  {
    id: 'bundle_shadow_collection',
    sku: 'lahse.bundle.shadow',
    name: 'Shadow Collection',
    subtitle: 'Dark Fantasy Armor, Void Effects & Relics',
    category: 'bundle',
    badge: 'Curated',
    featured: true,
    accentFrom: '#4c1d95',
    accentTo: '#dc2626',
    prices: { USD: 12.99, INR: 1149, EUR: 12.99, GBP: 10.99 },
    combinedValueUsd: 19.99,
    outfitIds: ['shadow_void_knight', 'shadow_eclipse_hunter'],
    cosmeticIds: [
      'cos_acc_shadow_cloak',
      'cos_aura_void_haze',
      'cos_trail_eclipse_arc',
    ],
    relicIds: ['void_shard', 'void_eclipse_heart'],
    coins: 15000,
    contentsSummary: [
      'Outfit: Void Knight (Shadow)',
      'Outfit: Eclipse Hunter (Shadow)',
      'Accessory: Phantom Clasp Cloak',
      'Aura: Void Distortion Aura',
      'Trail: Crimson Eclipse Wake',
      'Relics: Void Shard & Eclipse Heart (2/5 Void Set)',
      'Bonus: 15,000 Coins',
    ],
  },
  {
    id: 'bundle_hoverboard_collection',
    sku: 'lahse.bundle.hoverboards',
    name: 'Hoverboard Collection',
    subtitle: '3 Fixed Superpower Hoverboards (2 Epic + 1 Legendary)',
    category: 'bundle',
    accentFrom: '#0ea5e9',
    accentTo: '#c084fc',
    prices: { USD: 14.99, INR: 1299, EUR: 14.99, GBP: 12.99 },
    combinedValueUsd: 24.99,
    hoverboardIds: ['galaxy_cruiser', 'inferno_x', 'prism_rider'],
    coins: 10000,
    contentsSummary: [
      'Galaxy Cruiser (Epic) — Superpower: Gravity Well (5s · 30s CD)',
      'Inferno X (Epic) — Superpower: Inferno Wave (30s CD)',
      'Prism Rider (Legendary) — Superpower: Prism Overdrive (7s · 40s CD)',
      'Bonus: 10,000 Coins',
    ],
  },
  {
    id: 'bundle_ultimate_runner',
    sku: 'lahse.bundle.ultimate_runner',
    name: 'Ultimate Runner Bundle',
    subtitle: 'Currency, Cosmetics & Legendary Hoverboard',
    category: 'bundle',
    badge: 'Top Value',
    featured: true,
    accentFrom: '#f59e0b',
    accentTo: '#ec4899',
    prices: { USD: 24.99, INR: 2199, EUR: 24.99, GBP: 21.99 },
    combinedValueUsd: 42.99,
    coins: 100000,
    rhythmNotes: 500,
    hoverboardIds: ['stardust_glider'],
    cosmeticIds: ['cos_head_synth_phones', 'cos_trail_gold_spark', 'cos_aura_cyan_pulse'],
    contentsSummary: [
      '100,000 Coins',
      '500 Rhythm Notes',
      'Stardust Glider (Legendary) — Superpower: Celestial Magnet (7s · 40s CD)',
      'Cosmetics: Pulse Headphones, Champagne Sparks Trail, Electric Beat Aura',
    ],
  },
  {
    id: 'bundle_world_explorer',
    sku: 'lahse.bundle.world_explorer',
    name: 'World Explorer Bundle',
    subtitle: '3 Iconic Worlds + Matching Cosmetics & Currency',
    category: 'bundle',
    accentFrom: '#10b981',
    accentTo: '#38bdf8',
    prices: { USD: 16.99, INR: 1499, EUR: 16.99, GBP: 14.99 },
    combinedValueUsd: 29.99,
    worldIds: ['candy_dreamland', 'enchanted_forest', 'ocean_depths'],
    cosmeticIds: ['cos_acc_holo_scarf', 'cos_feet_neon_kicks'],
    coins: 25000,
    contentsSummary: [
      'World Unlock: Candy Dreamland',
      'World Unlock: Enchanted Forest',
      'World Unlock: Ocean Depths',
      'Cosmetics: Prism Runner Scarf & Velocity High-Tops',
      'Bonus: 25,000 Coins',
    ],
  },
];

/**
 * 4. FIXED COLLECTIBLE BUNDLES (Guaranteed relic subsets — clearly labeled)
 */
export const COLLECTIBLE_BUNDLES: RealMoneyProduct[] = [
  {
    id: 'col_celestial_trio',
    sku: 'lahse.collectibles.celestial_3',
    name: 'Celestial Relic Pack',
    subtitle: '3 Guaranteed Celestial Relics',
    category: 'collectibles',
    accentFrom: '#e9d5ff',
    accentTo: '#fbbf24',
    prices: { USD: 9.99, INR: 899, EUR: 9.99, GBP: 8.99 },
    relicIds: ['cel_stardust_crystal', 'cel_celestial_feather', 'cel_eternal_starlight'],
    contentsSummary: [
      'Stardust Crystal (Celestial Relic)',
      'Celestial Feather (Celestial Relic)',
      'Eternal Starlight (Celestial Relic)',
      'Combine with all 5 Celestial Relics to unlock Stardust’s Eternity.',
    ],
  },
  {
    id: 'col_void_trio',
    sku: 'lahse.collectibles.void_3',
    name: 'Void Relic Pack',
    subtitle: '3 Guaranteed Void Relics',
    category: 'collectibles',
    accentFrom: '#581c87',
    accentTo: '#ef4444',
    prices: { USD: 9.99, INR: 899, EUR: 9.99, GBP: 8.99 },
    relicIds: ['void_shadow_crown', 'void_phantom_sigil', 'void_eternal_darkness'],
    contentsSummary: [
      'Shadow Crown (Void Relic)',
      'Phantom Sigil (Void Relic)',
      'Eternal Darkness (Void Relic)',
      'Combine with all 5 Void Relics to unlock Shadow’s Realm.',
    ],
  },
];

/**
 * 5. DIRECT WORLD UNLOCK PACKS (Coin-unlockable worlds only; Relic worlds stay Relic-locked)
 */
export const WORLD_UNLOCK_OFFERS: RealMoneyProduct[] = [
  {
    id: 'world_pack_fantasy',
    sku: 'lahse.world.celestial_royal',
    name: 'Grand Fantasy Duo',
    subtitle: 'Celestial Gardens + Royal Nocturne',
    category: 'worlds',
    accentFrom: '#818cf8',
    accentTo: '#fbbf24',
    prices: { USD: 7.99, INR: 699, EUR: 7.99, GBP: 6.99 },
    combinedValueUsd: 11.99,
    worldIds: ['celestial_gardens', 'royal_nocturne'],
    contentsSummary: [
      'World Unlock: Celestial Gardens',
      'World Unlock: Royal Nocturne',
    ],
  },
  {
    id: 'world_pack_frontier',
    sku: 'lahse.world.cosmic_shadow',
    name: 'Dark Frontier Duo',
    subtitle: 'Cosmic Frontier + Shadow Realm',
    category: 'worlds',
    accentFrom: '#312e81',
    accentTo: '#94a3b8',
    prices: { USD: 8.99, INR: 799, EUR: 8.99, GBP: 7.99 },
    combinedValueUsd: 12.99,
    worldIds: ['cosmic_frontier', 'shadow_realm'],
    contentsSummary: [
      'World Unlock: Cosmic Frontier',
      'World Unlock: Shadow Realm',
    ],
  },
];

/**
 * 6. DIRECT HOVERBOARD SHOWCASE PACKS (Fixed disclosed hoverboards with superpowers)
 */
export const HOVERBOARD_OFFERS: RealMoneyProduct[] = [
  {
    id: 'board_aurora_single',
    sku: 'lahse.board.aurora_wing',
    name: 'Aurora Wing Pack',
    subtitle: 'Epic Hoverboard + 5,000 Coins',
    category: 'hoverboards',
    accentFrom: '#0f766e',
    accentTo: '#67e8f9',
    prices: { USD: 4.99, INR: 449, EUR: 4.99, GBP: 4.49 },
    hoverboardIds: ['aurora_wing'],
    coins: 5000,
    contentsSummary: [
      'Aurora Wing (Epic) — Superpower: Aurora Flight (4s · 30s CD)',
      'Bonus: 5,000 Coins',
    ],
  },
  {
    id: 'board_shadow_reaver_single',
    sku: 'lahse.board.shadow_reaver',
    name: 'Shadow Reaver Pack',
    subtitle: 'Legendary Hoverboard + 10,000 Coins',
    category: 'hoverboards',
    accentFrom: '#18181b',
    accentTo: '#a78bfa',
    prices: { USD: 7.99, INR: 699, EUR: 7.99, GBP: 6.99 },
    hoverboardIds: ['shadow_reaver'],
    coins: 10000,
    contentsSummary: [
      'Shadow Reaver (Legendary) — Superpower: Shadow Eclipse (5s · 40s CD)',
      'Bonus: 10,000 Coins',
    ],
  },
];

export const ALL_REAL_MONEY_PRODUCTS: RealMoneyProduct[] = [
  ...COIN_PACKAGES,
  ...RHYTHM_NOTE_PACKAGES,
  ...SPECIAL_BUNDLES,
  ...COLLECTIBLE_BUNDLES,
  ...WORLD_UNLOCK_OFFERS,
  ...HOVERBOARD_OFFERS,
];

export const FEATURED_OFFERS: RealMoneyProduct[] = [
  ...SPECIAL_BUNDLES.filter((b) => b.featured),
  ...COIN_PACKAGES.filter((c) => c.featured),
];

export function resolveItemLabel(
  kind: 'outfit' | 'cosmetic' | 'hoverboard' | 'relic' | 'world',
  id: string,
): string {
  if (kind === 'outfit') return OUTFIT_MAP[id]?.name ?? id;
  if (kind === 'cosmetic') return COSMETIC_MAP[id]?.name ?? id;
  if (kind === 'hoverboard') return HOVERBOARD_MAP[id]?.name ?? id;
  if (kind === 'relic') {
    return (
      ALL_RELICS.find((r) => r.id === id)?.name ??
      CELESTIAL_RELICS.find((r) => r.id === id)?.name ??
      VOID_RELICS.find((r) => r.id === id)?.name ??
      id
    );
  }
  return ENVIRONMENT_MAP[id as EnvironmentId]?.name ?? id;
}
