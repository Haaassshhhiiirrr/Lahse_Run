import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Gift,
  Globe,
  Music2,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Sparkles,
  User,
} from 'lucide-react';
import {
  CHARACTERS,
  ENVIRONMENT_MAP,
  ENVIRONMENTS,
  MISSIONS,
  MYSTERY_ODDS,
  POWERUP_MAP,
  POWERUP_META,
  TRACKS,
} from './game/catalog';
import { LahseAudioEngine } from './game/audioEngine';
import { LahseInputController } from './game/inputController';
import { loadSave, persistSave, todayKey, xpForNextLevel } from './game/saveSystem';
import {
  CharacterConfig,
  EnvironmentConfig,
  GameMode,
  GameSettings,
  HudSnapshot,
  MenuDrawer,
  MusicTrack,
  MysteryReward,
  PowerUpType,
  Rarity,
  SaveData,
} from './game/types';
import { getCharacterById, LahseWorldEngine } from './game/worldEngine';
import { MusicLibraryDrawer } from './components/MusicLibraryDrawer';
import { RewardsAndMissionsDrawer } from './components/RewardsAndMissionsDrawer';
import { SettingsDrawer } from './components/SettingsDrawer';
import { CharactersDrawer, WorldsDrawer } from './components/GarageDrawers';
import { PowerUpsDrawer } from './components/PowerUpsDrawer';

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'menu',
  mode: 'endless',
  score: 0,
  bestScore: 0,
  distance: 0,
  coins: 0,
  notesCollected: 0,
  speedKmh: 0,
  multiplier: 1,
  streak: 0,
  maxStreak: 0,
  obstaclesDodged: 0,
  perfectCount: 0,
  greatCount: 0,
  goodCount: 0,
  missCount: 0,
  rhythmAccuracy: 100,
  beatPhase: 0,
  beatPulse: 0,
  section: 'intro',
  songProgress: 0,
  songTime: 0,
  songDuration: 150,
  bpm: 124,
  activePowerUps: [],
  hasShield: false,
  reviveUsed: false,
  boxesEarned: 0,
  mysteryBoxFoundThisRun: false,
  judgmentText: null,
  judgmentId: 0,
  xpEarned: 0,
  newBest: false,
};

