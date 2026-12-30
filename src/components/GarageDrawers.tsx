import { useState } from 'react';
import { ArrowLeft, Check, Lock, ShoppingBag, X } from 'lucide-react';
import { CHARACTERS, ENVIRONMENTS, getWorldTier, RARITY_COLORS } from '../game/catalog';
import { CELESTIAL_RELICS, VOID_RELICS } from '../game/collectibles';
import { getOutfitsForCharacter, OUTFIT_MAP } from '../game/outfits';
import { CharacterConfig, EnvironmentConfig, EnvironmentId } from '../game/types';
import { CharacterPreview3D } from './CharacterPreview3D';

export function CharactersDrawer({
  selectedId,
  unlockedIds,
  coins,
  rhythmNotes,
  unlockedOutfits = [],
  equippedOutfits = {},
  onSelect,
  onUnlock,
  onOpenStore,
  onBack,
  onClose,
}: {
  selectedId: string;
  unlockedIds: string[];
  coins: number;
  rhythmNotes: number;
  unlockedOutfits?: string[];
  equippedOutfits?: Record<string, string>;
  onSelect: (c: CharacterConfig) => void;
  onUnlock: (c: CharacterConfig) => void;
  onOpenStore?: (characterId: string) => void;
  onBack?: () => void;
  onClose: () => void;
}) {
  const [filter, setFilter] = useState<'all' | 'female' | 'male'>('all');
  const [inspectedId, setInspectedId] = useState<string>(selectedId);

  const inspected =
    CHARACTERS.find((c) => c.id === inspectedId) ??
    CHARACTERS.find((c) => c.id === selectedId) ??
    CHARACTERS[0];

  const isInspectedUnlocked = unlockedIds.includes(inspected.id);
  const isInspectedEquipped = selectedId === inspected.id;
  const inspectedOutfitId = equippedOutfits[inspected.id];
  const inspectedOutfit =
    inspectedOutfitId &&
    unlockedOutfits.includes(inspectedOutfitId) &&
    OUTFIT_MAP[inspectedOutfitId]?.characterId === inspected.id
      ? OUTFIT_MAP[inspectedOutfitId]
      : null;
  const charOutfitsCount = getOutfitsForCharacter(inspected.id).length;

  const list = CHARACTERS.filter((c) =>
    filter === 'all' ? true : c.gender === filter,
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
        aria-label="Characters"
        className="hud-panel safe-modal-panel w-full max-w-5xl rounded-2xl flex flex-col overflow-hidden text-slate-100"
      >
        {/* Pinned Header */}
        <div className="shrink-0 px-4 sm:px-6 py-3 sm:py-4 border-b border-white/10 space-y-2.5 sm:space-y-0 sm:flex sm:items-center sm:justify-between sm:gap-4">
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
                  Characters (15)
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5 tabular-nums truncate">
                  7 Female · 8 Male · {coins.toLocaleString()} coins · {rhythmNotes.toLocaleString()} notes
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close characters"
              className="sm:hidden p-2 -mr-1 rounded-lg bg-white/5 hover:bg-white/15 text-slate-100 cursor-pointer touch-manipulation shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-3">
            <div className="flex items-center gap-0.5 p-1 rounded-lg bg-white/5 overflow-x-auto hud-scroll-x">
              {(['all', 'female', 'male'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`px-3 py-1.5 sm:py-1 rounded text-xs font-medium capitalize transition-colors cursor-pointer touch-manipulation whitespace-nowrap shrink-0 ${
                    filter === tab
                      ? 'bg-white text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close characters"
              className="hidden sm:inline-flex p-2 rounded-lg bg-white/5 hover:bg-white/15 text-slate-200 cursor-pointer touch-manipulation shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Split Showcase + Roster (single smooth scroll on mobile, split scroll on desktop) */}
        <div className="flex-1 min-h-0 overflow-y-auto md:overflow-hidden hud-scroll flex flex-col md:grid md:grid-cols-12">
          {/* Left: Rotating 3D Showcase */}
          <div className="md:col-span-5 p-4 sm:p-5 border-b md:border-b-0 md:border-r border-white/10 flex flex-col gap-3.5 md:overflow-y-auto md:hud-scroll shrink-0">
            <CharacterPreview3D character={inspected} outfit={inspectedOutfit} />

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
              <p className="text-xs text-slate-400">
                {inspected.title} · {inspected.personality}
              </p>
              <p className="text-xs text-slate-200 leading-relaxed pt-1">
                {inspected.description}
              </p>
              <div
                className={`rounded-lg p-2.5 mt-1 border text-xs ${
                  inspected.abilityId !== 'none'
                    ? 'bg-violet-500/12 border-violet-400/40 text-violet-100'
                    : 'bg-white/[0.03] border-white/10 text-slate-300'
                }`}
              >
                <div className="font-semibold">
                  {inspected.abilityId !== 'none'
                    ? `Exclusive Ability: ${inspected.abilityName?.toUpperCase()} (${inspected.abilityDurationSec}s · ${inspected.abilityCooldownSec}s CD)`
                    : 'Style & Animation Identity'}
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                  {inspected.abilityId !== 'none'
                    ? inspected.abilityDescription
                    : 'Unique outfit, particles, and animations — equip a Hoverboard for active riding abilities.'}
                </div>
              </div>
            </div>

            <div className="mt-auto pt-2 space-y-2">
              {isInspectedUnlocked ? (
                <button
                  type="button"
                  onClick={() => onSelect(inspected)}
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    isInspectedEquipped
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                      : 'bg-white text-slate-950 hover:bg-slate-200'
                  }`}
                >
                  {isInspectedEquipped && <Check className="w-3.5 h-3.5" />}
                  {isInspectedEquipped ? 'Equipped' : `Equip ${inspected.name}`}
                </button>
              ) : inspected.rhythmNotesCost ? (
                <>
                  <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                    <div
                      className={`rounded-lg px-2.5 py-1.5 border ${
                        coins >= inspected.unlockCost
                          ? 'bg-emerald-500/10 border-emerald-400/35 text-emerald-300'
                          : 'bg-white/[0.03] border-white/10 text-amber-300'
                      }`}
                    >
                      <div className="text-[10px] text-slate-400">Coins required</div>
                      <div className="font-semibold">
                        {coins.toLocaleString()} / {inspected.unlockCost.toLocaleString()}
                      </div>
                    </div>
                    <div
                      className={`rounded-lg px-2.5 py-1.5 border ${
                        rhythmNotes >= inspected.rhythmNotesCost
                          ? 'bg-emerald-500/10 border-emerald-400/35 text-emerald-300'
                          : 'bg-white/[0.03] border-white/10 text-cyan-300'
                      }`}
                    >
                      <div className="text-[10px] text-slate-400">Rhythm Notes</div>
                      <div className="font-semibold">
                        {rhythmNotes.toLocaleString()} / {inspected.rhythmNotesCost}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUnlock(inspected)}
                    disabled={
                      coins < inspected.unlockCost ||
                      rhythmNotes < inspected.rhythmNotesCost
                    }
                    className="w-full py-2.5 px-4 rounded-xl bg-violet-500/25 hover:bg-violet-500/35 border border-violet-300/45 text-violet-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed tabular-nums"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    Unlock · {inspected.unlockCost.toLocaleString()} Coins + {inspected.rhythmNotesCost} Notes
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => onUnlock(inspected)}
                  disabled={coins < inspected.unlockCost}
                  className="w-full py-2.5 px-4 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed tabular-nums"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Unlock · {inspected.unlockCost.toLocaleString()} coins
                </button>
              )}
              {onOpenStore && (
                <button
                  type="button"
                  onClick={() => onOpenStore(inspected.id)}
                  className="w-full py-2 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer touch-manipulation"
                >
                  <ShoppingBag className="w-3.5 h-3.5 text-amber-300" />
                  Customize Outfits ({charOutfitsCount} in Store)
                </button>
              )}
            </div>
          </div>

          {/* Right: 15-Character Roster Grid */}
          <div className="md:col-span-7 p-4 pb-6 md:overflow-y-auto md:hud-scroll grid sm:grid-cols-2 gap-2.5 auto-rows-max content-start">
            {list.map((char) => {
              const isUnlocked = unlockedIds.includes(char.id);
              const isEquipped = selectedId === char.id;
              const isInspected = inspected.id === char.id;
              return (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => setInspectedId(char.id)}
                  className={`text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-center gap-3 ${
                    isInspected
                      ? char.isSuperLegendary
                        ? 'bg-white/12 border-violet-300/75'
                        : 'bg-white/10 border-amber-400/70'
                      : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06]'
                  }`}
                >
                  <div
                    className="w-10 h-10 rounded-lg shrink-0 border border-white/20"
                    style={{
                      background: `linear-gradient(135deg, ${char.primaryColor}, ${char.accentColor})`,
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-display text-sm font-bold text-white truncate">
                        {char.name}
                      </span>
                      {isEquipped ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : !isUnlocked ? (
                        <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                      ) : null}
                    </div>
                    <div className="text-[11px] tabular-nums flex items-center gap-1.5 truncate mt-0.5">
                      <span style={{ color: RARITY_COLORS[char.rarity] }}>
                        {char.rarity}
                      </span>
                      <span className="text-white/20" aria-hidden="true">·</span>
                      <span className="text-slate-400">
                        {isUnlocked
                          ? 'Owned'
                          : char.rhythmNotesCost
                            ? `${(char.unlockCost / 1000).toFixed(0)}K + ${char.rhythmNotesCost} Notes`
                            : char.unlockCost === 0
                              ? 'Free'
                              : char.unlockCost.toLocaleString()}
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
  );
}

export function WorldsDrawer({
  selectedId,
  unlockedIds,
  coins,
  unlockedRelics = [],
  onSelect,
  onUnlock,
  onOpenCollection,
  onBack,
  onClose,
}: {
  selectedId: EnvironmentId;
  unlockedIds: EnvironmentId[];
  coins: number;
  unlockedRelics?: string[];
  onSelect: (e: EnvironmentConfig) => void;
  onUnlock: (e: EnvironmentConfig) => void;
  onOpenCollection?: () => void;
  onBack?: () => void;
  onClose: () => void;
}) {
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
        aria-label="Worlds"
        className="hud-panel safe-modal-panel w-full max-w-5xl rounded-2xl flex flex-col overflow-hidden text-slate-100"
      >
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
                Worlds ({ENVIRONMENTS.length})
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5 tabular-nums">
                Music-reactive environments &amp; exclusive relic realms · {coins.toLocaleString()} coins
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close worlds"
            className="p-2 -mr-1 rounded-lg bg-white/5 hover:bg-white/15 text-slate-100 cursor-pointer touch-manipulation shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto hud-scroll p-4 sm:p-6 pb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 auto-rows-max content-start">
          {ENVIRONMENTS.map((env, idx) => {
            const isUnlocked = unlockedIds.includes(env.id);
            const isSelected = selectedId === env.id;
            const isRelicExclusive = env.unlockType === 'relics';
            const isStardust = env.id === 'stardust_eternity';
            const isShadows = env.id === 'shadows_realm';
            const relicList =
              env.relicSetId === 'celestial'
                ? CELESTIAL_RELICS
                : env.relicSetId === 'void'
                  ? VOID_RELICS
                  : [];
            const relicCount = relicList.filter((r) => unlockedRelics.includes(r.id)).length;
            const relicSetLabel =
              env.relicSetId === 'celestial' ? 'Celestial Relics' : 'Void Relics';

            return (
              <div
                key={env.id}
                role={isUnlocked ? 'button' : undefined}
                tabIndex={isUnlocked ? 0 : undefined}
                aria-pressed={isUnlocked ? isSelected : undefined}
                onClick={isUnlocked ? () => onSelect(env) : undefined}
                onKeyDown={
                  isUnlocked
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelect(env);
                        }
                      }
                    : undefined
                }
                className={`rounded-xl border overflow-hidden flex flex-col justify-between transition-colors touch-manipulation ${
                  isSelected
                    ? isStardust
                      ? 'bg-violet-950/35 border-amber-200/85 ring-1 ring-amber-200/40'
                      : isShadows
                        ? 'bg-purple-950/40 border-violet-400/85 ring-1 ring-violet-400/40'
                        : 'bg-white/10 border-amber-400/75 ring-1 ring-amber-400/35'
                    : isUnlocked
                      ? 'bg-white/[0.03] border-white/10 hover:bg-white/[0.07] cursor-pointer'
                      : isStardust
                        ? 'bg-indigo-950/20 border-fuchsia-300/25'
                        : isShadows
                          ? 'bg-zinc-950/50 border-violet-500/25'
                          : 'bg-white/[0.025] border-white/10'
                }`}
              >
                <div className="flex flex-col">
                  {/* Visual World Preview Header */}
                  <div
                    className="h-24 w-full shrink-0 relative overflow-hidden"
                    style={{
                      background: `linear-gradient(180deg, ${env.skyTop} 0%, ${env.skyBottom} 64%, ${env.accentPrimary} 100%)`,
                    }}
                  >
                    {/* Animated exclusive celestial ringed moon preview */}
                    {isStardust && (
                      <>
                        <div
                          aria-hidden="true"
                          className="animate-eclipse-shimmer absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-amber-50/90 shadow-[0_0_26px_rgba(253,230,138,0.8)]"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-5 rounded-full border border-amber-200/75 -rotate-12"
                        />
                        <div
                          aria-hidden="true"
                          className="animate-star-drift absolute left-6 top-4 w-1.5 h-1.5 rounded-full bg-amber-100 shadow-[0_0_8px_#fff]"
                        />
                        <div
                          aria-hidden="true"
                          className="animate-star-drift absolute right-8 bottom-5 w-1.5 h-1.5 rounded-full bg-fuchsia-200 shadow-[0_0_8px_#f5d0fe]"
                          style={{ animationDelay: '1.1s' }}
                        />
                      </>
                    )}

                    {/* Animated exclusive dark eclipsed sun preview */}
                    {isShadows && (
                      <>
                        <div
                          aria-hidden="true"
                          className="animate-eclipse-shimmer absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-[#05040d] border-2 border-violet-500 shadow-[0_0_26px_rgba(147,51,234,0.9),0_0_10px_rgba(220,38,38,0.5)]"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-violet-950/65 via-transparent to-transparent"
                        />
                      </>
                    )}

                    {isSelected && (
                      <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-emerald-500 text-slate-950 text-[10px] font-extrabold tracking-wide uppercase">
                        Selected
                      </span>
                    )}
                    {!isUnlocked && isRelicExclusive && (
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/65 border border-white/20 text-[10px] font-bold tracking-wide uppercase text-slate-100">
                        Exclusive
                      </span>
                    )}
                  </div>

                  <div className="p-4 space-y-1.5 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-sm font-bold text-white leading-snug min-w-0">
                        {String(idx + 1).padStart(2, '0')}. {env.name}
                      </h3>
                      <span
                        className={`text-xs tabular-nums shrink-0 font-medium ${
                          isRelicExclusive
                            ? isStardust
                              ? 'text-amber-200'
                              : 'text-violet-300'
                            : 'text-amber-300'
                        }`}
                      >
                        {env.isStarter
                          ? 'Starter · Free'
                          : isUnlocked
                            ? 'Owned'
                            : isRelicExclusive
                              ? `${relicCount}/5 Relics`
                              : `${env.unlockCost.toLocaleString()} coins`}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {getWorldTier(env.unlockCost, env.isStarter, env.unlockType, env.relicSetId)} · {env.atmosphere} · {env.genreMatch}
                    </p>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {env.tagline}
                    </p>
                    <p className="text-[11px] text-cyan-300/90 leading-snug pt-0.5">
                      {env.reactionSummary}
                    </p>

                    {!isUnlocked && isRelicExclusive && (
                      <div className="pt-2 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] tabular-nums">
                          <span className={isStardust ? 'text-amber-200 font-semibold' : 'text-violet-300 font-semibold'}>
                            {relicSetLabel}
                          </span>
                          <span className="text-slate-200 font-mono">
                            {relicCount}/5
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-transform origin-left ${
                              isStardust ? 'bg-gradient-to-r from-fuchsia-300 to-amber-200' : 'bg-gradient-to-r from-violet-500 to-rose-500'
                            }`}
                            style={{ width: `${(relicCount / 5) * 100}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-slate-400 leading-snug">
                          Unlock strictly via Mystery Box relics — cannot be purchased with coins.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-4 pb-4">
                  {isUnlocked ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelect(env);
                      }}
                      className={`w-full py-2 px-4 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer touch-manipulation ${
                        isSelected
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/45'
                          : 'bg-white text-slate-950 hover:bg-slate-200'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                      {isSelected ? 'Active World' : 'Select World'}
                    </button>
                  ) : isRelicExclusive ? (
                    <button
                      type="button"
                      onClick={() => onOpenCollection?.()}
                      className={`w-full py-2 px-4 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer touch-manipulation tabular-nums ${
                        isStardust
                          ? 'bg-fuchsia-500/18 hover:bg-fuchsia-500/28 border-amber-200/45 text-amber-100'
                          : 'bg-violet-500/18 hover:bg-violet-500/28 border-violet-400/45 text-violet-200'
                      }`}
                    >
                      <Lock className="w-3.5 h-3.5" />
                      Collect {relicSetLabel} ({relicCount}/5)
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onUnlock(env)}
                      disabled={coins < env.unlockCost}
                      className="w-full py-2 px-4 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer touch-manipulation disabled:opacity-45 disabled:cursor-not-allowed tabular-nums"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      Unlock · {env.unlockCost.toLocaleString()} coins
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
