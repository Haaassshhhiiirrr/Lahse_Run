import { useState } from 'react';
import { ArrowLeft, Check, Clock, Gift, Shield, Sparkles, X } from 'lucide-react';
import { CHARACTERS, MISSIONS, RARITY_COLORS } from '../game/catalog';
import {
  CELESTIAL_RELICS,
  COSMETIC_MAP,
  MYSTERY_CATEGORY_ODDS,
  RELIC_MAP,
  VOID_RELICS,
} from '../game/collectibles';
import { HOVERBOARD_MAP } from '../game/hoverboards';
import { OUTFIT_MAP } from '../game/outfits';
import { MysteryReward, SaveData } from '../game/types';
import { CharacterPreview3D } from './CharacterPreview3D';
import { HoverboardPreview3D } from './HoverboardPreview3D';
import { RelicPreview3D } from './RelicPreview3D';

interface Props {
  save: SaveData;
  canClaimDaily: boolean;
  onClaimDaily: () => void;
  onOpenMysteryBox: () => MysteryReward | null;
  onClaimMission: (missionId: string) => void;
  onOpenCollection?: () => void;
  onBack?: () => void;
  onClose: () => void;
}

function formatTime(ts?: number): string {
  if (!ts) return '';
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function RewardsAndMissionsDrawer({
  save,
  canClaimDaily,
  onClaimDaily,
  onOpenMysteryBox,
  onClaimMission,
  onOpenCollection,
  onBack,
  onClose,
}: Props) {
  const [tab, setTab] = useState<'boxes' | 'history' | 'missions'>('boxes');
  const [lastReward, setLastReward] = useState<MysteryReward | null>(null);
  const [opening, setOpening] = useState(false);

  const celestialCount = CELESTIAL_RELICS.filter((r) =>
    save.unlockedRelics.includes(r.id),
  ).length;
  const voidCount = VOID_RELICS.filter((r) => save.unlockedRelics.includes(r.id)).length;

  const handleOpen = () => {
    if (save.mysteryBoxes <= 0 || opening) return;
    setOpening(true);
    setLastReward(null);
    window.setTimeout(() => {
      const reward = onOpenMysteryBox();
      setLastReward(reward);
      setOpening(false);
    }, 620);
  };

  const renderRewardPreview3D = (r: MysteryReward) => {
    if (r.kind === 'hoverboard' && r.targetId && HOVERBOARD_MAP[r.targetId]) {
      return <HoverboardPreview3D board={HOVERBOARD_MAP[r.targetId]} />;
    }
    if (r.kind === 'character' && r.targetId) {
      const ch = CHARACTERS.find((c) => c.id === r.targetId);
      if (ch) return <CharacterPreview3D character={ch} />;
    }
    if (r.kind === 'relic' && r.targetId && RELIC_MAP[r.targetId]) {
      return <RelicPreview3D relic={RELIC_MAP[r.targetId]} />;
    }
    if (r.kind === 'outfit' && r.targetId && OUTFIT_MAP[r.targetId]) {
      const outfit = OUTFIT_MAP[r.targetId];
      const ch = CHARACTERS.find((c) => c.id === outfit.characterId);
      if (ch) return <CharacterPreview3D character={ch} outfit={outfit} tall />;
    }
    if (r.kind === 'cosmetic' && r.targetId && COSMETIC_MAP[r.targetId]) {
      return <RelicPreview3D cosmetic={COSMETIC_MAP[r.targetId]} />;
    }
    return <RelicPreview3D coinMode />;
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
        aria-label="Rewards and Mystery Boxes"
        className="hud-panel safe-modal-panel w-full max-w-4xl rounded-2xl flex flex-col overflow-hidden text-slate-100"
      >
        {/* Pinned Header */}
        <div className="shrink-0 px-4 sm:px-6 py-3 sm:py-4 border-b border-white/10 space-y-2.5 sm:space-y-0 sm:flex sm:items-center sm:justify-between sm:gap-3">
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
                  Rewards &amp; Mystery Boxes
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5 tabular-nums truncate">
                  {save.coins.toLocaleString()} coins · {save.mysteryBoxes} boxes · Hoverboard Uses: {Math.max(0, Math.floor(save.hoverboardUses))}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close rewards"
              className="sm:hidden p-2 -mr-1 rounded-lg bg-white/5 hover:bg-white/15 text-slate-100 cursor-pointer touch-manipulation shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex items-center justify-between sm:justify-end gap-2">
            <div className="flex items-center gap-0.5 p-1 rounded-lg bg-white/5 overflow-x-auto hud-scroll-x">
              {(
                [
                  ['boxes', 'Mystery Box'],
                  ['history', `History (${save.mysteryBoxHistory.length})`],
                  ['missions', 'Missions'],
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
              aria-label="Close rewards"
              className="hidden sm:inline-flex p-2 rounded-lg bg-white/5 hover:bg-white/15 text-slate-200 cursor-pointer touch-manipulation shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto hud-scroll px-4 sm:px-6 py-4 sm:py-5 pb-8 space-y-5">
          {tab === 'boxes' && (
            <>
              <div className="grid md:grid-cols-12 gap-4">
                {/* Left: Open Box + Anticipation / Reveal Showcase */}
                <div className="md:col-span-7 p-4 rounded-xl bg-white/[0.04] border border-white/10 flex flex-col justify-between gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-white">
                        Futuristic Mystery Chest
                      </h3>
                      <p className="text-xs text-slate-400 tabular-nums mt-0.5">
                        Available Boxes: {save.mysteryBoxes}
                      </p>
                    </div>
                    <Gift className="w-5 h-5 text-violet-400 shrink-0" />
                  </div>

                  {/* Anticipation / 3D Reveal Zone */}
                  {opening ? (
                    <div className="h-[220px] rounded-xl border border-violet-400/50 bg-gradient-to-b from-violet-950/60 to-black/50 flex flex-col items-center justify-center gap-3">
                      <Gift className="w-12 h-12 text-amber-300 animate-bounce" />
                      <div className="text-xs font-semibold tracking-wider uppercase text-violet-200">
                        Unlocking Vault...
                      </div>
                    </div>
                  ) : lastReward ? (
                    <div
                      className="rounded-xl p-3 bg-black/50 border space-y-2.5 animate-reveal"
                      style={{
                        borderColor:
                          lastReward.relicSetId === 'void'
                            ? '#a855f7'
                            : lastReward.relicSetId === 'celestial'
                              ? '#fde68a'
                              : RARITY_COLORS[lastReward.rarity],
                        boxShadow: `0 0 28px ${RARITY_COLORS[lastReward.rarity]}33`,
                      }}
                    >
                      {renderRewardPreview3D(lastReward)}
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-display text-sm font-bold text-white truncate">
                              {lastReward.label}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase shrink-0 ${
                                lastReward.isDuplicate
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                                  : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                              }`}
                            >
                              {lastReward.isDuplicate
                                ? 'Duplicate Compensation'
                                : lastReward.kind === 'outfit'
                                  ? 'Exclusive Outfit'
                                  : 'New'}
                            </span>
                          </div>
                          {lastReward.subLabel && (
                            <div className="text-xs text-slate-300 mt-0.5">
                              {lastReward.subLabel}
                            </div>
                          )}
                          {lastReward.description && (
                            <div className="text-[11px] text-slate-400 mt-1 leading-snug">
                              {lastReward.description}
                            </div>
                          )}
                          {lastReward.worldUnlockedName && (
                            <div className="mt-2 px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/45 text-xs font-semibold text-amber-200 flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 shrink-0" />
                              World Unlocked: {lastReward.worldUnlockedName}
                            </div>
                          )}
                        </div>
                        <span
                          className="text-xs font-bold shrink-0 self-start"
                          style={{ color: RARITY_COLORS[lastReward.rarity] }}
                        >
                          {lastReward.rarity}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="h-[190px] rounded-xl border border-dashed border-white/15 bg-black/25 flex flex-col items-center justify-center gap-2 text-center px-4">
                      <Gift className="w-9 h-9 text-violet-300/80" />
                      <div className="text-xs text-slate-300 font-medium">
                        Coins, Cosmetics, 20 Hoverboards, Rare Characters, and Stardust &amp; Shadow World Relics
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Transparent fair odds · zero guaranteed duplicates
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleOpen}
                    disabled={save.mysteryBoxes <= 0 || opening}
                    className="w-full py-2.5 px-4 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    {opening
                      ? 'Opening Chest...'
                      : save.mysteryBoxes > 0
                        ? `Open Mystery Box (${save.mysteryBoxes} left)`
                        : 'Find Mystery Boxes on the Track'}
                  </button>
                </div>

                {/* Right: Daily Bonus + Odds + Relic Progress Snapshot */}
                <div className="md:col-span-5 space-y-4">
                  <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 space-y-3">
                    <div>
                      <h3 className="text-sm font-semibold text-white">Daily Check-In</h3>
                      <p className="text-xs text-slate-400 mt-1">
                        Claim bonus coins and a mystery box token every day you run.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onClaimDaily}
                      disabled={!canClaimDaily}
                      className="w-full py-2 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      {canClaimDaily ? 'Claim Daily Bonus (+120 coins)' : 'Claimed Today'}
                    </button>
                  </div>

                  {/* Transparent Configurable Category Odds */}
                  <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 space-y-2.5">
                    <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
                      Mystery Box Odds
                    </h3>
                    <div className="space-y-1.5 text-xs tabular-nums">
                      {MYSTERY_CATEGORY_ODDS.map((row) => (
                        <div key={row.category} className="space-y-1">
                          <div className="flex items-center justify-between">
                            <span style={{ color: row.color }} className="font-medium">
                              {row.label}
                            </span>
                            <span className="text-slate-200 font-semibold">{row.chance}%</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${row.chance}%`,
                                backgroundColor: row.color,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="text-[11px] text-slate-400 pt-1 leading-snug">
                      Coins drop in weighted multiples of 10 from 50 to 5,000. Stardust &amp; Shadow stay exclusive Super Legendary unlocks.
                    </p>
                  </div>

                  {/* Relic Collection Snapshot */}
                  <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 space-y-2">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="text-slate-200 font-medium">Celestial Relics</span>
                      <span className="text-amber-200 font-semibold">{celestialCount}/5</span>
                    </div>
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="text-slate-200 font-medium">Void Relics</span>
                      <span className="text-violet-300 font-semibold">{voidCount}/5</span>
                    </div>
                    {onOpenCollection && (
                      <button
                        type="button"
                        onClick={onOpenCollection}
                        className="w-full mt-1 py-1.5 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white cursor-pointer"
                      >
                        Open Collection Hub
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === 'history' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">
                  Recent Mystery Box Rewards
                </h3>
                <span className="text-xs text-slate-400 tabular-nums">
                  Last {save.mysteryBoxHistory.length} / 25
                </span>
              </div>
              {save.mysteryBoxHistory.length === 0 ? (
                <div className="p-8 rounded-xl border border-dashed border-white/15 text-center text-xs text-slate-400">
                  No rewards opened yet. Open a Mystery Box to start tracking your drops.
                </div>
              ) : (
                save.mysteryBoxHistory.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white truncate">
                          {item.label}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase shrink-0 ${
                            item.isDuplicate
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                          }`}
                        >
                          {item.isDuplicate ? 'Dup' : 'New'}
                        </span>
                      </div>
                      {item.subLabel && (
                        <div className="text-xs text-slate-400 mt-0.5 truncate">
                          {item.subLabel}
                        </div>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className="text-xs font-bold"
                        style={{ color: RARITY_COLORS[item.rarity] }}
                      >
                        {item.rarity}
                      </div>
                      {item.timestamp && (
                        <div className="text-[11px] text-slate-500 inline-flex items-center gap-1 mt-0.5 tabular-nums">
                          <Clock className="w-3 h-3" />
                          {formatTime(item.timestamp)}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'missions' && (
            <div className="space-y-2.5">
              <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-400/25 flex items-center justify-between gap-2 text-xs text-cyan-100">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Shield className="w-4 h-4 text-cyan-300 shrink-0" />
                  <span>
                    Every <strong>Level-Up</strong> milestone also awards <strong>+1 Hoverboard Use</strong>.
                  </span>
                </span>
                <span className="font-mono font-bold text-white tabular-nums shrink-0">
                  Lvl {save.level}
                </span>
              </div>
              {MISSIONS.map((m) => {
                const prog = Math.min(m.target, save.missionProgress[m.id] ?? 0);
                const pct = Math.round((prog / m.target) * 100);
                const done = prog >= m.target;
                const claimed = save.claimedMissions.includes(m.id);

                return (
                  <div
                    key={m.id}
                    className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center gap-3"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-white truncate">
                          {m.title}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-slate-300 shrink-0">
                          {prog} / {m.target} {m.unit}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-cyan-400 transition-transform origin-left"
                          style={{ transform: `scaleX(${pct / 100})` }}
                        />
                      </div>
                      <div className="mt-1.5 text-xs text-slate-400 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>Reward: {m.rewardCoins} coins · {m.rewardXp} XP</span>
                        {m.rewardHoverboardUses ? (
                          <span className="text-cyan-300 font-semibold">
                            · +{m.rewardHoverboardUses} Hoverboard {m.rewardHoverboardUses === 1 ? 'Use' : 'Uses'}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="shrink-0">
                      {claimed ? (
                        <span className="inline-flex items-center gap-1 text-xs text-emerald-400 font-medium px-3 py-1.5">
                          <Check className="w-3.5 h-3.5" />
                          Claimed
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onClaimMission(m.id)}
                          disabled={!done}
                          className="px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                        >
                          {done ? 'Claim' : 'In Progress'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
