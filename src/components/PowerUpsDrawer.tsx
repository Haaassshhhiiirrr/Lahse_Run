import {
  ArrowUpCircle,
  Cable,
  Clock,
  Coins,
  Flame,
  Magnet,
  Music,
  Rocket,
  Shield,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { getPowerUpDuration, POWERUP_CATALOG } from '../game/catalog';
import { PowerUpType } from '../game/types';

const ICONS: Record<PowerUpType, React.ReactNode> = {
  magnet: <Magnet className="w-4 h-4" />,
  shield: <Shield className="w-4 h-4" />,
  headstart: <Rocket className="w-4 h-4" />,
  multiplier: <TrendingUp className="w-4 h-4" />,
  double_coins: <Coins className="w-4 h-4" />,
  speed_boost: <Flame className="w-4 h-4" />,
  rhythm_boost: <Music className="w-4 h-4" />,
  slow_motion: <Clock className="w-4 h-4" />,
  stardust_trail: <Sparkles className="w-4 h-4" />,
  zipline: <Cable className="w-4 h-4" />,
  spring: <ArrowUpCircle className="w-4 h-4" />,
};

interface Props {
  levels: Record<PowerUpType, number>;
  coins: number;
  onUpgrade: (type: PowerUpType) => void;
  onClose: () => void;
}

export function PowerUpsDrawer({ levels, coins, onUpgrade, onClose }: Props) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/60">
      <div className="hud-panel w-full max-w-4xl max-h-[86vh] rounded-2xl flex flex-col overflow-hidden text-slate-100">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Power-Ups & Upgrades
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
              Upgrade each power-up up to Level 5 (Maximum) · {coins.toLocaleString()} coins available
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close power-ups"
            className="p-2 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto hud-scroll p-6 grid sm:grid-cols-2 gap-4">
          {POWERUP_CATALOG.map((p) => {
            const level = Math.max(1, Math.min(5, levels[p.type] ?? 1));
            const isMax = level >= 5;
            const cost = isMax ? 0 : p.upgradeCosts[level - 1];
            const currentDur = getPowerUpDuration(p.type, level);
            const nextBenefit = isMax
              ? 'Maximum level reached'
              : `Next: ${p.levelBenefitLabel(level + 1)}`;

            return (
              <div
                key={p.type}
                className="p-4 rounded-xl bg-white/[0.03] border border-white/10 flex flex-col justify-between gap-3.5"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-950 shrink-0"
                        style={{ backgroundColor: p.color }}
                      >
                        {ICONS[p.type]}
                      </div>
                      <div>
                        <h3 className="font-display text-sm font-bold text-white">
                          {p.name}
                        </h3>
                        <p className="text-xs text-slate-400 tabular-nums">
                          Level {level} / 5 · {currentDur.toFixed(1)}s base
                        </p>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    {p.description}
                  </p>

                  {/* Level 1-5 pip bar */}
                  <div className="flex items-center gap-1.5 pt-1">
                    {[1, 2, 3, 4, 5].map((lv) => (
                      <div
                        key={lv}
                        className="h-1.5 flex-1 rounded-full"
                        style={{
                          backgroundColor:
                            lv <= level ? p.color : 'rgba(255,255,255,0.12)',
                        }}
                      />
                    ))}
                  </div>

                  <p className="text-xs text-slate-400 tabular-nums">
                    {nextBenefit}
                  </p>
                </div>

                {isMax ? (
                  <div className="w-full py-2 px-4 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-semibold text-center">
                    Max Level (5)
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onUpgrade(p.type)}
                    disabled={coins < cost}
                    className="w-full py-2 px-4 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-300 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed tabular-nums"
                  >
                    Upgrade to Level {level + 1} · {cost.toLocaleString()} coins
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
