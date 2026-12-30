import { X } from 'lucide-react';
import {
  GameSettings,
  GraphicsQuality,
  RhythmIntensity,
  VisualIntensity,
} from '../game/types';

interface Props {
  settings: GameSettings;
  isTouchPlatform: boolean;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export function SettingsDrawer({
  settings,
  isTouchPlatform,
  onChange,
  onClose,
}: Props) {
  const update = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/55">
      <div className="hud-panel w-full max-w-2xl max-h-[86vh] rounded-2xl flex flex-col overflow-hidden text-slate-100">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Settings</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Rhythm sync, swipe controls, graphics, and comfort
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto hud-scroll px-6 py-5 space-y-6">
          {/* Rhythm Mode & Reactions */}
          <section className="space-y-3 pb-5 border-b border-white/10">
            <h3 className="text-sm font-semibold text-white">Rhythm Synchronisation</h3>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-300">Rhythm Intensity</span>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-white/5">
                {(['low', 'medium', 'high', 'extreme'] as RhythmIntensity[]).map(
                  (preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => update('rhythmIntensity', preset)}
                      className={`px-3 py-1 rounded text-xs font-medium capitalize transition-colors cursor-pointer ${
                        settings.rhythmIntensity === preset
                          ? 'bg-white text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {preset}
                    </button>
                  ),
                )}
              </div>
            </div>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-xs font-medium text-white">Dynamic Rhythm Speed Changes</div>
                <div className="text-xs text-slate-400">
                  Smoothly boosts speed during drops and softens on breakdowns (music pitch stays 1.0x)
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.rhythmSpeedChanges}
                onChange={(e) => update('rhythmSpeedChanges', e.target.checked)}
                className="w-4 h-4 accent-amber-500 cursor-pointer"
              />
            </label>
          </section>

          {/* Controls */}
          <section className="space-y-3 pb-5 border-b border-white/10">
            <h3 className="text-sm font-semibold text-white">Controls</h3>
            <p className="text-xs text-slate-400">
              {isTouchPlatform
                ? 'Active input: Touch swipe gestures (Left / Right lanes, Up jump, Down slide). Gameplay screen stays unobstructed with no permanent movement buttons.'
                : 'Active input: Keyboard (A/D or Left/Right arrows, W/Up/Space jump, S/Down slide) plus mouse drag swipe gestures.'}
            </p>
            <SliderRow
              label="Swipe Sensitivity"
              value={settings.swipeSensitivity}
              min={0.5}
              max={1.8}
              step={0.05}
              display={`${Math.round(settings.swipeSensitivity * 100)}%`}
              onChange={(v) => update('swipeSensitivity', v)}
            />
            <SliderRow
              label="Song Speed Multiplier"
              value={settings.speedMultiplier}
              min={0.8}
              max={1.25}
              step={0.05}
              display={`${settings.speedMultiplier.toFixed(2)}x`}
              onChange={(v) => update('speedMultiplier', v)}
            />
          </section>

          {/* Audio & Beat Calibration */}
          <section className="space-y-3 pb-5 border-b border-white/10">
            <h3 className="text-sm font-semibold text-white">Audio & Sync</h3>
            <SliderRow
              label="Music Volume"
              value={settings.musicVolume}
              min={0}
              max={1}
              step={0.02}
              display={`${Math.round(settings.musicVolume * 100)}%`}
              onChange={(v) => update('musicVolume', v)}
            />
            <SliderRow
              label="Sound Effects"
              value={settings.sfxVolume}
              min={0}
              max={1}
              step={0.02}
              display={`${Math.round(settings.sfxVolume * 100)}%`}
              onChange={(v) => update('sfxVolume', v)}
            />
            <SliderRow
              label="Audio Latency Calibration"
              value={settings.latencyOffsetMs}
              min={-200}
              max={200}
              step={5}
              display={`${settings.latencyOffsetMs > 0 ? '+' : ''}${settings.latencyOffsetMs} ms`}
              onChange={(v) => update('latencyOffsetMs', v)}
            />
          </section>

          {/* Camera & Comfort */}
          <section className="space-y-4">
            <h3 className="text-sm font-semibold text-white">Graphics & Comfort</h3>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-300">Graphics Quality</span>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-white/5">
                {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => update('graphicsQuality', q)}
                    className={`px-3 py-1 rounded text-xs font-medium capitalize transition-colors cursor-pointer ${
                      settings.graphicsQuality === q
                        ? 'bg-white text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-300">Visual Effects Intensity</span>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-white/5">
                {(['calm', 'balanced', 'energetic', 'extreme'] as VisualIntensity[]).map(
                  (preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => update('visualIntensity', preset)}
                      className={`px-3 py-1 rounded text-xs font-medium capitalize transition-colors cursor-pointer ${
                        settings.visualIntensity === preset
                          ? 'bg-white text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {preset}
                    </button>
                  ),
                )}
              </div>
            </div>

            <SliderRow
              label="Camera Shake"
              value={settings.cameraShake}
              min={0}
              max={1}
              step={0.05}
              display={`${Math.round(settings.cameraShake * 100)}%`}
              onChange={(v) => update('cameraShake', v)}
            />

            <SliderRow
              label="Camera Tilt Sensitivity"
              value={settings.cameraSensitivity}
              min={0}
              max={1.4}
              step={0.05}
              display={`${Math.round(settings.cameraSensitivity * 100)}%`}
              onChange={(v) => update('cameraSensitivity', v)}
            />

            <label className="flex items-center justify-between gap-4 cursor-pointer pt-1">
              <div>
                <div className="text-xs font-medium text-white">Reduced Motion Mode</div>
                <div className="text-xs text-slate-400">
                  Disables background trembling, drop particle bursts, FOV surges, and camera tilt
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.reducedMotion}
                onChange={(e) => update('reducedMotion', e.target.checked)}
                className="w-4 h-4 accent-amber-500 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer pt-1">
              <div>
                <div className="text-xs font-medium text-white">Reduced Flashing Mode</div>
                <div className="text-xs text-slate-400">
                  Softens beat-drop light flashes and disables screen shake
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.reducedFlashing}
                onChange={(e) => update('reducedFlashing', e.target.checked)}
                className="w-4 h-4 accent-amber-500 cursor-pointer"
              />
            </label>
          </section>
        </div>
      </div>
    </div>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-xs text-slate-300 whitespace-nowrap">{label}</span>
      <div className="flex items-center gap-3 flex-1 max-w-xs">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="lahse-range flex-1"
        />
        <span className="text-xs font-mono tabular-nums text-amber-400 w-16 text-right shrink-0">
          {display}
        </span>
      </div>
    </div>
  );
}
