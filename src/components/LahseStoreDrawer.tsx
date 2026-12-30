import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Coins,
  CreditCard,
  Crown,
  Gift,
  Globe,
  History,
  Lock,
  Moon,
  Music2,
  Package,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  CHARACTERS,
  ENVIRONMENTS,
  RARITY_COLORS,
} from '../game/catalog';
import {
  CELESTIAL_RELICS,
  COSMETIC_CATEGORY_LABELS,
  COSMETIC_MAP,
  VOID_RELICS,
} from '../game/collectibles';
import { HOVERBOARD_MAP, HOVERBOARDS } from '../game/hoverboards';
import {
  CHARACTER_OUTFITS,
  getEquippedOutfit,
  getOutfitsForCharacter,
  OUTFIT_MAP,
} from '../game/outfits';
import {
  getPaymentAvailability,
  PaymentAvailability,
  requestRealMoneyCheckout,
  restoreVerifiedPurchases,
} from '../game/paymentService';
import {
  COIN_PACKAGES,
  COLLECTIBLE_BUNDLES,
  FEATURED_OFFERS,
  formatLocalPrice,
  formatUsdValue,
  getGenuineSavingsPercent,
  HOVERBOARD_OFFERS,
  RealMoneyProduct,
  REGION_META,
  RHYTHM_NOTE_PACKAGES,
  SPECIAL_BUNDLES,
  WORLD_UNLOCK_OFFERS,
} from '../game/storeCatalog';
import {
  CharacterConfig,
  CharacterOutfit,
  EnvironmentConfig,
  PaymentStatus,
  PurchaseRecord,
  SaveData,
  StoreRegion,
} from '../game/types';
import { CharacterPreview3D } from './CharacterPreview3D';
import { HoverboardPreview3D } from './HoverboardPreview3D';

export type StoreSection =
  | 'featured'
  | 'coins'
  | 'notes'
  | 'characters'
  | 'outfits'
  | 'hoverboards'
  | 'worlds'
  | 'collectibles'
  | 'bundles'
  | 'history';

type OutfitSubTab = 'all' | 'wardrobe' | 'stardust' | 'shadow' | 'owned';

interface Props {
  save: SaveData;
  initialCharacterId?: string | null;
  onPurchaseOutfit: (
    outfitId: string,
    currency: 'coins' | 'notes',
  ) => { ok: boolean; reason?: string };
  onEquipOutfit: (characterId: string, outfitId: string | null) => void;
  onSelectChar: (char: CharacterConfig) => void;
  onUnlockChar: (char: CharacterConfig) => void;
  onEquipHoverboard: (boardId: string | null) => void;
  onSelectWorld: (env: EnvironmentConfig) => void;
  onUnlockWorld: (env: EnvironmentConfig) => void;
  onChangeRegion: (region: StoreRegion) => void;
  onLogPurchaseRecord: (record: PurchaseRecord) => void;
  onOpenRewards: () => void;
  onOpenCollection: () => void;
  onClose: () => void;
}

const SILHOUETTE_LABELS: Record<CharacterOutfit['silhouette'], string> = {
  streetwear: 'Streetwear',
  cyber_jacket: 'Cyber Jacket',
  trench: 'Long Trench',
  royal_gown: 'Royal Gown',
  armor: 'Plate Armor',
  tactical: 'Tactical Rig',
  floral_dress: 'Floral Dress',
  ceremonial_robe: 'Ceremonial Robe',
  stage_coat: 'Stage Coat',
  imperial_cloak: 'Imperial Cloak',
};

const MATERIAL_LABELS: Record<CharacterOutfit['materialStyle'], string> = {
  matte: 'Matte Weave',
  silk: 'Silk Sheen',
  metallic: 'Brushed Metal',
  obsidian: 'Obsidian',
  pearlescent: 'Pearlescent',
  velvet: 'Deep Velvet',
};

const STATUS_BADGE: Record<
  PaymentStatus,
  { label: string; className: string }
> = {
  verified: {
    label: 'Verified',
    className: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
  },
  pending: {
    label: 'Pending',
    className: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
  },
  failed: {
    label: 'Failed',
    className: 'bg-rose-500/20 text-rose-200 border-rose-400/40',
  },
  cancelled: {
    label: 'Cancelled',
    className: 'bg-slate-500/20 text-slate-300 border-slate-400/35',
  },
  refunded: {
    label: 'Refunded',
    className: 'bg-sky-500/20 text-sky-200 border-sky-400/35',
  },
  not_configured: {
    label: 'Setup Required',
    className: 'bg-amber-500/15 text-amber-200 border-amber-400/35',
  },
};

const NAV_SECTIONS: { id: StoreSection; label: string; icon?: typeof Sparkles }[] = [
  { id: 'featured', label: 'Featured Offers', icon: Sparkles },
  { id: 'coins', label: 'Coins', icon: Coins },
  { id: 'notes', label: 'Rhythm Notes', icon: Music2 },
  { id: 'characters', label: 'Characters', icon: Users },
  { id: 'outfits', label: 'Character Outfits', icon: Crown },
  { id: 'hoverboards', label: 'Hoverboards', icon: Zap },
  { id: 'worlds', label: 'World Unlocks', icon: Globe },
  { id: 'collectibles', label: 'Collectible Bundles', icon: Gift },
  { id: 'bundles', label: 'Special Bundles', icon: Package },
];

