import { EnvironmentId, StoreRegion } from './types';

export type ProductType = 'consumable' | 'non_consumable';

export interface RegionalPriceTable {
  USD: number;
  INR: number;
  EUR: number;
  GBP: number;
}

export interface PlatformStoreIds {
  /** Google Play Console In-App Product ID (Android app builds) */
  googlePlayProductId: string;
  /** Apple App Store Connect Product ID (iOS app builds) */
  appleProductId: string;
  /** Optional server-side Stripe Price ID env key override (e.g. STRIPE_PRICE_COINS_5K) */
  stripePriceEnvKey?: string;
  /** Optional Razorpay item reference for India web orders */
  razorpayItemRef: string;
}

export interface CatalogProductEntry {
  id: string;
  sku: string;
  name: string;
  subtitle: string;
  description: string;
  category:
    | 'coins'
    | 'notes'
    | 'bundle'
    | 'collectibles'
    | 'worlds'
    | 'hoverboards';
  productType: ProductType;
  badge?: string;
  featured?: boolean;
  /**
   * Configured regional prices per market (authoritative fallback until provider/app-store
   * localized prices are fetched via API/native BillingClient/StoreKit).
   * Prices are NOT dynamically multiplied from USD on the frontend.
   */
  prices: RegionalPriceTable;
  combinedValueUsd?: number;
  platformIds: PlatformStoreIds;
  entitlements: {
    coins?: number;
    rhythmNotes?: number;
    outfitIds?: string[];
    cosmeticIds?: string[];
    hoverboardIds?: string[];
    relicIds?: string[];
    worldIds?: EnvironmentId[];
  };
  contentsSummary: string[];
}

