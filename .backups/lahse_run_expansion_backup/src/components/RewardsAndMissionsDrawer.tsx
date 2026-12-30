import { useState } from 'react';
import { Check, Gift, X } from 'lucide-react';
import { MISSIONS, MYSTERY_ODDS, RARITY_COLORS } from '../game/catalog';
import { MysteryReward, SaveData } from '../game/types';

interface Props {
  save: SaveData;
  canClaimDaily: boolean;
  onClaimDaily: () => void;
  onOpenMysteryBox: () => MysteryReward | null;
  onClaimMission: (missionId: string) => void;
  onClose: () => void;
}

export function RewardsAndMissionsDrawer({
  save,
  canClaimDaily,
  onClaimDaily,
  onOpenMysteryBox,
  onClaimMission,
  onClose,
}: Props) {
  const [lastReward, setLastReward] = useState<MysteryReward | null>(null);
  const [opening, setOpening] = useState(false);

  const handleOpen = () => {
    if (save.mysteryBoxes <= 0 || opening) return;
    setOpening(true);
    setLastReward(null);
    window.setTimeout(() => {
      const reward = onOpenMysteryBox();
      setLastReward(reward);
      setOpening(false);
    }, 320);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/55">
      <div className="hud-panel w-full max-w-3xl max-h-[86vh] rounded-2xl flex flex-col overflow-hidden text-slate-100">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Rewards & Missions
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
              {save.coins} coins · {save.mysteryBoxes} mystery boxes ready · Streak {save.dailyStreak} days
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rewards"
            className="p-2 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto hud-scroll px-6 py-5 space-y-6">
          {/* Daily Reward & Mystery Box Row */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 flex flex-col justify-between gap-3">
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
                {canClaimDaily ? 'Claim Daily Bonus (+180 coins)' : 'Claimed Today'}
              </button>
            </div>

            <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-white">Mystery Box</h3>
                  <p className="text-xs text-slate-400 mt-1 tabular-nums">
                    Available: {save.mysteryBoxes}
                  </p>
                </div>
                <Gift className="w-5 h-5 text-violet-400 shrink-0" />
              </div>

              {lastReward && (
                <div
                  className="animate-reveal p-2.5 rounded-lg bg-black/35 border text-xs flex items-center justify-between"
                  style={{ borderColor: RARITY_COLORS[lastReward.rarity] }}
                >
                  <span className="font-semibold text-white">{lastReward.label}</span>
                  <span style={{ color: RARITY_COLORS[lastReward.rarity] }}>
                    {lastReward.rarity}
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={handleOpen}
                disabled={save.mysteryBoxes <= 0 || opening}
                className="w-full py-2 px-4 rounded-lg bg-violet-500 hover:bg-violet-400 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
              >
                {opening ? 'Opening...' : save.mysteryBoxes > 0 ? 'Open Mystery Box' : 'Find Boxes on the Track'}
              </button>
            </div>
          </div>

          {/* Transparent Odds */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 pb-4 border-b border-white/10 tabular-nums">
            <span className="text-slate-300 font-medium">Drop Odds:</span>
            {MYSTERY_ODDS.map((o) => (
              <span key={o.rarity}>
                <span style={{ color: o.color }}>{o.rarity}</span> {o.chance}%
              </span>
            ))}
          </div>

          {/* Missions */}
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Active Missions</h3>
            <div className="space-y-2.5">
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
                      <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
                        Reward: {m.rewardCoins} coins · {m.rewardXp} XP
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
          </div>
        </div>
      </div>
    </div>
  );
}
