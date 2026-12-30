import { useState } from 'react';
import { ArrowLeft, Check, Lock, Shield, Sparkles, X } from 'lucide-react';
import { CHARACTERS, RARITY_COLORS } from '../game/catalog';
import {
  CELESTIAL_RELICS,
  COSMETIC_CATEGORY_LABELS,
  COSMETICS,
  VOID_RELICS,
} from '../game/collectibles';
import { HOVERBOARDS } from '../game/hoverboards';
import { CosmeticCategory, CosmeticItem, SaveData } from '../game/types';
import { HoverboardPreview3D } from './HoverboardPreview3D';
import { RelicPreview3D } from './RelicPreview3D';

interface Props {
  save: SaveData;
  onEquipHoverboard: (boardId: string | null) => void;
  onToggleCosmetic: (item: CosmeticItem) => void;
  onOpenRewards: () => void;
  onBack?: () => void;
  onClose: () => void;
}

type CollectionTab = 'hoverboards' | 'cosmetics' | 'celestial' | 'void';

const COSMETIC_TABS: ('all' | CosmeticCategory)[] = [
  'all',
  'outfit',
  'hair',
  'head',
  'footwear',
  'accessory',
  'aura',
  'trail',
];

export function CollectionDrawer({
  save,
  onEquipHoverboard,
  onToggleCosmetic,
  onOpenRewards,
  onBack,
  onClose,
}: Props) {
  const safeUses = Math.max(0, Math.floor(save.hoverboardUses));
  const [tab, setTab] = useState<CollectionTab>('celestial');
  const [cosFilter, setCosFilter] = useState<'all' | CosmeticCategory>('all');
  const [selectedBoardId, setSelectedBoardId] = useState<string>(
    save.equippedHoverboardId ?? HOVERBOARDS[0].id,
  );

  const selectedBoard =
    HOVERBOARDS.find((b) => b.id === selectedBoardId) ?? HOVERBOARDS[0];
  const isBoardOwned = save.unlockedHoverboards.includes(selectedBoard.id);
  const isBoardEquipped = save.equippedHoverboardId === selectedBoard.id;

  const celestialOwned = CELESTIAL_RELICS.filter((r) =>
    save.unlockedRelics.includes(r.id),
  ).length;
  const voidOwned = VOID_RELICS.filter((r) => save.unlockedRelics.includes(r.id)).length;
  const celestialWorldUnlocked = save.unlockedEnvironments.includes('stardust_eternity');
  const voidWorldUnlocked = save.unlockedEnvironments.includes('shadows_realm');

  const visibleCosmetics = COSMETICS.filter((c) =>
    cosFilter === 'all' ? true : c.category === cosFilter,
  );

  const compatibilityLabel = (item: CosmeticItem) => {
    if (item.compatibleCharacterIds === 'all') return 'All Characters';
    return item.compatibleCharacterIds
      .map((id) => CHARACTERS.find((c) => c.id === id)?.name ?? id)
      .join(', ');
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/68 safe-modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Collection Hub"
        className="hud-panel safe-modal-panel w-full max-w-5xl rounded-2xl flex flex-col overflow-hidden text-slate-100"
      >
        {/* Pinned Header */}
        <div className="shrink-0 px-4 sm:px-6 py-3 sm:py-4 border-b border-white/10 space-y-2.5 lg:space-y-0 lg:flex lg:items-center lg:justify-between lg:gap-3">
          <div className="flex items-start justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  aria-label="Back"
                  className="p-1.5 -ml-1 rounded-lg hover:bg-white/10 text-slate-200 cursor-pointer touch-manipulation shrink-0"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              )}
              <div className="min-w-0">
                <h2 className="font-display text-lg sm:text-xl font-bold text-white truncate">
                  Collection Hub
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5 tabular-nums truncate">
                  Boards {save.unlockedHoverboards.length}/20 · Uses: {safeUses} · Cosmetics {save.unlockedCosmetics.length}/{COSMETICS.length} · Relics {celestialOwned + voidOwned}/10
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close collection"
              className="lg:hidden p-2 -mr-1 rounded-lg bg-white/5 hover:bg-white/15 text-slate-100 cursor-pointer touch-manipulation shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex items-center justify-between lg:justify-end gap-2">
            <div className="flex items-center gap-0.5 p-1 rounded-lg bg-white/5 overflow-x-auto hud-scroll-x">
              {(
                [
                  ['hoverboards', 'Hoverboards'],
                  ['cosmetics', 'Cosmetics'],
                  ['celestial', `Celestial (${celestialOwned}/5)`],
                  ['void', `Void (${voidOwned}/5)`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`px-3 py-1.5 sm:py-1 rounded text-xs font-medium transition-colors cursor-pointer touch-manipulation whitespace-nowrap shrink-0 ${
                    tab === id
                      ? 'bg-white text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close collection"
              className="hidden lg:inline-flex p-2 rounded-lg bg-white/5 hover:bg-white/15 text-slate-200 cursor-pointer touch-manipulation shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto hud-scroll p-4 sm:p-5 pb-8">
          {/* 1. HOVERBOARDS */}
          {tab === 'hoverboards' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                <div className="flex items-center gap-2 text-slate-200">
                  <Shield className={`w-4 h-4 shrink-0 ${safeUses > 0 ? 'text-cyan-300' : 'text-rose-300'}`} />
                  <span className="font-bold text-white">Hoverboard Uses: {safeUses}</span>
                  <span className="text-slate-400">
                    · Designs Unlocked: {save.unlockedHoverboards.length}/{HOVERBOARDS.length}
                  </span>
                </div>
                {safeUses === 0 && (
                  <button
                    type="button"
                    onClick={onOpenRewards}
                    className="text-violet-200 hover:text-white font-semibold underline underline-offset-2 cursor-pointer"
                  >
                    Earn uses in Mystery Boxes &amp; Missions
                  </button>
                )}
              </div>
              <div className="grid md:grid-cols-12 gap-4">
              <div className="md:col-span-5 space-y-3">
                <HoverboardPreview3D board={selectedBoard} />
                <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-lg font-bold text-white">
                      {selectedBoard.name}
                    </h3>
                    <span
                      className="text-xs font-bold"
                      style={{ color: RARITY_COLORS[selectedBoard.rarity] }}
                    >
                      {selectedBoard.rarity}
                    </span>
                  </div>
                  <div className="text-xs text-cyan-300 font-semibold">
                    {selectedBoard.abilityName} · {selectedBoard.baseDuration}s
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {selectedBoard.abilityDescription}
                  </p>
                  {isBoardOwned ? (
                    <button
                      type="button"
                      onClick={() =>
                        onEquipHoverboard(isBoardEquipped ? null : selectedBoard.id)
                      }
                      className={`w-full mt-2 py-2 px-4 rounded-lg text-xs font-semibold cursor-pointer ${
                        isBoardEquipped
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                          : 'bg-white text-slate-950 hover:bg-slate-200'
                      }`}
                    >
                      {isBoardEquipped ? 'Equipped (Tap to Unequip)' : 'Equip Hoverboard'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenRewards}
                      className="w-full mt-2 py-2 px-4 rounded-lg bg-violet-500/25 hover:bg-violet-500/35 border border-violet-400/40 text-violet-100 text-xs font-semibold cursor-pointer"
                    >
                      Locked — Open Mystery Boxes
                    </button>
                  )}
                </div>
              </div>

              <div className="md:col-span-7 grid sm:grid-cols-2 gap-2.5 content-start">
                {HOVERBOARDS.map((b) => {
                  const owned = save.unlockedHoverboards.includes(b.id);
                  const equipped = save.equippedHoverboardId === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedBoardId(b.id)}
                      className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                        selectedBoardId === b.id
                          ? 'bg-white/12 border-amber-400/70'
                          : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white truncate">
                          {b.name}
                        </span>
                        {equipped ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : !owned ? (
                          <Lock className="w-3 h-3 text-slate-500 shrink-0" />
                        ) : null}
                      </div>
                      <div className="text-[11px] flex items-center gap-1.5 mt-0.5">
                        <span style={{ color: RARITY_COLORS[b.rarity] }}>
                          {b.rarity}
                        </span>
                        <span className="text-white/20">·</span>
                        <span className="text-slate-400 truncate">
                          {owned ? b.abilityName : 'Mystery Box'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
            </div>
          )}

          {/* 2. CHARACTERS & COSMETICS */}
          {tab === 'cosmetics' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="text-xs text-slate-300 tabular-nums">
                  Characters Owned: <span className="font-bold text-white">{save.unlockedCharacters.length}/{CHARACTERS.length}</span> · Cosmetics are purely visual and do not alter gameplay balance.
                </div>
                <div className="flex items-center gap-1 overflow-x-auto hud-scroll-x pb-0.5 max-w-full">
                  {COSMETIC_TABS.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCosFilter(cat)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                        cosFilter === cat
                          ? 'bg-cyan-500 text-slate-950 font-semibold'
                          : 'bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {cat === 'all' ? 'All' : COSMETIC_CATEGORY_LABELS[cat]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {visibleCosmetics.map((item) => {
                  const owned = save.unlockedCosmetics.includes(item.id);
                  const equipped = save.equippedCosmetics?.[item.category] === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`p-3 rounded-xl border flex flex-col justify-between gap-2.5 ${
                        equipped
                          ? 'bg-white/10 border-emerald-400/60'
                          : 'bg-white/[0.03] border-white/10'
                      }`}
                    >
                      <div className="space-y-2">
                        <RelicPreview3D cosmetic={item} compact />
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-white truncate">
                              {item.name}
                            </span>
                            <span
                              className="text-[11px] font-bold shrink-0"
                              style={{ color: RARITY_COLORS[item.rarity] }}
                            >
                              {item.rarity}
                            </span>
                          </div>
                          <div className="text-[11px] text-cyan-300/90 mt-0.5">
                            {COSMETIC_CATEGORY_LABELS[item.category]} · {compatibilityLabel(item)}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                            {item.description}
                          </p>
                        </div>
                      </div>
                      {owned ? (
                        <button
                          type="button"
                          onClick={() => onToggleCosmetic(item)}
                          className={`w-full py-1.5 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                            equipped
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                              : 'bg-white text-slate-950 hover:bg-slate-200'
                          }`}
                        >
                          {equipped ? 'Equipped (Unequip)' : 'Equip Cosmetic'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={onOpenRewards}
                          className="w-full py-1.5 px-3 rounded-lg bg-white/5 border border-white/10 text-slate-400 hover:text-white text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Lock className="w-3 h-3" />
                          Mystery Box Drop
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. CELESTIAL RELICS (STARDUST) */}
          {tab === 'celestial' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-amber-300/35 bg-gradient-to-r from-indigo-950/70 via-slate-900/70 to-amber-950/40 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-amber-100 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    Stardust: Celestial Relics ({celestialOwned}/5)
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Collect all 5 unique celestial artifacts to unlock{' '}
                    <span className="text-amber-200 font-semibold">
                      Stardust&apos;s Eternity
                    </span>
                    .
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                    celestialWorldUnlocked
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                      : 'bg-white/5 text-amber-200 border-amber-300/30'
                  }`}
                >
                  {celestialWorldUnlocked
                    ? "Stardust's Eternity Unlocked"
                    : `${celestialOwned}/5 Collected`}
                </span>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {CELESTIAL_RELICS.map((relic) => {
                  const owned = save.unlockedRelics.includes(relic.id);
                  return (
                    <div
                      key={relic.id}
                      className={`p-3.5 rounded-xl border space-y-2.5 ${
                        owned
                          ? 'bg-white/[0.06] border-amber-300/50'
                          : 'bg-white/[0.02] border-white/10 opacity-80'
                      }`}
                    >
                      <RelicPreview3D relic={relic} />
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold text-white truncate">
                            {relic.name}
                          </span>
                          {owned ? (
                            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : (
                            <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-slate-300 leading-snug">
                          {relic.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. VOID RELICS (SHADOW) */}
          {tab === 'void' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-violet-400/40 bg-gradient-to-r from-zinc-950/90 via-purple-950/60 to-rose-950/35 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-violet-200 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-violet-400" />
                    Shadow: Void Relics ({voidOwned}/5)
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Collect all 5 unique void artifacts to unlock{' '}
                    <span className="text-violet-300 font-semibold">
                      Shadow&apos;s Realm
                    </span>
                    .
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                    voidWorldUnlocked
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                      : 'bg-white/5 text-violet-200 border-violet-400/35'
                  }`}
                >
                  {voidWorldUnlocked
                    ? "Shadow's Realm Unlocked"
                    : `${voidOwned}/5 Collected`}
                </span>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {VOID_RELICS.map((relic) => {
                  const owned = save.unlockedRelics.includes(relic.id);
                  return (
                    <div
                      key={relic.id}
                      className={`p-3.5 rounded-xl border space-y-2.5 ${
                        owned
                          ? 'bg-white/[0.06] border-violet-400/55'
                          : 'bg-white/[0.02] border-white/10 opacity-80'
                      }`}
                    >
                      <RelicPreview3D relic={relic} />
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold text-white truncate">
                            {relic.name}
                          </span>
                          {owned ? (
                            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : (
                            <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-slate-300 leading-snug">
                          {relic.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