export function LahseStoreDrawer({
  save,
  initialCharacterId,
  onPurchaseOutfit,
  onEquipOutfit,
  onSelectChar,
  onUnlockChar,
  onEquipHoverboard,
  onSelectWorld,
  onUnlockWorld,
  onChangeRegion,
  onLogPurchaseRecord,
  onOpenRewards,
  onOpenCollection,
  onClose,
}: Props) {
  const [section, setSection] = useState<StoreSection>(
    initialCharacterId ? 'outfits' : 'featured',
  );
  const [outfitSubTab, setOutfitSubTab] = useState<OutfitSubTab>(
    initialCharacterId === 'stardust'
      ? 'stardust'
      : initialCharacterId === 'shadow'
        ? 'shadow'
        : initialCharacterId
          ? 'wardrobe'
          : 'all',
  );
  const [focusCharId, setFocusCharId] = useState<string>(
    initialCharacterId ?? save.selectedCharacterId,
  );
  const [previewOutfitId, setPreviewOutfitId] = useState<string | null>(() => {
    const startChar = initialCharacterId ?? save.selectedCharacterId;
    return save.equippedOutfits[startChar] ?? null;
  });
  const [previewBoardId, setPreviewBoardId] = useState<string>(
    save.equippedHoverboardId ?? 'stardust_glider',
  );
  const [pendingOutfitConfirm, setPendingOutfitConfirm] = useState<{
    outfitId: string;
    currency: 'coins' | 'notes';
  } | null>(null);
  const [selectedRealMoneyProduct, setSelectedRealMoneyProduct] =
    useState<RealMoneyProduct | null>(null);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [restoreBusy, setRestoreBusy] = useState(false);
  const [paymentAvail, setPaymentAvail] = useState<PaymentAvailability>({
    liveEnabled: false,
    provider: 'unconfigured',
    statusLabel: 'Checkout Setup Required',
    setupNotice:
      'Real-money purchases are safely disabled until a payment provider (Stripe or Razorpay) and server-side receipt verification are configured.',
  });
  const [feedback, setFeedback] = useState<{
    kind: 'ok' | 'err' | 'info';
    text: string;
  } | null>(null);

  const region: StoreRegion = save.preferredRegion ?? 'USD';

  useEffect(() => {
    let active = true;
    void getPaymentAvailability().then((status) => {
      if (active) setPaymentAvail(status);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 4200);
    return () => window.clearTimeout(t);
  }, [feedback]);

  const focusChar: CharacterConfig = useMemo(
    () =>
      CHARACTERS.find((c) => c.id === focusCharId) ??
      CHARACTERS.find((c) => c.id === save.selectedCharacterId) ??
      CHARACTERS[0],
    [focusCharId, save.selectedCharacterId],
  );

  const previewOutfit: CharacterOutfit | null = useMemo(() => {
    if (!previewOutfitId) return null;
    const found = OUTFIT_MAP[previewOutfitId];
    if (!found || found.characterId !== focusChar.id) return null;
    return found;
  }, [previewOutfitId, focusChar.id]);

  const focusCharOutfits = useMemo(
    () => getOutfitsForCharacter(focusChar.id),
    [focusChar.id],
  );

  const stardustChar = useMemo(
    () => CHARACTERS.find((c) => c.id === 'stardust') ?? CHARACTERS[0],
    [],
  );
  const shadowChar = useMemo(
    () => CHARACTERS.find((c) => c.id === 'shadow') ?? CHARACTERS[0],
    [],
  );
  const stardustOutfits = useMemo(() => getOutfitsForCharacter('stardust'), []);
  const shadowOutfits = useMemo(() => getOutfitsForCharacter('shadow'), []);

  const ownedOutfits = useMemo(
    () =>
      save.unlockedOutfits
        .map((id) => OUTFIT_MAP[id])
        .filter((o): o is CharacterOutfit => Boolean(o)),
    [save.unlockedOutfits],
  );
  const ownedCosmeticItems = useMemo(
    () =>
      save.unlockedCosmetics
        .map((id) => COSMETIC_MAP[id])
        .filter((c): c is NonNullable<typeof c> => Boolean(c)),
    [save.unlockedCosmetics],
  );

  const previewBoard = useMemo(
    () => HOVERBOARD_MAP[previewBoardId] ?? HOVERBOARDS[0],
    [previewBoardId],
  );

  const switchSection = (next: StoreSection) => {
    setSection(next);
    setPendingOutfitConfirm(null);
    setSelectedRealMoneyProduct(null);
  };

  const switchOutfitSubTab = (next: OutfitSubTab) => {
    setOutfitSubTab(next);
    setPendingOutfitConfirm(null);
    if (next === 'stardust') {
      setFocusCharId('stardust');
      setPreviewOutfitId(
        save.equippedOutfits.stardust ?? stardustOutfits[0]?.id ?? null,
      );
    } else if (next === 'shadow') {
      setFocusCharId('shadow');
      setPreviewOutfitId(
        save.equippedOutfits.shadow ?? shadowOutfits[0]?.id ?? null,
      );
    } else if (next === 'owned' && ownedOutfits[0]) {
      setFocusCharId(ownedOutfits[0].characterId);
      setPreviewOutfitId(ownedOutfits[0].id);
    }
  };

  const selectCharacterToInspect = (charId: string) => {
    setFocusCharId(charId);
    setPendingOutfitConfirm(null);
    setPreviewOutfitId(save.equippedOutfits[charId] ?? null);
    if (outfitSubTab === 'all') {
      setOutfitSubTab(
        charId === 'stardust'
          ? 'stardust'
          : charId === 'shadow'
            ? 'shadow'
            : 'wardrobe',
      );
    }
  };

  const selectOutfitToPreview = (outfit: CharacterOutfit | null, charId?: string) => {
    setPendingOutfitConfirm(null);
    if (charId && charId !== focusCharId) {
      setFocusCharId(charId);
    }
    setPreviewOutfitId(outfit ? outfit.id : null);
  };

  const executeOutfitPurchase = (
    outfit: CharacterOutfit,
    currency: 'coins' | 'notes',
  ) => {
    const res = onPurchaseOutfit(outfit.id, currency);
    setPendingOutfitConfirm(null);
    if (res.ok) {
      setFeedback({
        kind: 'ok',
        text: `${outfit.name} unlocked & equipped on ${focusChar.name}!`,
      });
    } else {
      setFeedback({
        kind: 'err',
        text: res.reason ?? 'Could not complete purchase.',
      });
    }
  };

  const handleConfirmRealMoneyCheckout = async () => {
    if (!selectedRealMoneyProduct || checkoutBusy) return;
    setCheckoutBusy(true);
    try {
      const result = await requestRealMoneyCheckout(selectedRealMoneyProduct, region);
      onLogPurchaseRecord(result.record);
      setSelectedRealMoneyProduct(null);
      setFeedback({
        kind: result.status === 'verified' ? 'ok' : result.status === 'pending' ? 'info' : 'err',
        text: result.message,
      });
    } finally {
      setCheckoutBusy(false);
    }
  };

  const handleRestorePurchases = async () => {
    if (restoreBusy) return;
    setRestoreBusy(true);
    try {
      const res = await restoreVerifiedPurchases();
      setFeedback({
        kind: res.ok ? 'ok' : 'info',
        text: res.message,
      });
    } finally {
      setRestoreBusy(false);
    }
  };

  const charOwned = save.unlockedCharacters.includes(focusChar.id);
  const activeEquipped = getEquippedOutfit(save, focusChar.id);
  const isPreviewOwned =
    previewOutfit === null || save.unlockedOutfits.includes(previewOutfit.id);
  const isPreviewEquipped =
    previewOutfit === null
      ? activeEquipped === null
      : activeEquipped?.id === previewOutfit.id;
  const canAffordCoins =
    previewOutfit !== null &&
    !previewOutfit.isExclusive &&
    save.coins >= (previewOutfit.coinPrice ?? Infinity);
  const canAffordNotes =
    previewOutfit !== null &&
    !previewOutfit.isExclusive &&
    save.rhythmNotes >= (previewOutfit.notePrice ?? Infinity);

  const celestialOwnedCount = CELESTIAL_RELICS.filter((r) =>
    save.unlockedRelics.includes(r.id),
  ).length;
  const voidOwnedCount = VOID_RELICS.filter((r) =>
    save.unlockedRelics.includes(r.id),
  ).length;

  const renderOutfitCard = (outfit: CharacterOutfit, showCharName = false) => {
    const owned = save.unlockedOutfits.includes(outfit.id);
    const equipped = save.equippedOutfits[outfit.characterId] === outfit.id;
    const selected = previewOutfit?.id === outfit.id;
    const owner = CHARACTERS.find((c) => c.id === outfit.characterId);
    const rarityCol = RARITY_COLORS[outfit.rarity];

    return (
      <button
        key={outfit.id}
        type="button"
        onClick={() => selectOutfitToPreview(outfit, outfit.characterId)}
        className={`text-left p-3 rounded-xl border transition-colors cursor-pointer touch-manipulation flex flex-col gap-2 ${
          selected
            ? outfit.isExclusive
              ? 'bg-white/12 border-amber-300/80'
              : 'bg-white/10 border-cyan-300/75'
            : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06]'
        }`}
      >
        <div className="flex items-start gap-2.5">
          <div
            className="w-11 h-11 rounded-lg shrink-0 border border-white/25 relative overflow-hidden"
            style={{
              background: `linear-gradient(135deg, ${outfit.primaryColor} 0%, ${outfit.secondaryColor} 58%, ${outfit.accentColor} 100%)`,
            }}
          >
            {outfit.isExclusive && (
              <Crown className="w-3.5 h-3.5 text-amber-200 drop-shadow absolute top-1 right-1" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="font-display text-sm font-bold text-white truncate">
                {outfit.name}
              </span>
              {equipped ? (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/35 shrink-0">
                  Equipped
                </span>
              ) : owned ? (
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/10 text-slate-200 shrink-0">
                  Owned
                </span>
              ) : outfit.isExclusive ? (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/40 shrink-0">
                  Box Only
                </span>
              ) : (
                <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] mt-0.5 flex-wrap">
              <span className="font-semibold" style={{ color: rarityCol }}>
                {outfit.rarity}
              </span>
              <span className="text-white/20">·</span>
              <span className="text-slate-400">
                {SILHOUETTE_LABELS[outfit.silhouette]}
              </span>
              {showCharName && owner && (
                <>
                  <span className="text-white/20">·</span>
                  <span className="text-slate-300">{owner.name}</span>
                </>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums pt-1 border-t border-white/[0.06]">
          {owned ? (
            <span className="text-emerald-300 font-medium inline-flex items-center gap-1">
              <Check className="w-3 h-3" />
              {equipped ? 'Currently worn' : 'Tap to preview / equip'}
            </span>
          ) : outfit.isExclusive ? (
            <span className="text-amber-200/90 inline-flex items-center gap-1">
              <Gift className="w-3 h-3 shrink-0" />
              Mystery Box Exclusive
            </span>
          ) : (
            <div className="flex items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  save.coins >= (outfit.coinPrice ?? 0)
                    ? 'text-amber-300'
                    : 'text-slate-400'
                }`}
              >
                <Coins className="w-3 h-3" />
                {outfit.coinPrice?.toLocaleString()}
              </span>
              <span className="text-white/20">or</span>
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  save.rhythmNotes >= (outfit.notePrice ?? 0)
                    ? 'text-cyan-300'
                    : 'text-slate-400'
                }`}
              >
                <Music2 className="w-3 h-3" />
                {outfit.notePrice}
              </span>
            </div>
          )}
        </div>
      </button>
    );
  };

  const renderRealMoneyCard = (product: RealMoneyProduct, wide = false) => {
    const savingsPct = getGenuineSavingsPercent(product);
    const localPrice = formatLocalPrice(product, region);

    return (
      <div
        key={product.id}
        className={`rounded-2xl border border-white/12 bg-white/[0.035] overflow-hidden flex flex-col ${
          wide ? 'sm:flex-row' : ''
        }`}
      >
        <div
          className={`p-4 flex flex-col justify-between gap-2 relative ${
            wide ? 'sm:w-52 shrink-0' : 'min-h-[96px]'
          }`}
          style={{
            background: `linear-gradient(135deg, ${product.accentFrom}38 0%, ${product.accentTo}26 100%)`,
          }}
        >
          <div className="flex items-start justify-between gap-2">
            {product.badge ? (
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-white/15 border border-white/25 text-white">
                {product.badge}
              </span>
            ) : (
              <span className="text-[10px] font-semibold uppercase tracking-wider text-white/75">
                {product.category === 'coins'
                  ? 'Coin Pack'
                  : product.category === 'notes'
                    ? 'Rhythm Notes'
                    : product.category === 'bundle'
                      ? 'Fixed Bundle'
                      : product.category === 'collectibles'
                        ? 'Relic Pack'
                        : product.category === 'worlds'
                          ? 'World Unlock'
                          : 'Hoverboard Pack'}
              </span>
            )}
            {savingsPct !== null && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/45 text-emerald-200 tabular-nums">
                Save {savingsPct}%
              </span>
            )}
          </div>
          <div>
            <h4 className="font-display text-base font-bold text-white leading-tight">
              {product.name}
            </h4>
            <p className="text-xs text-slate-200/90 mt-0.5">{product.subtitle}</p>
          </div>
        </div>

        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
          <ul className="space-y-1 text-xs text-slate-300">
            {product.contentsSummary.map((line, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0 mt-0.5" />
                <span>{line}</span>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.08]">
            <div className="tabular-nums">
              <div className="text-base font-bold text-white">{localPrice}</div>
              {product.combinedValueUsd && savingsPct !== null && (
                <div className="text-[10px] text-slate-400 line-through">
                  Value {formatUsdValue(product.combinedValueUsd)} USD
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSelectedRealMoneyProduct(product)}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 text-slate-950 text-xs font-extrabold tracking-wide inline-flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation"
            >
              <CreditCard className="w-3.5 h-3.5 shrink-0" />
              BUY WITH REAL MONEY
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderPaymentStatusBanner = () => (
    <div
      className={`rounded-xl px-3.5 py-2.5 border flex items-start gap-2.5 text-xs ${
        paymentAvail.liveEnabled
          ? 'bg-emerald-500/10 border-emerald-400/35 text-emerald-100'
          : 'bg-amber-500/10 border-amber-400/35 text-amber-100'
      }`}
    >
      {paymentAvail.liveEnabled ? (
        <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
      ) : (
        <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
      )}
      <div className="leading-relaxed">
        <span className="font-bold">{paymentAvail.statusLabel}: </span>
        <span className="opacity-90">{paymentAvail.setupNotice}</span>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-4 bg-black/72">
      <div className="hud-panel w-full max-w-6xl max-h-[92vh] rounded-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 sm:px-6 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400/25 via-violet-500/25 to-cyan-400/25 border border-white/15 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-4.5 h-4.5 text-amber-200" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-white leading-tight">
                LAHSE Store
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Coins, Rhythm Notes, Fixed Bundles &amp; {CHARACTER_OUTFITS.length} Outfits
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Region / Currency Selector */}
            <label className="sr-only" htmlFor="store-region-select">
              Select display currency region
            </label>
            <select
              id="store-region-select"
              value={region}
              onChange={(e) => onChangeRegion(e.target.value as StoreRegion)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-white/15 text-xs font-semibold text-slate-100 cursor-pointer touch-manipulation"
            >
              {(Object.keys(REGION_META) as StoreRegion[]).map((r) => (
                <option key={r} value={r}>
                  {REGION_META[r].label}
                </option>
              ))}
            </select>

            <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/12 border border-amber-400/35 text-amber-200 text-xs font-semibold tabular-nums">
              <Coins className="w-3.5 h-3.5" />
              {save.coins.toLocaleString()}
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-cyan-500/12 border border-cyan-400/35 text-cyan-200 text-xs font-semibold tabular-nums">
              <Music2 className="w-3.5 h-3.5" />
              {save.rhythmNotes.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={() => switchSection('history')}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer touch-manipulation transition-colors ${
                section === 'history'
                  ? 'bg-white text-slate-950 border-white'
                  : 'bg-white/[0.05] border-white/12 text-slate-200 hover:bg-white/10'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">History</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close LAHSE Store"
              className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer touch-manipulation"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 9 Store Navigation Sections */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-white/10 bg-black/25 flex items-center gap-1.5 overflow-x-auto hud-scroll-x">
          {NAV_SECTIONS.map((nav) => {
            const Icon = nav.icon;
            const active = section === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => switchSection(nav.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer touch-manipulation whitespace-nowrap inline-flex items-center gap-1.5 ${
                  active
                    ? 'bg-white text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
                {nav.label}
              </button>
            );
          })}
        </div>

        {/* Global Feedback Toast */}
        {feedback && (
          <div
            className={`mx-4 sm:mx-6 mt-3 rounded-xl px-3.5 py-2 text-xs font-medium border flex items-center justify-between gap-2 ${
              feedback.kind === 'ok'
                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                : feedback.kind === 'info'
                  ? 'bg-sky-500/15 border-sky-400/40 text-sky-100'
                  : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-current opacity-75 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Main Content Area */}
        {section === 'outfits' ? (
          <div className="flex-1 overflow-hidden grid md:grid-cols-12">
            {/* Left: Live 3D Outfit Studio Preview & Single-Currency Purchase Console */}
            <div className="md:col-span-5 p-4 sm:p-5 border-b md:border-b-0 md:border-r border-white/10 flex flex-col gap-3 overflow-y-auto hud-scroll">
              <CharacterPreview3D character={focusChar} outfit={previewOutfit} tall />

              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-slate-400">
                      {focusChar.name}
                      {previewOutfit ? ` · ${focusChar.name} Only` : ' · Original Look'}
                    </div>
                    <h3 className="font-display text-lg font-bold text-white leading-snug truncate">
                      {previewOutfit ? previewOutfit.name : `${focusChar.name} Original`}
                    </h3>
                  </div>
                  <span
                    className="text-xs font-bold shrink-0 pt-0.5"
                    style={{
                      color: previewOutfit
                        ? RARITY_COLORS[previewOutfit.rarity]
                        : RARITY_COLORS[focusChar.rarity],
                    }}
                  >
                    {previewOutfit ? previewOutfit.rarity : 'Original'}
                  </span>
                </div>

                {previewOutfit ? (
                  <>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-300">
                      <span className="px-2 py-0.5 rounded bg-white/[0.06] border border-white/10">
                        {SILHOUETTE_LABELS[previewOutfit.silhouette]}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white/[0.06] border border-white/10">
                        {MATERIAL_LABELS[previewOutfit.materialStyle]}
                      </span>
                      {previewOutfit.isExclusive && (
                        <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 font-semibold inline-flex items-center gap-1">
                          <Crown className="w-3 h-3" />
                          Exclusive
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed pt-0.5">
                      {previewOutfit.description}
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {focusChar.description}
                  </p>
                )}

                {!charOwned && (
                  <div className="text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-400/30 rounded-lg px-2.5 py-1.5">
                    You can preview and collect outfits for {focusChar.name} now — unlock {focusChar.name} in Characters to run in this look.
                  </div>
                )}
              </div>

              <div className="mt-auto pt-1 space-y-2">
                {isPreviewOwned ? (
                  <button
                    type="button"
                    onClick={() => {
                      onEquipOutfit(
                        focusChar.id,
                        previewOutfit ? previewOutfit.id : null,
                      );
                      setFeedback({
                        kind: 'ok',
                        text: previewOutfit
                          ? `Equipped ${previewOutfit.name} on ${focusChar.name}.`
                          : `Switched ${focusChar.name} back to Original Outfit.`,
                      });
                    }}
                    disabled={isPreviewEquipped}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors touch-manipulation ${
                      isPreviewEquipped
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 cursor-default'
                        : 'bg-white text-slate-950 hover:bg-slate-200 cursor-pointer'
                    }`}
                  >
                    {isPreviewEquipped && <Check className="w-3.5 h-3.5" />}
                    {isPreviewEquipped
                      ? 'Equipped'
                      : previewOutfit
                        ? `Equip ${previewOutfit.name}`
                        : 'Equip Original Outfit'}
                  </button>
                ) : previewOutfit?.isExclusive ? (
                  <div className="space-y-2">
                    <div className="rounded-xl p-2.5 bg-amber-500/10 border border-amber-400/35 text-xs text-amber-100 leading-snug">
                      <div className="font-semibold flex items-center gap-1.5">
                        <Gift className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        Mystery Box Exclusive
                      </div>
                      <p className="text-[11px] text-amber-100/80 mt-0.5">
                        Earn {previewOutfit.name} through Mystery Boxes. Duplicates convert into bonus coins.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenRewards}
                      className="w-full py-2.5 px-4 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer touch-manipulation"
                    >
                      <Gift className="w-3.5 h-3.5" />
                      Open Mystery Boxes ({save.mysteryBoxes} ready)
                    </button>
                  </div>
                ) : pendingOutfitConfirm &&
                  previewOutfit &&
                  pendingOutfitConfirm.outfitId === previewOutfit.id ? (
                  <div className="rounded-xl p-3 bg-white/[0.06] border border-white/20 space-y-2.5">
                    <div className="text-xs text-white font-semibold">
                      Confirm single-currency purchase
                    </div>
                    <div className="text-[11px] text-slate-300 tabular-nums leading-snug">
                      {pendingOutfitConfirm.currency === 'coins' ? (
                        <>
                          Buy with{' '}
                          <span className="text-amber-300 font-bold">
                            {previewOutfit.coinPrice?.toLocaleString()} Coins
                          </span>{' '}
                          only. Balance: {save.coins.toLocaleString()} →{' '}
                          <span className="text-white font-semibold">
                            {(save.coins - (previewOutfit.coinPrice ?? 0)).toLocaleString()}
                          </span>
                          .
                        </>
                      ) : (
                        <>
                          Buy with{' '}
                          <span className="text-cyan-300 font-bold">
                            {previewOutfit.notePrice} Rhythm Notes
                          </span>{' '}
                          only. Balance: {save.rhythmNotes} →{' '}
                          <span className="text-white font-semibold">
                            {save.rhythmNotes - (previewOutfit.notePrice ?? 0)}
                          </span>
                          .
                        </>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPendingOutfitConfirm(null)}
                        className="py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-slate-200 cursor-pointer touch-manipulation"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          executeOutfitPurchase(
                            previewOutfit,
                            pendingOutfitConfirm.currency,
                          )
                        }
                        className={`py-2 rounded-lg text-xs font-bold text-slate-950 cursor-pointer touch-manipulation ${
                          pendingOutfitConfirm.currency === 'coins'
                            ? 'bg-amber-400 hover:bg-amber-300'
                            : 'bg-cyan-400 hover:bg-cyan-300'
                        }`}
                      >
                        Confirm Buy
                      </button>
                    </div>
                  </div>
                ) : (
                  previewOutfit && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={!canAffordCoins}
                        onClick={() =>
                          setPendingOutfitConfirm({
                            outfitId: previewOutfit.id,
                            currency: 'coins',
                          })
                        }
                        className="py-2.5 px-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer touch-manipulation disabled:opacity-40 disabled:cursor-not-allowed tabular-nums"
                      >
                        <Coins className="w-3.5 h-3.5 shrink-0" />
                        Buy with Coins ({previewOutfit.coinPrice?.toLocaleString()})
                      </button>
                      <button
                        type="button"
                        disabled={!canAffordNotes}
                        onClick={() =>
                          setPendingOutfitConfirm({
                            outfitId: previewOutfit.id,
                            currency: 'notes',
                          })
                        }
                        className="py-2.5 px-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer touch-manipulation disabled:opacity-40 disabled:cursor-not-allowed tabular-nums"
                      >
                        <Music2 className="w-3.5 h-3.5 shrink-0" />
                        Buy with Notes ({previewOutfit.notePrice})
                      </button>
                    </div>
                  )
                )}
              </div>
            </div>

            {/* Right: Outfit Sub-Tabs & Grid */}
            <div className="md:col-span-7 p-4 sm:p-5 overflow-y-auto hud-scroll space-y-4">
              <div className="flex items-center gap-1.5 overflow-x-auto hud-scroll-x pb-1">
                {(
                  [
                    { id: 'all', label: 'All Characters' },
                    { id: 'wardrobe', label: `${focusChar.name}'s Wardrobe` },
                    { id: 'stardust', label: 'Stardust' },
                    { id: 'shadow', label: 'Shadow' },
                    {
                      id: 'owned',
                      label: `Owned (${ownedOutfits.length + ownedCosmeticItems.length})`,
                    },
                  ] as { id: OutfitSubTab; label: string }[]
                ).map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => switchOutfitSubTab(sub.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer touch-manipulation border transition-colors ${
                      outfitSubTab === sub.id
                        ? 'bg-cyan-300 text-slate-950 border-cyan-300'
                        : 'bg-white/[0.04] text-slate-300 border-white/10 hover:bg-white/[0.08]'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>

              {outfitSubTab === 'all' && (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {CHARACTERS.map((ch) => {
                    const outfits = getOutfitsForCharacter(ch.id);
                    const ownedCount = outfits.filter((o) =>
                      save.unlockedOutfits.includes(o.id),
                    ).length;
                    const unlocked = save.unlockedCharacters.includes(ch.id);
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => selectCharacterToInspect(ch.id)}
                        className={`text-left p-3 rounded-xl border transition-colors cursor-pointer touch-manipulation flex items-center gap-3 ${
                          ch.id === 'stardust'
                            ? 'bg-amber-400/[0.06] border-amber-300/35 hover:bg-amber-400/[0.12]'
                            : ch.id === 'shadow'
                              ? 'bg-violet-500/[0.08] border-violet-400/35 hover:bg-violet-500/[0.14]'
                              : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.07]'
                        }`}
                      >
                        <div
                          className="w-10 h-10 rounded-lg shrink-0 border border-white/20"
                          style={{
                            background: `linear-gradient(135deg, ${ch.primaryColor}, ${ch.accentColor})`,
                          }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-display text-sm font-bold text-white truncate">
                              {ch.name}
                            </span>
                            {!unlocked && (
                              <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                            {ownedCount}/{outfits.length} outfits owned
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {outfitSubTab === 'wardrobe' && (
                <>
                  <div className="flex items-center gap-1.5 overflow-x-auto hud-scroll-x pb-1">
                    {CHARACTERS.map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => selectCharacterToInspect(ch.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer border ${
                          ch.id === focusChar.id
                            ? 'bg-white text-slate-950 border-white'
                            : 'bg-white/[0.03] text-slate-300 border-white/10 hover:bg-white/[0.08]'
                        }`}
                      >
                        {ch.name}
                      </button>
                    ))}
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => selectOutfitToPreview(null, focusChar.id)}
                      className={`text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-center gap-2.5 ${
                        previewOutfit === null
                          ? 'bg-white/10 border-cyan-300/75'
                          : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06]'
                      }`}
                    >
                      <div
                        className="w-11 h-11 rounded-lg shrink-0 border border-white/25"
                        style={{
                          background: `linear-gradient(135deg, ${focusChar.primaryColor}, ${focusChar.accentColor})`,
                        }}
                      />
                      <div>
                        <div className="font-display text-sm font-bold text-white">
                          Original Outfit
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Included Default
                        </div>
                      </div>
                    </button>
                    {focusCharOutfits.map((o) => renderOutfitCard(o))}
                  </div>
                </>
              )}

              {outfitSubTab === 'stardust' && (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-gradient-to-r from-amber-200/12 via-fuchsia-200/10 to-white/[0.04] border border-amber-200/30 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-200 shrink-0" />
                    <div className="text-xs text-amber-100">
                      <span className="font-bold">{stardustChar.name} Wardrobe</span> — 3 buyable outfits + 3 Mystery Box exclusives.
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {stardustOutfits.map((o) => renderOutfitCard(o))}
                  </div>
                </div>
              )}

              {outfitSubTab === 'shadow' && (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-gradient-to-r from-violet-950/60 via-zinc-900/70 to-red-950/30 border border-violet-400/35 flex items-center gap-2">
                    <Moon className="w-4 h-4 text-violet-300 shrink-0" />
                    <div className="text-xs text-violet-100">
                      <span className="font-bold">{shadowChar.name} Wardrobe</span> — 3 buyable outfits + 3 Mystery Box exclusives.
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {shadowOutfits.map((o) => renderOutfitCard(o))}
                  </div>
                </div>
              )}

              {outfitSubTab === 'owned' && (
                <div className="space-y-3">
                  {ownedOutfits.length === 0 ? (
                    <div className="p-6 rounded-xl border border-dashed border-white/15 text-center text-xs text-slate-400">
                      No purchased outfits yet. Preview any character to unlock your first look.
                    </div>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {ownedOutfits.map((o) => renderOutfitCard(o, true))}
                    </div>
                  )}
                  {ownedCosmeticItems.length > 0 && (
                    <div className="grid sm:grid-cols-2 gap-2 pt-1">
                      {ownedCosmeticItems.map((item) => (
                        <div
                          key={item.id}
                          className="p-2.5 rounded-xl bg-white/[0.03] border border-white/10 flex items-center gap-2.5"
                        >
                          <div
                            className="w-8 h-8 rounded-lg shrink-0 border border-white/20"
                            style={{
                              background: `linear-gradient(135deg, ${item.primaryColor}, ${item.accentColor})`,
                            }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {item.name}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {COSMETIC_CATEGORY_LABELS[item.category]} · {item.rarity}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto hud-scroll p-4 sm:p-6 space-y-5">
            {/* FEATURED OFFERS */}
            {section === 'featured' && (
              <>
                {renderPaymentStatusBanner()}
                <div className="rounded-2xl p-5 sm:p-6 border border-amber-300/35 bg-gradient-to-r from-violet-900/50 via-fuchsia-900/35 to-amber-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5 max-w-xl">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-200">
                      <Sparkles className="w-3.5 h-3.5" />
                      Featured Store Showcase
                    </div>
                    <h3 className="font-display text-2xl font-bold text-white leading-tight">
                      Ultimate Runner Bundle
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed">
                      100,000 Coins, 500 Rhythm Notes, the Legendary Stardust Glider hoverboard, and three premium cosmetics — every item disclosed upfront, zero random boxes.
                    </p>
                  </div>
                  <div className="flex flex-col sm:items-end gap-2 shrink-0">
                    <div className="text-xl font-extrabold text-white tabular-nums">
                      {formatLocalPrice(SPECIAL_BUNDLES[3], region)}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedRealMoneyProduct(SPECIAL_BUNDLES[3])}
                      className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 text-slate-950 text-xs font-extrabold tracking-wide inline-flex items-center gap-1.5 cursor-pointer touch-manipulation"
                    >
                      <CreditCard className="w-4 h-4" />
                      BUY WITH REAL MONEY
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <h4 className="font-display text-sm font-bold text-white">
                    Curated Offers
                  </h4>
                  <div className="grid md:grid-cols-2 gap-3">
                    {FEATURED_OFFERS.map((p) => renderRealMoneyCard(p))}
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => switchSection('coins')}
                    className="p-3.5 rounded-xl border border-amber-400/30 bg-amber-500/[0.08] hover:bg-amber-500/[0.14] text-left cursor-pointer"
                  >
                    <div className="text-xs font-bold text-amber-200">Coin Packs</div>
                    <div className="text-[11px] text-slate-300 mt-0.5">5,000 to 600,000 Coins</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchSection('notes')}
                    className="p-3.5 rounded-xl border border-cyan-400/30 bg-cyan-500/[0.08] hover:bg-cyan-500/[0.14] text-left cursor-pointer"
                  >
                    <div className="text-xs font-bold text-cyan-200">Rhythm Note Packs</div>
                    <div className="text-[11px] text-slate-300 mt-0.5">50 to 2,500 Notes</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchSection('outfits')}
                    className="p-3.5 rounded-xl border border-violet-400/30 bg-violet-500/[0.08] hover:bg-violet-500/[0.14] text-left cursor-pointer"
                  >
                    <div className="text-xs font-bold text-violet-200">3D Outfit Studio</div>
                    <div className="text-[11px] text-slate-300 mt-0.5">Buy with Coins or Notes</div>
                  </button>
                </div>
              </>
            )}

            {/* COINS */}
            {section === 'coins' && (
              <>
                {renderPaymentStatusBanner()}
                <div>
                  <h3 className="font-display text-lg font-bold text-white">
                    Coin Packages
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Prices shown in {REGION_META[region].label}. Authoritative totals are verified server-side during checkout.
                  </p>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {COIN_PACKAGES.map((pkg) => renderRealMoneyCard(pkg))}
                </div>
              </>
            )}

            {/* RHYTHM NOTES */}
            {section === 'notes' && (
              <>
                {renderPaymentStatusBanner()}
                <div>
                  <h3 className="font-display text-lg font-bold text-white">
                    Rhythm Note Packages
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Use Rhythm Notes for revives, premium outfits, and special characters.
                  </p>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {RHYTHM_NOTE_PACKAGES.map((pkg) => renderRealMoneyCard(pkg))}
                </div>
              </>
            )}

            {/* CHARACTERS */}
            {section === 'characters' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-white">
                      Characters ({save.unlockedCharacters.length}/{CHARACTERS.length} Unlocked)
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Unlock runners using earned Coins or Rhythm Notes — then customize their outfits in the 3D Studio.
                    </p>
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {CHARACTERS.map((ch) => {
                    const owned = save.unlockedCharacters.includes(ch.id);
                    const equipped = save.selectedCharacterId === ch.id;
                    const notesReq = ch.rhythmNotesCost ?? 0;
                    const canBuy =
                      save.coins >= ch.unlockCost && save.rhythmNotes >= notesReq;

                    return (
                      <div
                        key={ch.id}
                        className={`p-3.5 rounded-xl border flex flex-col gap-3 ${
                          equipped
                            ? 'bg-white/10 border-cyan-300/75'
                            : 'bg-white/[0.03] border-white/10'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className="w-12 h-12 rounded-xl shrink-0 border border-white/20"
                            style={{
                              background: `linear-gradient(135deg, ${ch.primaryColor}, ${ch.secondaryColor}, ${ch.accentColor})`,
                            }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-display text-sm font-bold text-white truncate">
                              {ch.name}
                            </div>
                            <div
                              className="text-[11px] font-semibold"
                              style={{ color: RARITY_COLORS[ch.rarity] }}
                            >
                              {ch.rarity} · {ch.title}
                            </div>
                            <div className="text-[11px] text-slate-400 line-clamp-2 mt-1">
                              {ch.description}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 mt-auto">
                          {owned ? (
                            <button
                              type="button"
                              onClick={() => onSelectChar(ch)}
                              disabled={equipped}
                              className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                                equipped
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35 cursor-default'
                                  : 'bg-white text-slate-950 hover:bg-slate-200'
                              }`}
                            >
                              {equipped ? 'Selected' : 'Select'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!canBuy}
                              onClick={() => onUnlockChar(ch)}
                              className="flex-1 py-2 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 text-[11px] font-bold cursor-pointer tabular-nums"
                            >
                              {ch.unlockCost.toLocaleString()} Coins
                              {notesReq > 0 ? ` + ${notesReq} Notes` : ''}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setFocusCharId(ch.id);
                              setPreviewOutfitId(save.equippedOutfits[ch.id] ?? null);
                              setOutfitSubTab(
                                ch.id === 'stardust'
                                  ? 'stardust'
                                  : ch.id === 'shadow'
                                    ? 'shadow'
                                    : 'wardrobe',
                              );
                              setSection('outfits');
                            }}
                            className="py-2 px-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white cursor-pointer"
                          >
                            Outfits
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* HOVERBOARDS */}
            {section === 'hoverboards' && (
              <>
                {renderPaymentStatusBanner()}
                <div className="grid md:grid-cols-12 gap-4">
                  <div className="md:col-span-5 p-4 rounded-2xl border border-white/10 bg-white/[0.03] flex flex-col gap-3">
                    <div className="h-56 rounded-xl bg-black/30 overflow-hidden">
                      <HoverboardPreview3D board={previewBoard} />
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-lg font-bold text-white">
                          {previewBoard.name}
                        </h3>
                        <span
                          className="text-xs font-bold"
                          style={{ color: RARITY_COLORS[previewBoard.rarity] }}
                        >
                          {previewBoard.rarity}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1">
                        {previewBoard.abilityDescription}
                      </p>
                      <div className="mt-3 flex items-center gap-2">
                        {save.unlockedHoverboards.includes(previewBoard.id) ? (
                          <button
                            type="button"
                            onClick={() => onEquipHoverboard(previewBoard.id)}
                            disabled={save.equippedHoverboardId === previewBoard.id}
                            className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                              save.equippedHoverboardId === previewBoard.id
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                                : 'bg-white text-slate-950 hover:bg-slate-200'
                            }`}
                          >
                            {save.equippedHoverboardId === previewBoard.id
                              ? 'Equipped'
                              : 'Equip Hoverboard'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={onOpenRewards}
                            className="flex-1 py-2 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5"
                          >
                            <Gift className="w-3.5 h-3.5" />
                            Earn in Mystery Boxes ({save.mysteryBoxes})
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="md:col-span-7 space-y-4">
                    <div>
                      <h4 className="font-display text-sm font-bold text-white mb-2">
                        Direct Superpower Hoverboard Packs (Fixed Content)
                      </h4>
                      <div className="grid sm:grid-cols-2 gap-3">
                        {HOVERBOARD_OFFERS.map((offer) => renderRealMoneyCard(offer))}
                      </div>
                    </div>

                    <div>
                      <h4 className="font-display text-sm font-bold text-white mb-2">
                        Preview All 20 Hoverboards
                      </h4>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {HOVERBOARDS.map((b) => {
                          const owned = save.unlockedHoverboards.includes(b.id);
                          return (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => setPreviewBoardId(b.id)}
                              className={`text-left p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                                previewBoardId === b.id
                                  ? 'bg-white/12 border-cyan-300/75'
                                  : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.07]'
                              }`}
                            >
                              <div className="font-semibold text-white truncate">
                                {b.name}
                              </div>
                              <div
                                className="text-[10px] font-bold mt-0.5 flex items-center justify-between"
                                style={{ color: RARITY_COLORS[b.rarity] }}
                              >
                                <span>{b.rarity}</span>
                                {owned && <Check className="w-3 h-3 text-emerald-300" />}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* WORLD UNLOCKS */}
            {section === 'worlds' && (
              <>
                {renderPaymentStatusBanner()}
                <div className="space-y-3">
                  <h3 className="font-display text-lg font-bold text-white">
                    Real Money World Duo Packs
                  </h3>
                  <div className="grid md:grid-cols-2 gap-3">
                    {WORLD_UNLOCK_OFFERS.map((offer) => renderRealMoneyCard(offer))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <h3 className="font-display text-base font-bold text-white">
                    All 12 Worlds ({save.unlockedEnvironments.length}/{ENVIRONMENTS.length} Unlocked)
                  </h3>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {ENVIRONMENTS.map((env) => {
                      const unlocked = save.unlockedEnvironments.includes(env.id);
                      const selected = save.selectedEnvironmentId === env.id;
                      const isRelicWorld = env.unlockType === 'relics';
                      const relicProg =
                        env.relicSetId === 'celestial'
                          ? `${celestialOwnedCount}/5 Celestial Relics`
                          : `${voidOwnedCount}/5 Void Relics`;

                      return (
                        <div
                          key={env.id}
                          className={`p-3.5 rounded-xl border flex flex-col gap-2.5 ${
                            selected
                              ? 'bg-white/10 border-cyan-300/75'
                              : 'bg-white/[0.03] border-white/10'
                          }`}
                        >
                          <div
                            className="h-14 rounded-lg border border-white/15"
                            style={{
                              background: `linear-gradient(135deg, ${env.skyTop}, ${env.skyBottom}, ${env.accentPrimary}88)`,
                            }}
                          />
                          <div>
                            <div className="font-display text-sm font-bold text-white">
                              {env.name}
                            </div>
                            <div className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">
                              {env.tagline}
                            </div>
                          </div>
                          {unlocked ? (
                            <button
                              type="button"
                              onClick={() => onSelectWorld(env)}
                              disabled={selected}
                              className={`mt-auto py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                                selected
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                                  : 'bg-white text-slate-950 hover:bg-slate-200'
                              }`}
                            >
                              {selected ? 'Active World' : 'Select World'}
                            </button>
                          ) : isRelicWorld ? (
                            <button
                              type="button"
                              onClick={onOpenCollection}
                              className="mt-auto py-2 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/40 text-violet-200 text-xs font-semibold cursor-pointer"
                            >
                              {relicProg}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={save.coins < env.unlockCost}
                              onClick={() => onUnlockWorld(env)}
                              className="mt-auto py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 text-xs font-bold cursor-pointer tabular-nums inline-flex items-center justify-center gap-1"
                            >
                              <Coins className="w-3.5 h-3.5" />
                              Buy with Coins ({env.unlockCost.toLocaleString()})
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* COLLECTIBLE BUNDLES */}
            {section === 'collectibles' && (
              <>
                {renderPaymentStatusBanner()}
                <div>
                  <h3 className="font-display text-lg font-bold text-white">
                    Fixed Relic Collectible Bundles
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Every pack contains the exact relics listed below — no randomized Mystery Box odds.
                  </p>
                </div>
                <div className="grid md:grid-cols-2 gap-3">
                  {COLLECTIBLE_BUNDLES.map((pkg) => renderRealMoneyCard(pkg))}
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="p-4 rounded-xl bg-amber-400/[0.06] border border-amber-300/30">
                    <div className="text-xs font-bold text-amber-200">
                      Celestial Relics Progress
                    </div>
                    <div className="text-lg font-extrabold text-white tabular-nums mt-0.5">
                      {celestialOwnedCount} / 5 Collected
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1">
                      Unlocks Stardust&apos;s Eternity when all 5 relics are collected.
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-violet-500/[0.08] border border-violet-400/35">
                    <div className="text-xs font-bold text-violet-200">
                      Void Relics Progress
                    </div>
                    <div className="text-lg font-extrabold text-white tabular-nums mt-0.5">
                      {voidOwnedCount} / 5 Collected
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1">
                      Unlocks Shadow&apos;s Realm when all 5 relics are collected.
                    </p>
                  </div>
                </div>
              </>
            )}

            {/* 5 SPECIAL BUNDLES */}
            {section === 'bundles' && (
              <>
                {renderPaymentStatusBanner()}
                <div>
                  <h3 className="font-display text-lg font-bold text-white">
                    Special Fixed-Content Bundles
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Guaranteed items disclosed upfront. Savings badges reflect real combined standalone values.
                  </p>
                </div>
                <div className="space-y-3">
                  {SPECIAL_BUNDLES.map((bundle) => renderRealMoneyCard(bundle, true))}
                </div>
              </>
            )}

            {/* PURCHASE HISTORY & RESTORE */}
            {section === 'history' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-white">
                      Purchase History
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Tracks checkout status locally. Verified real-money receipts will sync once your payment backend is enabled.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={restoreBusy}
                    onClick={handleRestorePurchases}
                    className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${restoreBusy ? 'animate-spin' : ''}`} />
                    Restore Purchases
                  </button>
                </div>

                {save.purchaseHistory.length === 0 ? (
                  <div className="p-8 rounded-xl border border-dashed border-white/15 text-center text-xs text-slate-400">
                    No purchase attempts recorded yet.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {save.purchaseHistory.map((rec) => {
                      const badge = STATUS_BADGE[rec.status] ?? STATUS_BADGE.pending;
                      return (
                        <div
                          key={rec.id}
                          className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="font-display text-sm font-bold text-white">
                              {rec.productName}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {new Date(rec.createdAt).toLocaleString()} · {rec.amountDisplay} ({rec.currencyCode})
                            </div>
                            <div className="text-[11px] text-slate-300 mt-1">
                              {rec.summary}
                            </div>
                          </div>
                          <span
                            className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border shrink-0 ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Real-Money Checkout Confirmation Modal */}
      {selectedRealMoneyProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/78">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-slate-950 p-5 space-y-4 text-slate-100 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  Real Money Checkout
                </div>
                <h3 className="font-display text-xl font-bold text-white mt-0.5">
                  {selectedRealMoneyProduct.name}
                </h3>
                <p className="text-xs text-slate-400">
                  {selectedRealMoneyProduct.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRealMoneyProduct(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3 space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Guaranteed Contents
              </div>
              <ul className="space-y-1 text-xs text-slate-200">
                {selectedRealMoneyProduct.contentsSummary.map((line, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0 mt-0.5" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            {renderPaymentStatusBanner()}

            <div className="flex items-center justify-between text-sm tabular-nums pt-1">
              <span className="text-slate-400">Display Price ({region})</span>
              <span className="text-lg font-extrabold text-white">
                {formatLocalPrice(selectedRealMoneyProduct, region)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSelectedRealMoneyProduct(null)}
                className="py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={checkoutBusy || !paymentAvail.liveEnabled}
                onClick={handleConfirmRealMoneyCheckout}
                className="py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                {checkoutBusy
                  ? 'Connecting...'
                  : paymentAvail.liveEnabled
                    ? 'Proceed to Checkout'
                    : 'Disabled (Setup Needed)'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
