import { useState } from 'react';
import { ArrowLeft, ArrowUpRight, Check, Clock, Coins, Gift, Lock, Shield, X, Zap } from 'lucide-react';
import { RARITY_COLORS } from '../game/catalog';
import {
  clampHoverboardDurationLevel,
  getHoverboardDurationForLevel,
  getNextHoverboardUpgrade,
  HOVERBOARD_MAX_DURATION_LEVEL,
  HOVERBOARDS,
} from '../game/hoverboards';
import { HoverboardConfig, HoverboardRarity } from '../game/types';
import { HoverboardPreview3D } from './HoverboardPreview3D';

interface Props {
  unlockedIds: string[];
  equippedId: string | null;
  hoverboardUses: number;
  hoverboardDurationLevel: number;
  coins: number;
  mysteryBoxes: number;
  hoverboardKey: string;
  superpowerKey?: string;
  isTouchPlatform: boolean;
  onEquip: (boardId: string | null) => void;
  onUpgradeDuration: () => void;
  onOpenRewards: () => void;
  onBack?: () => void;
  onClose: () => void;
}

const RARITY_FILTERS: ('All' | HoverboardRarity)[] = [
  'All',
  'Common',
  'Rare',
  'Epic',
  'Legendary',
  'Mythic',
];

export function HoverboardsDrawer({
  unlockedIds,
  equippedId,
  hoverboardUses,
  hoverboardDurationLevel,
  coins,
  mysteryBoxes,
  hoverboardKey,
  superpowerKey = 'f',
  isTouchPlatform,
  onEquip,
  onUpgradeDuration,
  onOpenRewards,
  onBack,
  onClose,
}: Props) {
  const [filter, setFilter] = useState<'All' | HoverboardRarity>('All');
  const [inspectedId, setInspectedId] = useState<string>(
    equippedId ?? unlockedIds[0] ?? HOVERBOARDS[0].id,
  );

  const inspected: HoverboardConfig =
    HOVERBOARDS.find((b) => b.id === inspectedId) ?? HOVERBOARDS[0];
  const isOwned = unlockedIds.includes(inspected.id);
  const isEquipped = equippedId === inspected.id;

  const safeUses = Math.max(0, Math.floor(hoverboardUses));
  const safeLevel = clampHoverboardDurationLevel(hoverboardDurationLevel);
  const currentDurationSec = getHoverboardDurationForLevel(safeLevel);
  const nextUpgrade = getNextHoverboardUpgrade(safeLevel);
  const isMaxLevel = nextUpgrade === null;
  const canAffordUpgrade = nextUpgrade !== null && coins >= nextUpgrade.coinCost;
  const equippedBoard = equippedId
    ? HOVERBOARDS.find((b) => b.id === equippedId) ?? null
    : null;

  const list = HOVERBOARDS.filter((b) =>
    filter === 'All' ? true : b.rarity === filter,
  );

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
        aria-label="Hoverboards"
        className="hud-panel safe-modal-panel w-full max-w-5xl rounded-2xl flex flex-col overflow-hidden text-slate-100"
      >
        {/* Pinned Header */}
        <div className="shrink-0 flex items-start justify-between gap-3 px-4 sm:px-6 py-3 sm:py-4 border-b border-white/10">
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
                Hoverboards ({unlockedIds.length} / {HOVERBOARDS.length} designs)
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5 tabular-nums truncate">
                Hoverboard Uses: <strong className="text-cyan-300">{safeUses}</strong> ·{' '}
                {isTouchPlatform
                  ? 'Double-tap during play'
                  : `Press ${hoverboardKey.toUpperCase()} during play`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden lg:flex items-center gap-0.5 p-1 rounded-lg bg-white/5">
              {RARITY_FILTERS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setFilter(r)}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    filter === r
                      ? 'bg-white text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close hoverboards"
              className="p-2 -mr-1 rounded-lg bg-white/5 hover:bg-white/15 text-slate-100 cursor-pointer touch-manipulation shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Inventory & Shared Duration Bar + Preview + Grid (smoothly scrollable on mobile) */}
        <div className="flex-1 min-h-0 flex flex-col overflow-y-auto md:overflow-hidden hud-scroll">
        {/* Inventory Summary & Shared Duration Upgrade Bar */}
        <div className="shrink-0 px-4 sm:px-5 py-3 border-b border-white/10 bg-white/[0.025] grid md:grid-cols-12 gap-3 items-center">
          {/* Owned Uses */}
          <div className="md:col-span-5 flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] border border-white/10 px-3.5 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  safeUses > 0
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/35'
                    : 'bg-rose-500/15 text-rose-300 border border-rose-400/35'
                }`}
              >
                <Shield className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-white tabular-nums">
                  Hoverboard Uses: {safeUses}
                </div>
                <div className="text-[11px] text-slate-400 tabular-nums truncate">
                  {unlockedIds.length}/{HOVERBOARDS.length} designs owned
                  {equippedBoard ? ` · ${equippedBoard.name}` : ' · None equipped'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenRewards}
              className="px-2.5 py-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/40 text-violet-100 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer touch-manipulation tabular-nums"
            >
              <Gift className="w-3 h-3" />
              {mysteryBoxes > 0 ? `Boxes (${mysteryBoxes})` : 'Rewards'}
            </button>
          </div>

          {/* Shared Duration Upgrade Control */}
          <div className="md:col-span-7 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-xl bg-white/[0.04] border border-white/10 px-3.5 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-400/35 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1.5">
                  <span>Shared Ride Duration</span>
                  <span className="text-amber-300 font-mono">
                    Lv. {safeLevel}/{HOVERBOARD_MAX_DURATION_LEVEL}
                  </span>
                </div>
                <div className="text-xs text-slate-200 tabular-nums">
                  <strong className="text-white text-sm">{currentDurationSec}s</strong> active ride
                  {nextUpgrade ? (
                    <span className="text-slate-400">
                      {' '}
                      → Next: <span className="text-amber-200 font-semibold">{nextUpgrade.durationSec}s</span> (+5s)
                    </span>
                  ) : (
                    <span className="text-emerald-300 font-semibold"> · MAX LEVEL (45s)</span>
                  )}
                </div>
              </div>
            </div>

            {isMaxLevel ? (
              <div className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold whitespace-nowrap shrink-0">
                MAX (45s)
              </div>
            ) : (
              <button
                type="button"
                disabled={!canAffordUpgrade}
                onClick={onUpgradeDuration}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-white/10 disabled:text-slate-400 disabled:cursor-not-allowed text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer tabular-nums transition-colors"
                title="Increases ride & 1-hit protection duration for all owned hoverboards. Does not add extra uses or extend superpowers."
              >
                <Coins className="w-3.5 h-3.5" />
                Upgrade · {nextUpgrade.coinCost.toLocaleString()}
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {safeUses === 0 && (
            <div className="md:col-span-12 rounded-xl border border-rose-400/35 bg-rose-500/10 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-rose-100 font-medium">
                0 uses left. Earn more hoverboard uses from Mystery Boxes, completed Missions, and Level-Up milestones. Owning a design alone does not grant uses.
              </span>
              <button
                type="button"
                onClick={onOpenRewards}
                className="text-violet-200 hover:text-white font-semibold inline-flex items-center gap-1 underline underline-offset-2 cursor-pointer"
              >
                <Gift className="w-3.5 h-3.5" />
                Open Rewards &amp; Missions
              </button>
            </div>
          )}
        </div>

        {/* Mobile/Tablet filter row */}
        <div className="lg:hidden flex items-center gap-1 px-4 py-2 border-b border-white/10 overflow-x-auto hud-scroll-x">
          {RARITY_FILTERS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setFilter(r)}
              className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap cursor-pointer ${
                filter === r
                  ? 'bg-white text-slate-950'
                  : 'text-slate-300 bg-white/5'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        {/* Split Preview + Collection Grid */}
        <div className="md:flex-1 md:min-h-0 md:overflow-hidden flex flex-col md:grid md:grid-cols-12">
          {/* Left: Rotatable 3D Hoverboard Showcase */}
          <div className="md:col-span-5 p-4 sm:p-5 border-b md:border-b-0 md:border-r border-white/10 flex flex-col gap-3 md:overflow-y-auto md:hud-scroll shrink-0">
            <HoverboardPreview3D board={inspected} />

            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-xl font-bold text-white">
                  {inspected.name}
                </h3>
                <span
                  className="text-xs font-semibold shrink-0"
                  style={{ color: RARITY_COLORS[inspected.rarity] }}
                >
                  {inspected.rarity}
                </span>
              </div>
              <p className="text-xs text-slate-400 tabular-nums">
                {inspected.theme} · {currentDurationSec}s ride duration (Lv. {safeLevel}) · 1-hit shield protection
              </p>
              <p className="text-xs text-slate-200 leading-relaxed pt-0.5">
                {inspected.description}
              </p>
              {inspected.superpower ? (
                <div
                  className="rounded-lg p-2.5 mt-1.5 border"
                  style={{
                    backgroundColor: `${inspected.superpower.color}14`,
                    borderColor: `${inspected.superpower.color}55`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                    <span
                      className="inline-flex items-center gap-1"
                      style={{ color: inspected.superpower.color }}
                    >
                      <Zap className="w-3.5 h-3.5" />
                      Superpower: {inspected.superpower.name}
                    </span>
                    <span className="text-slate-300 font-mono tabular-nums">
                      {inspected.superpower.durationSec}s · {inspected.superpower.cooldownSec}s CD
                    </span>
                  </div>
                  <div className="text-xs text-slate-200 mt-1 leading-snug">
                    {inspected.superpower.description}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    Separate from ride duration upgrade ({inspected.superpower.durationSec}s max active, capped by remaining board time).{' '}
                    {isTouchPlatform
                      ? 'Tap the Superpower button while riding.'
                      : `Press ${superpowerKey.toUpperCase()} while riding.`}
                  </div>
                </div>
              ) : (
                <div className="rounded-lg bg-white/[0.04] border border-white/10 p-2.5 mt-1.5">
                  <div className="text-[11px] font-semibold text-slate-200">
                    {inspected.rarity === 'Mythic'
                      ? `Mythic Perk: ${inspected.abilityName}`
                      : inspected.rarity === 'Rare'
                        ? 'Standard 1-Hit Guard · Enhanced Visuals'
                        : 'Standard 1-Hit Collision Protection'}
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5 leading-snug">
                    {inspected.abilityDescription}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-auto pt-2 space-y-2">
              {isOwned ? (
                <button
                  type="button"
                  onClick={() => onEquip(isEquipped ? null : inspected.id)}
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    isEquipped
                      ? 'bg-emerald-500/20 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-400/40'
                      : 'bg-white text-slate-950 hover:bg-slate-200'
                  }`}
                >
                  {isEquipped && <Check className="w-3.5 h-3.5" />}
                  {isEquipped
                    ? `Equipped (${safeUses} ${safeUses === 1 ? 'use' : 'uses'} left)`
                    : `Equip ${inspected.name}`}
                </button>
              ) : (
                <div className="space-y-2">
                  <div className="w-full py-2.5 px-3 rounded-xl bg-white/[0.04] border border-white/10 text-slate-300 text-xs flex items-center justify-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-amber-300" />
                    Mystery Box Exclusive — Cannot be bought with coins
                  </div>
                  <button
                    type="button"
                    onClick={onOpenRewards}
                    className="w-full py-2 px-4 rounded-xl bg-violet-500/25 hover:bg-violet-500/35 border border-violet-400/45 text-violet-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer tabular-nums"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    {mysteryBoxes > 0
                      ? `Open Mystery Boxes (${mysteryBoxes} ready)`
                      : 'Go to Rewards & Mystery Boxes'}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right: 20-Board Collection Grid */}
          <div className="md:col-span-7 p-4 pb-8 md:overflow-y-auto md:hud-scroll grid sm:grid-cols-2 gap-2.5 auto-rows-max content-start">
            {list.map((board) => {
              const owned = unlockedIds.includes(board.id);
              const eq = equippedId === board.id;
              const active = inspected.id === board.id;
              return (
                <button
                  key={board.id}
                  type="button"
                  onClick={() => setInspectedId(board.id)}
                  className={`text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-center gap-3 ${
                    active
                      ? 'bg-white/12 border-amber-400/70'
                      : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06]'
                  }`}
                >
                  <div
                    className="w-10 h-10 rounded-lg shrink-0 border border-white/20 flex items-center justify-center"
                    style={{
                      background: `linear-gradient(135deg, ${board.primaryColor}, ${board.accentColor})`,
                      opacity: owned ? 1 : 0.6,
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-display text-sm font-bold text-white truncate">
                        {board.name}
                      </span>
                      {eq ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : !owned ? (
                        <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                      ) : null}
                    </div>
                    <div className="text-[11px] tabular-nums flex items-center gap-1.5 truncate mt-0.5">
                      <span style={{ color: RARITY_COLORS[board.rarity] }}>
                        {board.rarity}
                      </span>
                      <span className="text-white/20" aria-hidden="true">·</span>
                      <span className="text-slate-400">{currentDurationSec}s</span>
                      <span className="text-white/20" aria-hidden="true">·</span>
                      <span className="text-slate-400 truncate">
                        {board.superpower ? (
                          <span style={{ color: board.superpower.color }}>
                            {board.superpower.name}
                          </span>
                        ) : owned ? (
                          eq ? 'Equipped' : 'Owned'
                        ) : (
                          'Locked'
                        )}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}
