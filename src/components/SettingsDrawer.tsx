import { Cloud, CloudOff, LogOut, RefreshCw, ShieldCheck, X } from 'lucide-react';
import {
  AuthProviderId,
  CloudSyncState,
  getAuthProvidersStatus,
} from '../game/cloudSave';
import {
  GameSettings,
  GraphicsQuality,
  RhythmIntensity,
  VisualIntensity,
} from '../game/types';

interface Props {
  settings: GameSettings;
  isTouchPlatform: boolean;
  cloudSync: CloudSyncState;
  cloudNotice: string | null;
  onProviderSignIn: (provider: Exclude<AuthProviderId, 'guest'>) => void;
  onSyncNow: () => void;
  onSignOut: () => void;
  onResolveConflict: (choice: 'merge' | 'keep_local' | 'use_cloud') => void;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export function SettingsDrawer({
  settings,
  isTouchPlatform,
  cloudSync,
  cloudNotice,
  onProviderSignIn,
  onSyncNow,
  onSignOut,
  onResolveConflict,
  onChange,
  onClose,
}: Props) {
  const providers = getAuthProvidersStatus();
  const statusLabel =
    cloudSync.status === 'connected'
      ? 'Connected'
      : cloudSync.status === 'syncing'
        ? 'Syncing'
        : 'Guest';
  const lastSyncDisplay = cloudSync.lastSyncedAt
    ? new Date(cloudSync.lastSyncedAt).toLocaleString()
    : 'Never (local save active)';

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
          {/* Account & Cloud Save */}
          <section className="space-y-3 pb-5 border-b border-white/10">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  {cloudSync.backendConfigured ? (
                    <Cloud className="w-4 h-4 text-cyan-400" />
                  ) : (
                    <CloudOff className="w-4 h-4 text-amber-400" />
                  )}
                  Account & Cloud Save
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {cloudSync.backendConfigured
                    ? 'Link your guest progress to keep it synced across devices.'
                    : 'Supabase cloud backend is not configured yet. Your guest progress is saved safely on this device.'}
                </p>
              </div>
              <span
                className={`text-[11px] font-semibold uppercase tracking-wide shrink-0 ${
                  cloudSync.status === 'connected'
                    ? 'text-emerald-400'
                    : cloudSync.status === 'syncing'
                      ? 'text-cyan-400'
                      : 'text-amber-300'
                }`}
              >
                {statusLabel}
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-lg bg-white/[0.04] border border-white/10 px-3 py-2">
                <div className="text-slate-400">Account Mode</div>
                <div className="text-white font-medium mt-0.5">
                  {cloudSync.status === 'connected'
                    ? cloudSync.displayName ?? cloudSync.email ?? cloudSync.provider
                    : 'Continue as Guest (Local Save)'}
                </div>
              </div>
              <div className="rounded-lg bg-white/[0.04] border border-white/10 px-3 py-2">
                <div className="text-slate-400">Last Cloud Sync</div>
                <div className="text-white font-medium mt-0.5">{lastSyncDisplay}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {providers.map((provider) => (
                <button
                  key={provider.id}
                  type="button"
                  onClick={() => onProviderSignIn(provider.id)}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                    provider.configured
                      ? 'bg-white/10 hover:bg-white/15 border-white/20 text-white'
                      : 'bg-white/[0.03] hover:bg-white/[0.06] border-white/10 text-slate-300'
                  }`}
                >
                  <span className="font-medium truncate">Continue with {provider.label}</span>
                  <span
                    className={`text-[10px] shrink-0 ${
                      provider.configured ? 'text-emerald-300' : 'text-amber-300/90'
                    }`}
                  >
                    {provider.configured ? 'Ready' : 'Setup required'}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onSyncNow}
                disabled={cloudSync.status === 'syncing'}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-medium text-white disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${cloudSync.status === 'syncing' ? 'animate-spin' : ''}`}
                />
                Sync Now
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                {cloudSync.status === 'connected' ? 'Safe Sign Out' : 'Stay in Guest Mode'}
              </button>
            </div>

            {(cloudNotice || cloudSync.lastError) && (
              <div className="rounded-lg border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-100 flex items-start gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                <span>{cloudNotice ?? cloudSync.lastError}</span>
              </div>
            )}

            {cloudSync.pendingConflict && (
              <div className="rounded-lg border border-cyan-400/35 bg-cyan-950/50 p-3 space-y-2 text-xs">
                <div className="font-semibold text-cyan-200">Cloud Save Conflict Detected</div>
                <p className="text-slate-300 text-[11px]">
                  {cloudSync.pendingConflict.decision.reason} Choose how to proceed safely:
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onResolveConflict('merge')}
                    className="px-2.5 py-1 rounded bg-cyan-400 text-slate-950 font-semibold cursor-pointer"
                  >
                    Merge Progress
                  </button>
                  <button
                    type="button"
                    onClick={() => onResolveConflict('use_cloud')}
                    className="px-2.5 py-1 rounded bg-white/10 text-white border border-white/15 cursor-pointer"
                  >
                    Use Cloud Save
                  </button>
                  <button
                    type="button"
                    onClick={() => onResolveConflict('keep_local')}
                    className="px-2.5 py-1 rounded bg-white/10 text-white border border-white/15 cursor-pointer"
                  >
                    Keep Local Save
                  </button>
                </div>
              </div>
            )}
          </section>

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
                ? 'Active input: Touch swipe gestures (Left / Right lanes, Up jump, Down slide) + Double-tap anywhere to activate your equipped Hoverboard.'
                : 'Active input: Keyboard (A/D or Arrows, W/Up/Space jump, S/Down slide) + Double-click or custom shortcut for Hoverboard and Character Ability.'}
            </p>
            <div className="grid sm:grid-cols-3 gap-3 pt-1">
              <label className="flex items-center justify-between gap-3 rounded-lg bg-white/[0.04] border border-white/10 px-3 py-2 text-xs">
                <span className="text-slate-300">Hoverboard Key</span>
                <select
                  value={settings.hoverboardKey}
                  onChange={(e) => update('hoverboardKey', e.target.value)}
                  className="bg-slate-900 border border-white/15 rounded px-2 py-1 text-amber-300 font-mono uppercase cursor-pointer"
                >
                  {['h', 'b', 'shift', 'z', 'x', 'c'].map((k) => (
                    <option key={k} value={k}>
                      {k.toUpperCase()}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center justify-between gap-3 rounded-lg bg-white/[0.04] border border-white/10 px-3 py-2 text-xs">
                <span className="text-slate-300">Board Power</span>
                <select
                  value={settings.superpowerKey}
                  onChange={(e) => update('superpowerKey', e.target.value)}
                  className="bg-slate-900 border border-white/15 rounded px-2 py-1 text-violet-300 font-mono uppercase cursor-pointer"
                >
                  {['f', 'r', 't', 'g', 'v'].map((k) => (
                    <option key={k} value={k}>
                      {k.toUpperCase()}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center justify-between gap-3 rounded-lg bg-white/[0.04] border border-white/10 px-3 py-2 text-xs">
                <span className="text-slate-300">Char Ability</span>
                <select
                  value={settings.abilityKey}
                  onChange={(e) => update('abilityKey', e.target.value)}
                  className="bg-slate-900 border border-white/15 rounded px-2 py-1 text-cyan-300 font-mono uppercase cursor-pointer"
                >
                  {['e', 'q', 'tab'].map((k) => (
                    <option key={k} value={k}>
                      {k.toUpperCase()}
                    </option>
                  ))}
                </select>
              </label>
            </div>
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
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-300">Graphics Quality</span>
                <div className="flex items-center gap-1 p-1 rounded-lg bg-white/5 overflow-x-auto max-w-full">
                  {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => update('graphicsQuality', q)}
                      className={`px-3 py-1 rounded text-xs font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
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
              <p className="text-[11px] text-slate-400">
                {settings.graphicsQuality === 'low'
                  ? 'Battery saver · soft contact shadows, lightweight lighting'
                  : settings.graphicsQuality === 'medium'
                    ? 'Balanced mobile · soft shadows, PBR detail, dynamic caustics'
                    : settings.graphicsQuality === 'high'
                      ? 'Cinematic · soft shadows, selective bloom, planar water reflections'
                      : 'Maximum fidelity · 2K soft shadows, full reflections, rich bloom & anisotropy'}
              </p>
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