export const PRODUCT_CATALOGUE: CatalogProductEntry[] = [
  // 1. Coin Packages (Consumable)
  {
    id: 'coins_starter_5k',
    sku: 'lahse.coins.5000',
    name: 'Starter Pack',
    subtitle: '5,000 Coins',
    description: 'Starter bundle of 5,000 Coins for characters, upgrades, and outfits.',
    category: 'coins',
    productType: 'consumable',
    prices: { USD: 0.99, INR: 89, EUR: 0.99, GBP: 0.89 },
    platformIds: {
      googlePlayProductId: 'lahse_coins_5000',
      appleProductId: 'com.lahserun.coins.5000',
      stripePriceEnvKey: 'STRIPE_PRICE_COINS_5K',
      razorpayItemRef: 'coins_starter_5k',
    },
    entitlements: { coins: 5000 },
    contentsSummary: ['5,000 Coins delivered instantly after verified payment'],
  },
  {
    id: 'coins_small_15k',
    sku: 'lahse.coins.15000',
    name: 'Small Pack',
    subtitle: '15,000 Coins',
    description: '15,000 Coins to unlock Candy Dreamland, outfits, and upgrades faster.',
    category: 'coins',
    productType: 'consumable',
    prices: { USD: 1.99, INR: 179, EUR: 1.99, GBP: 1.79 },
    platformIds: {
      googlePlayProductId: 'lahse_coins_15000',
      appleProductId: 'com.lahserun.coins.15000',
      stripePriceEnvKey: 'STRIPE_PRICE_COINS_15K',
      razorpayItemRef: 'coins_small_15k',
    },
    entitlements: { coins: 15000 },
    contentsSummary: ['15,000 Coins delivered instantly after verified payment'],
  },
  {
    id: 'coins_medium_40k',
    sku: 'lahse.coins.40000',
    name: 'Medium Pack',
    subtitle: '40,000 Coins',
    description: 'Popular 40,000 Coin stash for unlocking worlds and premium gear.',
    category: 'coins',
    productType: 'consumable',
    badge: 'Popular',
    featured: true,
    prices: { USD: 4.99, INR: 449, EUR: 4.99, GBP: 4.49 },
    platformIds: {
      googlePlayProductId: 'lahse_coins_40000',
      appleProductId: 'com.lahserun.coins.40000',
      stripePriceEnvKey: 'STRIPE_PRICE_COINS_40K',
      razorpayItemRef: 'coins_medium_40k',
    },
    entitlements: { coins: 40000 },
    contentsSummary: ['40,000 Coins delivered instantly after verified payment'],
  },
  {
    id: 'coins_large_100k',
    sku: 'lahse.coins.100000',
    name: 'Large Pack',
    subtitle: '100,000 Coins',
    description: '100,000 Coins for major progression across worlds and characters.',
    category: 'coins',
    productType: 'consumable',
    prices: { USD: 9.99, INR: 899, EUR: 9.99, GBP: 8.99 },
    platformIds: {
      googlePlayProductId: 'lahse_coins_100000',
      appleProductId: 'com.lahserun.coins.100000',
      stripePriceEnvKey: 'STRIPE_PRICE_COINS_100K',
      razorpayItemRef: 'coins_large_100k',
    },
    entitlements: { coins: 100000 },
    contentsSummary: ['100,000 Coins delivered instantly after verified payment'],
  },
  {
    id: 'coins_mega_250k',
    sku: 'lahse.coins.250000',
    name: 'Mega Pack',
    subtitle: '250,000 Coins',
    description: 'Best-value 250,000 Coin vault for dedicated runners.',
    category: 'coins',
    productType: 'consumable',
    badge: 'Best Value',
    prices: { USD: 19.99, INR: 1799, EUR: 19.99, GBP: 17.99 },
    platformIds: {
      googlePlayProductId: 'lahse_coins_250000',
      appleProductId: 'com.lahserun.coins.250000',
      stripePriceEnvKey: 'STRIPE_PRICE_COINS_250K',
      razorpayItemRef: 'coins_mega_250k',
    },
    entitlements: { coins: 250000 },
    contentsSummary: ['250,000 Coins delivered instantly after verified payment'],
  },
  {
    id: 'coins_ultimate_600k',
    sku: 'lahse.coins.600000',
    name: 'Ultimate Pack',
    subtitle: '600,000 Coins',
    description: 'Ultimate 600,000 Coin reserve for collectors and top contenders.',
    category: 'coins',
    productType: 'consumable',
    prices: { USD: 39.99, INR: 3499, EUR: 39.99, GBP: 34.99 },
    platformIds: {
      googlePlayProductId: 'lahse_coins_600000',
      appleProductId: 'com.lahserun.coins.600000',
      stripePriceEnvKey: 'STRIPE_PRICE_COINS_600K',
      razorpayItemRef: 'coins_ultimate_600k',
    },
    entitlements: { coins: 600000 },
    contentsSummary: ['600,000 Coins delivered instantly after verified payment'],
  },

  // 2. Rhythm Note Packages (Consumable)
  {
    id: 'notes_mini_50',
    sku: 'lahse.notes.50',
    name: 'Mini Pack',
    subtitle: '50 Rhythm Notes',
    description: '50 Rhythm Notes for revives and premium outfit unlocks.',
    category: 'notes',
    productType: 'consumable',
    prices: { USD: 0.99, INR: 89, EUR: 0.99, GBP: 0.89 },
    platformIds: {
      googlePlayProductId: 'lahse_notes_50',
      appleProductId: 'com.lahserun.notes.50',
      stripePriceEnvKey: 'STRIPE_PRICE_NOTES_50',
      razorpayItemRef: 'notes_mini_50',
    },
    entitlements: { rhythmNotes: 50 },
    contentsSummary: ['50 Rhythm Notes delivered instantly after verified payment'],
  },
  {
    id: 'notes_small_150',
    sku: 'lahse.notes.150',
    name: 'Small Pack',
    subtitle: '150 Rhythm Notes',
    description: '150 Rhythm Notes for extended runs and exclusive store outfits.',
    category: 'notes',
    productType: 'consumable',
    prices: { USD: 1.99, INR: 179, EUR: 1.99, GBP: 1.79 },
    platformIds: {
      googlePlayProductId: 'lahse_notes_150',
      appleProductId: 'com.lahserun.notes.150',
      stripePriceEnvKey: 'STRIPE_PRICE_NOTES_150',
      razorpayItemRef: 'notes_small_150',
    },
    entitlements: { rhythmNotes: 150 },
    contentsSummary: ['150 Rhythm Notes delivered instantly after verified payment'],
  },
  {
    id: 'notes_medium_400',
    sku: 'lahse.notes.400',
    name: 'Medium Pack',
    subtitle: '400 Rhythm Notes',
    description: 'Popular 400 Rhythm Note bundle for high-tier cosmetics and revives.',
    category: 'notes',
    productType: 'consumable',
    badge: 'Popular',
    prices: { USD: 4.99, INR: 449, EUR: 4.99, GBP: 4.49 },
    platformIds: {
      googlePlayProductId: 'lahse_notes_400',
      appleProductId: 'com.lahserun.notes.400',
      stripePriceEnvKey: 'STRIPE_PRICE_NOTES_400',
      razorpayItemRef: 'notes_medium_400',
    },
    entitlements: { rhythmNotes: 400 },
    contentsSummary: ['400 Rhythm Notes delivered instantly after verified payment'],
  },
  {
    id: 'notes_large_1000',
    sku: 'lahse.notes.1000',
    name: 'Large Pack',
    subtitle: '1,000 Rhythm Notes',
    description: '1,000 Rhythm Notes for complete outfit collections.',
    category: 'notes',
    productType: 'consumable',
    prices: { USD: 9.99, INR: 899, EUR: 9.99, GBP: 8.99 },
    platformIds: {
      googlePlayProductId: 'lahse_notes_1000',
      appleProductId: 'com.lahserun.notes.1000',
      stripePriceEnvKey: 'STRIPE_PRICE_NOTES_1000',
      razorpayItemRef: 'notes_large_1000',
    },
    entitlements: { rhythmNotes: 1000 },
    contentsSummary: ['1,000 Rhythm Notes delivered instantly after verified payment'],
  },
  {
    id: 'notes_ultimate_2500',
    sku: 'lahse.notes.2500',
    name: 'Ultimate Pack',
    subtitle: '2,500 Rhythm Notes',
    description: 'Best-value 2,500 Rhythm Note collection.',
    category: 'notes',
    productType: 'consumable',
    badge: 'Best Value',
    prices: { USD: 19.99, INR: 1799, EUR: 19.99, GBP: 17.99 },
    platformIds: {
      googlePlayProductId: 'lahse_notes_2500',
      appleProductId: 'com.lahserun.notes.2500',
      stripePriceEnvKey: 'STRIPE_PRICE_NOTES_2500',
      razorpayItemRef: 'notes_ultimate_2500',
    },
    entitlements: { rhythmNotes: 2500 },
    contentsSummary: ['2,500 Rhythm Notes delivered instantly after verified payment'],
  },

  // 3. Five Fixed-Content Special Bundles (Non-Consumable)
  {
    id: 'bundle_stardust_collection',
    sku: 'lahse.bundle.stardust',
    name: 'Stardust Collection',
    subtitle: 'Celestial Couture, Accessories & Relics',
    description: 'Fixed Stardust-themed outfits, celestial accessories, relics, and bonus coins.',
    category: 'bundle',
    productType: 'non_consumable',
    badge: 'Curated',
    featured: true,
    prices: { USD: 12.99, INR: 1149, EUR: 12.99, GBP: 10.99 },
    combinedValueUsd: 19.99,
    platformIds: {
      googlePlayProductId: 'lahse_bundle_stardust',
      appleProductId: 'com.lahserun.bundle.stardust',
      stripePriceEnvKey: 'STRIPE_PRICE_BUNDLE_STARDUST',
      razorpayItemRef: 'bundle_stardust_collection',
    },
    entitlements: {
      outfitIds: ['stardust_celestial_elegance', 'stardust_eternal_bloom'],
      cosmeticIds: [
        'cos_acc_star_cape',
        'cos_head_starlight_halo',
        'cos_aura_celestial_mist',
      ],
      relicIds: ['cel_starfall_pendant', 'cel_lunar_crown'],
      coins: 15000,
    },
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
    description: 'Fixed Shadow-themed armor outfits, dark fantasy accessories, relics, and bonus coins.',
    category: 'bundle',
    productType: 'non_consumable',
    badge: 'Curated',
    featured: true,
    prices: { USD: 12.99, INR: 1149, EUR: 12.99, GBP: 10.99 },
    combinedValueUsd: 19.99,
    platformIds: {
      googlePlayProductId: 'lahse_bundle_shadow',
      appleProductId: 'com.lahserun.bundle.shadow',
      stripePriceEnvKey: 'STRIPE_PRICE_BUNDLE_SHADOW',
      razorpayItemRef: 'bundle_shadow_collection',
    },
    entitlements: {
      outfitIds: ['shadow_void_knight', 'shadow_eclipse_hunter'],
      cosmeticIds: [
        'cos_acc_shadow_cloak',
        'cos_aura_void_haze',
        'cos_trail_eclipse_arc',
      ],
      relicIds: ['void_shard', 'void_eclipse_heart'],
      coins: 15000,
    },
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
    description: 'Fixed trio of superpower hoverboards with bonus coins.',
    category: 'bundle',
    productType: 'non_consumable',
    prices: { USD: 14.99, INR: 1299, EUR: 14.99, GBP: 12.99 },
    combinedValueUsd: 24.99,
    platformIds: {
      googlePlayProductId: 'lahse_bundle_hoverboards',
      appleProductId: 'com.lahserun.bundle.hoverboards',
      stripePriceEnvKey: 'STRIPE_PRICE_BUNDLE_HOVERBOARDS',
      razorpayItemRef: 'bundle_hoverboard_collection',
    },
    entitlements: {
      hoverboardIds: ['galaxy_cruiser', 'inferno_x', 'prism_rider'],
      coins: 10000,
    },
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
    description: '100,000 Coins, 500 Rhythm Notes, Legendary Stardust Glider, and three cosmetics.',
    category: 'bundle',
    productType: 'non_consumable',
    badge: 'Top Value',
    featured: true,
    prices: { USD: 24.99, INR: 2199, EUR: 24.99, GBP: 21.99 },
    combinedValueUsd: 42.99,
    platformIds: {
      googlePlayProductId: 'lahse_bundle_ultimate_runner',
      appleProductId: 'com.lahserun.bundle.ultimate_runner',
      stripePriceEnvKey: 'STRIPE_PRICE_BUNDLE_ULTIMATE',
      razorpayItemRef: 'bundle_ultimate_runner',
    },
    entitlements: {
      coins: 100000,
      rhythmNotes: 500,
      hoverboardIds: ['stardust_glider'],
      cosmeticIds: ['cos_head_synth_phones', 'cos_trail_gold_spark', 'cos_aura_cyan_pulse'],
    },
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
    description: 'Unlocks Candy Dreamland, Enchanted Forest, and Ocean Depths with matching cosmetics.',
    category: 'bundle',
    productType: 'non_consumable',
    prices: { USD: 16.99, INR: 1499, EUR: 16.99, GBP: 14.99 },
    combinedValueUsd: 29.99,
    platformIds: {
      googlePlayProductId: 'lahse_bundle_world_explorer',
      appleProductId: 'com.lahserun.bundle.world_explorer',
      stripePriceEnvKey: 'STRIPE_PRICE_BUNDLE_WORLDS',
      razorpayItemRef: 'bundle_world_explorer',
    },
    entitlements: {
      worldIds: ['candy_dreamland', 'enchanted_forest', 'ocean_depths'],
      cosmeticIds: ['cos_acc_holo_scarf', 'cos_feet_neon_kicks'],
      coins: 25000,
    },
    contentsSummary: [
      'World Unlock: Candy Dreamland',
      'World Unlock: Enchanted Forest',
      'World Unlock: Ocean Depths',
      'Cosmetics: Prism Runner Scarf & Velocity High-Tops',
      'Bonus: 25,000 Coins',
    ],
  },

  // 4. Collectible Bundles (Non-Consumable)
  {
    id: 'col_celestial_trio',
    sku: 'lahse.collectibles.celestial_3',
    name: 'Celestial Relic Pack',
    subtitle: '3 Guaranteed Celestial Relics',
    description: 'Guaranteed trio of Celestial Relics toward Stardust’s Eternity.',
    category: 'collectibles',
    productType: 'non_consumable',
    prices: { USD: 9.99, INR: 899, EUR: 9.99, GBP: 8.99 },
    platformIds: {
      googlePlayProductId: 'lahse_collectibles_celestial_3',
      appleProductId: 'com.lahserun.collectibles.celestial3',
      stripePriceEnvKey: 'STRIPE_PRICE_COL_CELESTIAL',
      razorpayItemRef: 'col_celestial_trio',
    },
    entitlements: {
      relicIds: ['cel_stardust_crystal', 'cel_celestial_feather', 'cel_eternal_starlight'],
    },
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
    description: 'Guaranteed trio of Void Relics toward Shadow’s Realm.',
    category: 'collectibles',
    productType: 'non_consumable',
    prices: { USD: 9.99, INR: 899, EUR: 9.99, GBP: 8.99 },
    platformIds: {
      googlePlayProductId: 'lahse_collectibles_void_3',
      appleProductId: 'com.lahserun.collectibles.void3',
      stripePriceEnvKey: 'STRIPE_PRICE_COL_VOID',
      razorpayItemRef: 'col_void_trio',
    },
    entitlements: {
      relicIds: ['void_shadow_crown', 'void_phantom_sigil', 'void_eternal_darkness'],
    },
    contentsSummary: [
      'Shadow Crown (Void Relic)',
      'Phantom Sigil (Void Relic)',
      'Eternal Darkness (Void Relic)',
      'Combine with all 5 Void Relics to unlock Shadow’s Realm.',
    ],
  },

  // 5. Direct World Unlock Packs (Non-Consumable)
  {
    id: 'world_pack_fantasy',
    sku: 'lahse.world.celestial_royal',
    name: 'Grand Fantasy Duo',
    subtitle: 'Celestial Gardens + Royal Nocturne',
    description: 'Permanent unlock for Celestial Gardens and Royal Nocturne.',
    category: 'worlds',
    productType: 'non_consumable',
    prices: { USD: 7.99, INR: 699, EUR: 7.99, GBP: 6.99 },
    combinedValueUsd: 11.99,
    platformIds: {
      googlePlayProductId: 'lahse_world_celestial_royal',
      appleProductId: 'com.lahserun.world.celestialroyal',
      stripePriceEnvKey: 'STRIPE_PRICE_WORLD_FANTASY',
      razorpayItemRef: 'world_pack_fantasy',
    },
    entitlements: {
      worldIds: ['celestial_gardens', 'royal_nocturne'],
    },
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
    description: 'Permanent unlock for Cosmic Frontier and Shadow Realm.',
    category: 'worlds',
    productType: 'non_consumable',
    prices: { USD: 8.99, INR: 799, EUR: 8.99, GBP: 7.99 },
    combinedValueUsd: 12.99,
    platformIds: {
      googlePlayProductId: 'lahse_world_cosmic_shadow',
      appleProductId: 'com.lahserun.world.cosmicshadow',
      stripePriceEnvKey: 'STRIPE_PRICE_WORLD_FRONTIER',
      razorpayItemRef: 'world_pack_frontier',
    },
    entitlements: {
      worldIds: ['cosmic_frontier', 'shadow_realm'],
    },
    contentsSummary: [
      'World Unlock: Cosmic Frontier',
      'World Unlock: Shadow Realm',
    ],
  },

  // 6. Direct Hoverboard Packs (Non-Consumable)
  {
    id: 'board_aurora_single',
    sku: 'lahse.board.aurora_wing',
    name: 'Aurora Wing Pack',
    subtitle: 'Epic Hoverboard + 5,000 Coins',
    description: 'Unlocks Aurora Wing (Epic) with Aurora Flight superpower plus 5,000 Coins.',
    category: 'hoverboards',
    productType: 'non_consumable',
    prices: { USD: 4.99, INR: 449, EUR: 4.99, GBP: 4.49 },
    platformIds: {
      googlePlayProductId: 'lahse_board_aurora_wing',
      appleProductId: 'com.lahserun.board.aurorawing',
      stripePriceEnvKey: 'STRIPE_PRICE_BOARD_AURORA',
      razorpayItemRef: 'board_aurora_single',
    },
    entitlements: {
      hoverboardIds: ['aurora_wing'],
      coins: 5000,
    },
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
    description: 'Unlocks Shadow Reaver (Legendary) with Shadow Eclipse superpower plus 10,000 Coins.',
    category: 'hoverboards',
    productType: 'non_consumable',
    prices: { USD: 7.99, INR: 699, EUR: 7.99, GBP: 6.99 },
    platformIds: {
      googlePlayProductId: 'lahse_board_shadow_reaver',
      appleProductId: 'com.lahserun.board.shadowreaver',
      stripePriceEnvKey: 'STRIPE_PRICE_BOARD_SHADOW',
      razorpayItemRef: 'board_shadow_reaver_single',
    },
    entitlements: {
      hoverboardIds: ['shadow_reaver'],
      coins: 10000,
    },
    contentsSummary: [
      'Shadow Reaver (Legendary) — Superpower: Shadow Eclipse (5s · 40s CD)',
      'Bonus: 10,000 Coins',
    ],
  },
];

export const PRODUCT_CATALOGUE_MAP: Record<string, CatalogProductEntry> =
  Object.fromEntries(PRODUCT_CATALOGUE.map((p) => [p.id, p]));

export function getCatalogProductByPlatformId(
  platform: 'google_play' | 'apple_storekit',
  storeProductId: string,
): CatalogProductEntry | undefined {
  return PRODUCT_CATALOGUE.find((p) =>
    platform === 'google_play'
      ? p.platformIds.googlePlayProductId === storeProductId
      : p.platformIds.appleProductId === storeProductId,
  );
}

/**
 * Converts a configured regional price into exact provider minor units
 * (paise for INR, cents/pence for USD/EUR/GBP).
 */
export function getAuthoritativeAmountMinor(
  product: CatalogProductEntry,
  region: StoreRegion,
): number {
  return Math.round(product.prices[region] * 100);
}