const MODES: { id: GameMode; label: string }[] = [
  { id: 'endless', label: 'Endless' },
  { id: 'rhythm', label: 'Rhythm' },
  { id: 'song', label: 'Song' },
  { id: 'practice', label: 'Practice' },
];

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<LahseAudioEngine | null>(null);
  const engineRef = useRef<LahseWorldEngine | null>(null);
  const inputRef = useRef<LahseInputController | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [importedTracks, setImportedTracks] = useState<MusicTrack[]>([]);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [mode, setMode] = useState<GameMode>('endless');
  const [activeDrawer, setActiveDrawer] = useState<MenuDrawer>(null);
  const [previewTrackId, setPreviewTrackId] = useState<string | null>(null);
  const [isTouchPlatform, setIsTouchPlatform] = useState(false);

  const saveRef = useRef(save);
  saveRef.current = save;

  const allTracks = useMemo(
    () => [...importedTracks, ...TRACKS],
    [importedTracks],
  );

  const activeTrack = useMemo(
    () =>
      allTracks.find((t) => t.id === save.selectedTrackId) ??
      TRACKS[0],
    [allTracks, save.selectedTrackId],
  );

  const activeTrackRef = useRef(activeTrack);
  activeTrackRef.current = activeTrack;

  const activeEnv = useMemo(
    () => ENVIRONMENT_MAP[save.selectedEnvironmentId] ?? ENVIRONMENTS[0],
    [save.selectedEnvironmentId],
  );

  const activeChar = useMemo(
    () => getCharacterById(save.selectedCharacterId),
    [save.selectedCharacterId],
  );

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      persistSave(next);
      return next;
    });
  }, []);

  // Keep engine synced with mission/run completion
  const handleRunFinished = useCallback(
    (finalHud: HudSnapshot) => {
      const trackId = activeTrackRef.current.id;
      updateSave((prev) => {
        let xp = prev.xp + finalHud.xpEarned;
        let level = prev.level;
        while (xp >= xpForNextLevel(level)) {
          xp -= xpForNextLevel(level);
          level += 1;
        }
        const nextMissionProgress = { ...prev.missionProgress };
        for (const m of MISSIONS) {
          const prevVal = nextMissionProgress[m.id] ?? 0;
          const add =
            m.metric === 'distance'
              ? finalHud.distance
              : m.metric === 'coins'
                ? finalHud.coins
                : m.metric === 'notes'
                  ? finalHud.notesCollected
                  : m.metric === 'dodges'
                    ? finalHud.obstaclesDodged
                    : m.metric === 'perfects'
                      ? finalHud.perfectCount
                      : finalHud.score;
          nextMissionProgress[m.id] = prevVal + add;
        }
        const prevTrackBest = prev.bestByTrack[trackId] ?? 0;
        return {
          ...prev,
          coins: prev.coins + finalHud.coins,
          xp,
          level,
          bestScore: Math.max(prev.bestScore, finalHud.score),
          bestByTrack: {
            ...prev.bestByTrack,
            [trackId]: Math.max(prevTrackBest, finalHud.score),
          },
          mysteryBoxes: prev.mysteryBoxes + finalHud.boxesEarned,
          missionProgress: nextMissionProgress,
          totalRuns: prev.totalRuns + 1,
          totalDistance: prev.totalDistance + finalHud.distance,
        };
      });
    },
    [updateSave],
  );

  // Initialize Three.js world engine, Web Audio engine, and Swipe/Keyboard input controller once
  useEffect(() => {
    const mount = mountRef.current;
    const viewport = viewportRef.current;
    if (!mount || !viewport) return;

    const initial = saveRef.current;
    const audio = new LahseAudioEngine();
    audio.setVolumes(
      initial.settings.musicVolume,
      initial.settings.sfxVolume,
      initial.settings.ambientVolume,
    );
    audio.setLatencyOffsetMs(initial.settings.latencyOffsetMs);
    audioRef.current = audio;

    const engine = new LahseWorldEngine(
      mount,
      audio,
      initial.selectedEnvironmentId,
      getCharacterById(initial.selectedCharacterId),
      initial.settings,
      initial.bestScore,
      {
        onHudUpdate: (snap) => setHud(snap),
        onRunFinished: handleRunFinished,
      },
      initial.powerUpLevels,
    );
    engine.setTrack(activeTrackRef.current);
    engineRef.current = engine;

    const input = new LahseInputController(viewport, {
      onAction: (dir) => {
        engine.handleInput(dir);
      },
      onPauseToggle: () => {
        const phase = engine.getPhase();
        if (phase === 'playing' || phase === 'paused') {
          engine.togglePause();
        }
      },
      onQuickRestart: () => {
        if (engine.getPhase() === 'gameover') {
          engine.startRun(
            mode,
            activeTrackRef.current,
            saveRef.current.selectedEnvironmentId,
          );
        }
      },
      isGameplayActive: () => engine.getPhase() === 'playing',
    });
    input.setSwipeSensitivity(initial.settings.swipeSensitivity);
    setIsTouchPlatform(input.getIsTouchPlatform());
    inputRef.current = input;

    return () => {
      input.dispose();
      engine.dispose();
      audio.dispose();
      inputRef.current = null;
      engineRef.current = null;
      audioRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync settings changes live
  useEffect(() => {
    audioRef.current?.setVolumes(
      save.settings.musicVolume,
      save.settings.sfxVolume,
      save.settings.ambientVolume,
    );
    audioRef.current?.setLatencyOffsetMs(save.settings.latencyOffsetMs);
    engineRef.current?.setSettings(save.settings);
    inputRef.current?.setSwipeSensitivity(save.settings.swipeSensitivity);
  }, [save.settings]);

  useEffect(() => {
    engineRef.current?.setBestScore(save.bestScore);
  }, [save.bestScore]);

  useEffect(() => {
    engineRef.current?.setPowerUpLevels(save.powerUpLevels);
  }, [save.powerUpLevels]);

  const handleStartRun = () => {
    audioRef.current?.unlock();
    audioRef.current?.playUiClick();
    setPreviewTrackId(null);
    setActiveDrawer(null);

    updateSave((prev) => ({
      ...prev,
      recentlyPlayed: [
        activeTrack.id,
        ...prev.recentlyPlayed.filter((id) => id !== activeTrack.id),
      ].slice(0, 12),
    }));

    engineRef.current?.startRun(mode, activeTrack, save.selectedEnvironmentId);
  };

  const handleTogglePreview = (track: MusicTrack) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (previewTrackId === track.id) {
      audio.stopTrack();
      setPreviewTrackId(null);
    } else {
      audio.startTrack(track, { preview: true });
      setPreviewTrackId(track.id);
    }
  };

  const handleSelectTrack = (track: MusicTrack) => {
    audioRef.current?.playUiClick();
    engineRef.current?.setTrack(track);
    updateSave((prev) => ({
      ...prev,
      selectedTrackId: track.id,
      selectedEnvironmentId: prev.unlockedEnvironments.includes(track.environmentId)
        ? track.environmentId
        : prev.selectedEnvironmentId,
      recentlyPlayed: [
        track.id,
        ...prev.recentlyPlayed.filter((id) => id !== track.id),
      ].slice(0, 12),
    }));
    if (save.unlockedEnvironments.includes(track.environmentId)) {
      engineRef.current?.setEnvironment(track.environmentId);
    }
  };

  const handleUnlockTrack = (track: MusicTrack) => {
    if (save.coins < track.unlockCost) return;
    audioRef.current?.playPowerUp();
    updateSave((prev) => ({
      ...prev,
      coins: prev.coins - track.unlockCost,
      unlockedTracks: Array.from(new Set([...prev.unlockedTracks, track.id])),
      selectedTrackId: track.id,
    }));
  };

  const handleImportFile = async (file: File) => {
    const audio = audioRef.current;
    if (!audio) return;
    const meta = await audio.importAudioFile(file);
    const newTrack: MusicTrack = {
      id: meta.id,
      title: meta.title,
      artist: meta.artist,
      genre: 'Imported',
      category: 'imported',
      bpm: meta.bpm,
      durationSec: Math.max(15, meta.durationSec),
      difficulty: meta.bpm >= 140 ? 'Extreme' : meta.bpm >= 126 ? 'Intense' : meta.bpm >= 110 ? 'Balanced' : 'Chill',
      environmentId: save.selectedEnvironmentId,
      accentFrom: '#22d3ee',
      accentTo: '#a855f7',
      unlockCost: 0,
      description: 'Stored locally in your browser. Never uploaded.',
      isImported: true,
      fileName: meta.fileName,
    };
    setImportedTracks((prev) => [newTrack, ...prev]);
    handleSelectTrack(newTrack);
  };

  const handleRemoveImported = (trackId: string) => {
    audioRef.current?.removeImportedBuffer(trackId);
    setImportedTracks((prev) => prev.filter((t) => t.id !== trackId));
    if (previewTrackId === trackId) setPreviewTrackId(null);
    if (save.selectedTrackId === trackId) {
      updateSave((prev) => ({ ...prev, selectedTrackId: TRACKS[0].id }));
    }
  };

  const handleUpdateImportedBpm = (trackId: string, bpm: number) => {
    setImportedTracks((prev) =>
      prev.map((t) => (t.id === trackId ? { ...t, bpm } : t)),
    );
  };

  const handleSelectChar = (char: CharacterConfig) => {
    audioRef.current?.playUiClick();
    engineRef.current?.setCharacter(char);
    updateSave((prev) => ({ ...prev, selectedCharacterId: char.id }));
  };

  const handleUnlockChar = (char: CharacterConfig) => {
    if (save.unlockedCharacters.includes(char.id) || save.coins < char.unlockCost) return;
    audioRef.current?.playPowerUp();
    engineRef.current?.setCharacter(char);
    updateSave((prev) => {
      if (prev.unlockedCharacters.includes(char.id) || prev.coins < char.unlockCost) {
        return prev;
      }
      return {
        ...prev,
        coins: prev.coins - char.unlockCost,
        unlockedCharacters: Array.from(new Set([...prev.unlockedCharacters, char.id])),
        selectedCharacterId: char.id,
      };
    });
  };

  const handleSelectWorld = (env: EnvironmentConfig) => {
    audioRef.current?.playUiClick();
    engineRef.current?.setEnvironment(env.id);
    updateSave((prev) => ({ ...prev, selectedEnvironmentId: env.id }));
  };

  const handleUnlockWorld = (env: EnvironmentConfig) => {
    if (save.unlockedEnvironments.includes(env.id) || save.coins < env.unlockCost) return;
    audioRef.current?.playPowerUp();
    engineRef.current?.setEnvironment(env.id);
    updateSave((prev) => {
      if (prev.unlockedEnvironments.includes(env.id) || prev.coins < env.unlockCost) {
        return prev;
      }
      return {
        ...prev,
        coins: prev.coins - env.unlockCost,
        unlockedEnvironments: Array.from(new Set([...prev.unlockedEnvironments, env.id])),
        selectedEnvironmentId: env.id,
      };
    });
  };

  const handleUpgradePowerUp = (type: PowerUpType) => {
    const def = POWERUP_MAP[type];
    const currentLv = save.powerUpLevels[type] ?? 1;
    if (currentLv >= 5) return;
    const cost = def.upgradeCosts[currentLv - 1];
    if (save.coins < cost) return;
    audioRef.current?.playPowerUp();
    updateSave((prev) => {
      const lv = prev.powerUpLevels[type] ?? 1;
      if (lv >= 5 || prev.coins < def.upgradeCosts[lv - 1]) return prev;
      return {
        ...prev,
        coins: prev.coins - def.upgradeCosts[lv - 1],
        powerUpLevels: {
          ...prev.powerUpLevels,
          [type]: lv + 1,
        },
      };
    });
  };

  const canClaimDaily = save.lastDailyClaimDate !== todayKey();

  const handleClaimDaily = () => {
    if (!canClaimDaily) return;
    audioRef.current?.playMysteryReveal();
    updateSave((prev) => ({
      ...prev,
      coins: prev.coins + 180,
      mysteryBoxes: prev.mysteryBoxes + 1,
      dailyStreak: prev.dailyStreak + 1,
      lastDailyClaimDate: todayKey(),
    }));
  };

  const handleOpenMysteryBox = (): MysteryReward | null => {
    if (save.mysteryBoxes <= 0) return null;
    audioRef.current?.playMysteryReveal();
    const r = Math.random() * 100;
    let accum = 0;
    let rarity: Rarity = 'Common';
    for (const o of MYSTERY_ODDS) {
      accum += o.chance;
      if (r <= accum) {
        rarity = o.rarity;
        break;
      }
    }

    const coinTable: Record<Rarity, number> = {
      Common: 450,
      Rare: 950,
      Epic: 2200,
      Legendary: 4500,
      Mythic: 8500,
      'Super Legendary': 15000,
    };

    // Stardust & Shadow (isSuperLegendary) can NEVER drop from mystery boxes — strictly 1,000,000 coins!
    const lockedChar = CHARACTERS.find(
      (c) => !c.isSuperLegendary && !save.unlockedCharacters.includes(c.id),
    );
    const lockedWorld = ENVIRONMENTS.find(
      (e) => !save.unlockedEnvironments.includes(e.id),
    );

    let reward: MysteryReward;
    if ((rarity === 'Legendary' || rarity === 'Mythic') && lockedChar) {
      reward = {
        id: `rw_${Date.now()}`,
        rarity,
        label: `Unlocked ${lockedChar.name}`,
        kind: 'character',
        targetId: lockedChar.id,
      };
      updateSave((prev) => ({
        ...prev,
        mysteryBoxes: prev.mysteryBoxes - 1,
        unlockedCharacters: Array.from(
          new Set([...prev.unlockedCharacters, lockedChar.id]),
        ),
      }));
    } else if (rarity === 'Epic' && lockedWorld) {
      reward = {
        id: `rw_${Date.now()}`,
        rarity,
        label: `Unlocked ${lockedWorld.name}`,
        kind: 'environment',
        targetId: lockedWorld.id,
      };
      updateSave((prev) => ({
        ...prev,
        mysteryBoxes: prev.mysteryBoxes - 1,
        unlockedEnvironments: Array.from(
          new Set([...prev.unlockedEnvironments, lockedWorld.id]),
        ),
      }));
    } else {
      const amt = coinTable[rarity];
      reward = {
        id: `rw_${Date.now()}`,
        rarity,
        label: `+${amt} Coins`,
        kind: 'coins',
        amount: amt,
      };
      updateSave((prev) => ({
        ...prev,
        mysteryBoxes: prev.mysteryBoxes - 1,
        coins: prev.coins + amt,
      }));
    }

    return reward;
  };

  const handleClaimMission = (missionId: string) => {
    const def = MISSIONS.find((m) => m.id === missionId);
    if (!def) return;
    audioRef.current?.playPowerUp();
    updateSave((prev) => {
      if (prev.claimedMissions.includes(missionId)) return prev;
      let xp = prev.xp + def.rewardXp;
      let level = prev.level;
      while (xp >= xpForNextLevel(level)) {
        xp -= xpForNextLevel(level);
        level += 1;
      }
      return {
        ...prev,
        coins: prev.coins + def.rewardCoins,
        xp,
        level,
        claimedMissions: [...prev.claimedMissions, missionId],
      };
    });
  };

  const handleSettingsChange = (next: GameSettings) => {
    updateSave((prev) => ({ ...prev, settings: next }));
  };

  const closeDrawer = () => {
    if (previewTrackId) {
      audioRef.current?.stopTrack();
      setPreviewTrackId(null);
    }
    setActiveDrawer(null);
  };

  const claimableMissionsCount = MISSIONS.filter(
    (m) =>
      (save.missionProgress[m.id] ?? 0) >= m.target &&
      !save.claimedMissions.includes(m.id),
  ).length;

  return (
    <div
      ref={viewportRef}
      className="relative w-screen h-screen overflow-hidden bg-[#090b14]"
    >
      {/* Dedicated isolated WebGL canvas mount */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {/* MAIN MENU OVERLAY (keeps center 3D viewport completely open) */}
      {hud.phase === 'menu' && (
        <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-4">
            <div className="pointer-events-auto">
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                LAHSE RUN
              </h1>
              <p className="text-xs text-slate-300 mt-0.5">
                Run to the rhythm
              </p>
            </div>

            <div className="hud-panel-subtle pointer-events-auto rounded-xl px-4 py-2 flex items-center gap-3 text-xs tabular-nums">
              <span className="text-slate-300">
                Lvl <strong className="text-white">{save.level}</strong>
              </span>
              <span className="text-white/20" aria-hidden="true">·</span>
              <span className="text-amber-300 font-semibold">
                {save.coins} coins
              </span>
              <span className="text-white/20" aria-hidden="true">·</span>
              <span className="text-slate-300">
                Best <strong className="text-white">{save.bestScore.toLocaleString()}</strong>
              </span>
            </div>
          </div>

          {/* Bottom Unified Dock */}
          <div className="flex flex-col items-center gap-3">
            <div className="hud-panel pointer-events-auto w-full max-w-3xl rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3">
              {/* Primary Row: Track readout + Mode selector + Play button */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-base font-bold text-white truncate">
                      {activeTrack.title}
                    </span>
                    <span className="text-xs text-slate-400 truncate">
                      {activeTrack.artist}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5 tabular-nums truncate">
                    {activeTrack.bpm} BPM · {activeEnv.name} · {activeChar.name}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="flex items-center gap-0.5 p-1 rounded-lg bg-white/5">
                    {MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          audioRef.current?.playUiClick();
                          setMode(m.id);
                        }}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          mode === m.id
                            ? 'bg-white text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleStartRun}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Play
                  </button>
                </div>
              </div>

              {/* Navigation Row */}
              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-white/10 overflow-x-auto">
                <div className="flex items-center gap-1.5">
                  <DockButton
                    icon={<Music2 className="w-3.5 h-3.5" />}
                    label="Music"
                    onClick={() => setActiveDrawer('music')}
                  />
                  <DockButton
                    icon={<User className="w-3.5 h-3.5" />}
                    label="Characters"
                    onClick={() => setActiveDrawer('characters')}
                  />
                  <DockButton
                    icon={<Globe className="w-3.5 h-3.5" />}
                    label="Worlds"
                    onClick={() => setActiveDrawer('worlds')}
                  />
                  <DockButton
                    icon={<Sparkles className="w-3.5 h-3.5" />}
                    label="Power-Ups"
                    onClick={() => setActiveDrawer('powerups')}
                  />
                  <DockButton
                    icon={<Gift className="w-3.5 h-3.5" />}
                    label={
                      save.mysteryBoxes > 0 || claimableMissionsCount > 0 || canClaimDaily
                        ? `Rewards (${save.mysteryBoxes + claimableMissionsCount + (canClaimDaily ? 1 : 0)})`
                        : 'Rewards'
                    }
                    onClick={() => setActiveDrawer('rewards')}
                  />
                  <DockButton
                    icon={<Settings className="w-3.5 h-3.5" />}
                    label="Settings"
                    onClick={() => setActiveDrawer('settings')}
                  />
                </div>
                <span className="hidden sm:inline text-xs text-slate-400 whitespace-nowrap shrink-0">
                  {isTouchPlatform
                    ? 'Swipe to move · jump · slide'
                    : 'Arrows / WASD · Space jump'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* IN-GAME HUD (zero permanent directional buttons — pure unobstructed play) */}
      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
          {/* Top HUD Row */}
          <div className="flex items-start justify-between gap-3">
            {/* Score & Streak */}
            <div className="hud-panel-subtle rounded-xl px-3.5 py-2 min-w-[126px]">
              <div className="font-mono text-xl sm:text-2xl font-bold text-white tabular-nums leading-none">
                {hud.score.toLocaleString()}
              </div>
              <div className="flex items-center gap-2 mt-1 text-xs text-slate-300 tabular-nums">
                <span className="text-amber-400 font-semibold">x{hud.multiplier}</span>
                <span aria-hidden="true">·</span>
                <span>Streak {hud.streak}</span>
              </div>
            </div>

            {/* Song & Beat Sync Bar */}
            <div className="hidden sm:flex hud-panel-subtle rounded-xl px-4 py-2 flex-col items-center min-w-[240px] max-w-sm">
              <div className="text-xs text-white font-semibold truncate max-w-full">
                {activeTrack.title} · {hud.bpm} BPM
              </div>
              <div className="w-full h-1 rounded-full bg-white/15 mt-2 overflow-hidden">
                <div
                  className="h-full bg-cyan-400 origin-left"
                  style={{ transform: `scaleX(${hud.songProgress})` }}
                />
              </div>
              <div className="w-full flex items-center justify-between text-[11px] font-mono text-slate-400 mt-1 tabular-nums">
                <span>{formatClock(hud.songTime)}</span>
                <span className="capitalize text-slate-300">{hud.section}</span>
                <span>{formatClock(hud.songDuration)}</span>
              </div>
            </div>

            {/* Coins, Distance, Speed, Pause */}
            <div className="flex items-center gap-2">
              <div className="hud-panel-subtle rounded-xl px-3.5 py-2 text-right tabular-nums">
                <div className="text-xs sm:text-sm font-mono font-bold text-amber-300 leading-none">
                  {hud.coins} coins
                </div>
                <div className="text-xs text-slate-300 mt-1">
                  {hud.distance} m · {hud.speedKmh} km/h
                </div>
              </div>

              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                aria-label={hud.phase === 'paused' ? 'Resume' : 'Pause'}
                className="hud-panel-subtle pointer-events-auto w-11 h-11 rounded-xl flex items-center justify-center text-white hover:bg-white/15 transition-colors cursor-pointer shrink-0"
              >
                {hud.phase === 'paused' ? (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                ) : (
                  <Pause className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Center-top transient judgment text */}
          {hud.judgmentText && (
            <div
              key={hud.judgmentId}
              className={`animate-judgment fixed left-1/2 top-[22%] font-display text-2xl sm:text-3xl font-extrabold tracking-wide pointer-events-none ${
                hud.judgmentText === 'PERFECT' || hud.judgmentText === 'DROP!'
                  ? 'text-amber-300'
                  : hud.judgmentText === 'NEAR MISS'
                    ? 'text-cyan-300'
                    : 'text-white'
              }`}
              style={{ textShadow: '0 4px 18px rgba(0,0,0,0.6)' }}
            >
              {hud.judgmentText}
            </div>
          )}

          {/* Bottom Row: Active Power-ups & fading initial gesture hint */}
          <div className="flex items-end justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {hud.activePowerUps.map((p) => {
                const meta = POWERUP_META[p.type];
                const ratio = Math.max(0, Math.min(1, p.remaining / p.duration));
                return (
                  <div
                    key={p.type}
                    className="hud-panel-subtle rounded-lg px-3 py-1.5 min-w-[100px]"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold" style={{ color: meta.color }}>
                        {meta.short} L{p.level}
                      </span>
                      <span className="font-mono tabular-nums text-slate-300">
                        {p.remaining.toFixed(1)}s
                      </span>
                    </div>
                    <div className="h-1 w-full bg-white/15 rounded-full mt-1 overflow-hidden">
                      <div
                        className="h-full origin-left"
                        style={{
                          backgroundColor: meta.color,
                          transform: `scaleX(${ratio})`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {hud.distance < 95 && hud.phase === 'playing' && (
              <div className="text-xs text-slate-200/80 px-3 py-1.5 rounded-lg bg-black/35 whitespace-nowrap">
                {isTouchPlatform
                  ? 'Swipe left / right / up / down'
                  : 'Arrows / WASD · Space jump'}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PAUSE OVERLAY */}
      {hud.phase === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/55">
          <div className="hud-panel w-full max-w-sm rounded-2xl p-6 text-center space-y-5">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">Paused</h2>
              <p className="text-xs text-slate-400 mt-1 tabular-nums">
                {activeTrack.title} · {hud.distance} m · {hud.score.toLocaleString()} pts
              </p>
            </div>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => setActiveDrawer('settings')}
                className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-medium text-sm transition-colors cursor-pointer"
              >
                Settings
              </button>
              <button
                type="button"
                onClick={handleStartRun}
                className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-medium text-sm transition-colors cursor-pointer"
              >
                Restart
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToMenu()}
                className="w-full py-2 rounded-xl text-slate-300 hover:text-white text-xs font-medium transition-colors cursor-pointer"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESULTS OVERLAY */}
      {hud.phase === 'gameover' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/60">
          <div className="hud-panel animate-reveal w-full max-w-md rounded-2xl p-6 space-y-5">
            <div className="text-center">
              <p className="text-xs text-amber-400 font-semibold">
                {hud.newBest ? 'New Best Score' : 'Run Complete'}
              </p>
              <div className="font-mono text-4xl font-bold text-white mt-1 tabular-nums">
                {hud.score.toLocaleString()}
              </div>
              <p className="text-xs text-slate-400 mt-1 tabular-nums">
                Best {hud.bestScore.toLocaleString()} · {activeTrack.title}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 py-3 border-y border-white/10 text-center tabular-nums">
              <StatCell label="Distance" value={`${hud.distance} m`} />
              <StatCell label="Coins" value={`+${hud.coins}`} />
              <StatCell label="Accuracy" value={`${hud.rhythmAccuracy}%`} />
              <StatCell label="Dodged" value={`${hud.obstaclesDodged}`} />
              <StatCell label="Max Streak" value={`${hud.maxStreak}`} />
              <StatCell label="XP Gained" value={`+${hud.xpEarned}`} />
            </div>

            {hud.boxesEarned > 0 && (
              <p className="text-xs text-center text-violet-300">
                Earned {hud.boxesEarned} Mystery Box{hud.boxesEarned > 1 ? 'es' : ''} — open in Rewards
              </p>
            )}

            <div className="flex flex-col gap-2.5">
              {!hud.reviveUsed && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.reviveRun()}
                  className="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
                >
                  Revive With Shield
                </button>
              )}
              <button
                type="button"
                onClick={handleStartRun}
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Run Again
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToMenu()}
                className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-medium transition-colors cursor-pointer"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DRAWERS */}
      {activeDrawer === 'music' && (
        <MusicLibraryDrawer
          tracks={allTracks}
          selectedTrackId={save.selectedTrackId}
          unlockedTracks={save.unlockedTracks}
          favorites={save.favorites}
          recentlyPlayed={save.recentlyPlayed}
          coins={save.coins}
          previewTrackId={previewTrackId}
          onSelectTrack={handleSelectTrack}
          onUnlockTrack={handleUnlockTrack}
          onToggleFavorite={(id) =>
            updateSave((prev) => ({
              ...prev,
              favorites: prev.favorites.includes(id)
                ? prev.favorites.filter((x) => x !== id)
                : [...prev.favorites, id],
            }))
          }
          onTogglePreview={handleTogglePreview}
          onImportFile={handleImportFile}
          onRemoveImported={handleRemoveImported}
          onUpdateImportedBpm={handleUpdateImportedBpm}
          onClose={closeDrawer}
        />
      )}

      {activeDrawer === 'characters' && (
        <CharactersDrawer
          selectedId={save.selectedCharacterId}
          unlockedIds={save.unlockedCharacters}
          coins={save.coins}
          onSelect={handleSelectChar}
          onUnlock={handleUnlockChar}
          onClose={closeDrawer}
        />
      )}

      {activeDrawer === 'worlds' && (
        <WorldsDrawer
          selectedId={save.selectedEnvironmentId}
          unlockedIds={save.unlockedEnvironments}
          coins={save.coins}
          onSelect={handleSelectWorld}
          onUnlock={handleUnlockWorld}
          onClose={closeDrawer}
        />
      )}

      {activeDrawer === 'powerups' && (
        <PowerUpsDrawer
          levels={save.powerUpLevels}
          coins={save.coins}
          onUpgrade={handleUpgradePowerUp}
          onClose={closeDrawer}
        />
      )}

      {activeDrawer === 'rewards' && (
        <RewardsAndMissionsDrawer
          save={save}
          canClaimDaily={canClaimDaily}
          onClaimDaily={handleClaimDaily}
          onOpenMysteryBox={handleOpenMysteryBox}
          onClaimMission={handleClaimMission}
          onClose={closeDrawer}
        />
      )}

      {activeDrawer === 'settings' && (
        <SettingsDrawer
          settings={save.settings}
          isTouchPlatform={isTouchPlatform}
          onChange={handleSettingsChange}
          onClose={closeDrawer}
        />
      )}
    </div>
  );
}

function DockButton({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
    >
      {icon}
      {label}
    </button>
  );
}

function StatCell({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className="font-mono text-sm font-bold text-white mt-0.5">{value}</div>
    </div>
  );
}
