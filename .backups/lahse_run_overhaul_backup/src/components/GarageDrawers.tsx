import { useState } from 'react';
import { Check, Lock, X } from 'lucide-react';
import { CHARACTERS, ENVIRONMENTS, RARITY_COLORS } from '../game/catalog';
import { CharacterConfig, EnvironmentConfig, EnvironmentId } from '../game/types';
import { CharacterPreview3D } from './CharacterPreview3D';

export function CharactersDrawer({
  selectedId,
  unlockedIds,
  coins,
  onSelect,
  onUnlock,
  onClose,
}: {
  selectedId: string;
  unlockedIds: string[];
  coins: number;
  onSelect: (c: CharacterConfig) => void;
  onUnlock: (c: CharacterConfig) => void;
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

  const list = CHARACTERS.filter((c) =>
    filter === 'all' ? true : c.gender === filter,
  );

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/62">
      <div className="hud-panel w-full max-w-5xl max-h-[88vh] rounded-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Characters (15)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
              7 Female · 8 Male · Including Super Legendary Stardust & Shadow · {coins.toLocaleString()} coins
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-0.5 p-1 rounded-lg bg-white/5">
              {(['all', 'female', 'male'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`px-3 py-1 rounded text-xs font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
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
              className="p-2 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Split Showcase + Roster */}
        <div className="flex-1 overflow-hidden grid md:grid-cols-12">
          {/* Left: Rotating 3D Showcase */}
          <div className="md:col-span-5 p-5 border-b md:border-b-0 md:border-r border-white/10 flex flex-col gap-3.5 overflow-y-auto hud-scroll">
            <CharacterPreview3D character={inspected} />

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
              <p className="text-xs text-cyan-300 font-medium pt-1">
                {inspected.perkLabel}
              </p>
            </div>

            <div className="mt-auto pt-2">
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
            </div>
          </div>

          {/* Right: 15-Character Roster Grid */}
          <div className="md:col-span-7 p-4 overflow-y-auto hud-scroll grid sm:grid-cols-2 gap-2.5 content-start">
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
  onSelect,
  onUnlock,
  onClose,
}: {
  selectedId: EnvironmentId;
  unlockedIds: EnvironmentId[];
  coins: number;
  onSelect: (e: EnvironmentConfig) => void;
  onUnlock: (e: EnvironmentConfig) => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/62">
      <div className="hud-panel w-full max-w-5xl max-h-[88vh] rounded-2xl flex flex-col overflow-hidden text-slate-100">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Worlds (10)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
              Distinct music-reactive environments from horror forests to cosmic skies · {coins.toLocaleString()} coins
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close worlds"
            className="p-2 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto hud-scroll p-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {ENVIRONMENTS.map((env, idx) => {
            const isUnlocked = unlockedIds.includes(env.id);
            const isSelected = selectedId === env.id;
            return (
              <div
                key={env.id}
                className={`rounded-xl border overflow-hidden flex flex-col justify-between transition-colors ${
                  isSelected
                    ? 'bg-white/10 border-amber-400/65'
                    : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06]'
                }`}
              >
                <div>
                  <div
                    className="h-24 w-full relative"
                    style={{
                      background: `linear-gradient(180deg, ${env.skyTop} 0%, ${env.skyBottom} 64%, ${env.accentPrimary} 100%)`,
                    }}
                  />
                  <div className="p-4 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-display text-sm font-bold text-white truncate">
                        {String(idx + 1).padStart(2, '0')}. {env.name}
                      </h3>
                      <span className="text-xs tabular-nums text-amber-300 shrink-0">
                        {env.unlockCost === 0
                          ? 'Free'
                          : isUnlocked
                            ? 'Owned'
                            : env.unlockCost.toLocaleString()}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {env.atmosphere} · {env.genreMatch}
                    </p>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {env.tagline}
                    </p>
                    <p className="text-[11px] text-cyan-300/90 leading-snug pt-0.5">
                      {env.reactionSummary}
                    </p>
                  </div>
                </div>
                <div className="px-4 pb-4">
                  {isUnlocked ? (
                    <button
                      type="button"
                      onClick={() => onSelect(env)}
                      className={`w-full py-2 px-4 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                          : 'bg-white text-slate-950 hover:bg-slate-200'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                      {isSelected ? 'Active World' : 'Enter World'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onUnlock(env)}
                      disabled={coins < env.unlockCost}
                      className="w-full py-2 px-4 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed tabular-nums"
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
