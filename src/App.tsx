import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpCircle,
  Cable,
  Clock,
  Coins,
  Flame,
  Gauge,
  Gift,
  Globe,
  Layers,
  Magnet,
  Music2,
  Pause,
  Play,
  Rocket,
  RotateCcw,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  User,
  Wind,
  Zap,
} from 'lucide-react';
import {
  CHARACTERS,
  ENVIRONMENT_MAP,
  ENVIRONMENTS,
  MISSIONS,
  POWERUP_MAP,
  POWERUP_META,
  REVIVE_RHYTHM_NOTE_COST,
  TRACKS,
} from './game/catalog';
import { rollMysteryBoxReward } from './game/collectibles';
import {
  clampHoverboardDurationLevel,
  getNextHoverboardUpgrade,
} from './game/hoverboards';
import {
  equipOutfitSafe,
  getEquippedOutfit,
  purchaseOutfitTransaction,
} from './game/outfits';
import { LahseAudioEngine } from './game/audioEngine';
import { LahseInputController } from './game/inputController';
import { loadSave, persistSave, todayKey, xpForNextLevel } from './game/saveSystem';
import {
  CharacterConfig,
  CosmeticItem,
  EnvironmentConfig,
  GameMode,
  GameSettings,
  HeadstartTier,
  HudSnapshot,
  MenuDrawer,
  MusicMood,
  MusicTrack,
  MysteryReward,
  PowerUpType,
  PurchaseRecord,
  SaveData,
  StoreRegion,
} from './game/types';
import {
  getCharacterById,
  LahseWorldEngine,
  MAX_ACTIVE_POWERUP_SLOTS,
} from './game/worldEngine';
import { MusicLibraryDrawer } from './components/MusicLibraryDrawer';
import { RewardsAndMissionsDrawer } from './components/RewardsAndMissionsDrawer';
import { SettingsDrawer } from './components/SettingsDrawer';
import { CharactersDrawer, WorldsDrawer } from './components/GarageDrawers';
import { PowerUpsDrawer } from './components/PowerUpsDrawer';
import { HoverboardsDrawer } from './components/HoverboardsDrawer';
import { CollectionDrawer } from './components/CollectionDrawer';
import { LahseStoreDrawer } from './components/LahseStoreDrawer';
import {
  AuthProviderId,
  applyCloudSaveSafely,
  createInitialCloudSyncState,
  mergeGuestAndCloudSave,
  requestProviderSignIn,
  requestSignOutSafely,
  requestSyncNow,
} from './game/cloudSave';

function PowerUpSlotIcon({
  type,
  className,
}: {
  type: PowerUpType;
  className?: string;
}) {
  switch (type) {
    case 'magnet':
      return <Magnet className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'multiplier':
      return <Zap className={className} />;
    case 'double_coins':
      return <Coins className={className} />;
    case 'speed_boost':
      return <Flame className={className} />;
    case 'rhythm_boost':
      return <Music2 className={className} />;
    case 'slow_motion':
      return <Clock className={className} />;
    case 'stardust_trail':
      return <Sparkles className={className} />;
    case 'zipline':
      return <Cable className={className} />;
    case 'spring':
      return <ArrowUpCircle className={className} />;
    case 'headstart':
      return <Rocket className={className} />;
    default:
      return <Gauge className={className} />;
  }
}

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
  const [previousDrawer, setPreviousDrawer] = useState<MenuDrawer>(null);
  const [storeFocusCharId, setStoreFocusCharId] = useState<string | null>(null);
  const [previewTrackId, setPreviewTrackId] = useState<string | null>(null);
  const [isTouchPlatform, setIsTouchPlatform] = useState(false);
  const [showReviveConfirm, setShowReviveConfirm] = useState(false);
  const [selectedHeadstartTier, setSelectedHeadstartTier] = useState<HeadstartTier>(0);
  const [worldTransition, setWorldTransition] = useState<{
    id: number;
    kind: 'stardust_eternity' | 'shadows_realm';
  } | null>(null);
  const [slotsFullToast, setSlotsFullToast] = useState(0);
  const lastSlotsFullRef = useRef(0);
  const [hoverboardEmptyToast, setHoverboardEmptyToast] = useState(0);
  const lastHoverboardEmptyRef = useRef(0);

  const saveRef = useRef(save);
  saveRef.current = save;

  const modeRef = useRef<GameMode>(mode);
  modeRef.current = mode;

  const quickRestartRef = useRef<() => void>(() => {});

  const activeDrawerRef = useRef<MenuDrawer>(activeDrawer);
  activeDrawerRef.current = activeDrawer;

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

  const [cloudSync, setCloudSync] = useState(() => createInitialCloudSyncState());
  const [cloudNotice, setCloudNotice] = useState<string | null>(null);

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      persistSave(next);
      return next;
    });
  }, []);

  const handleProviderSignIn = useCallback(
    async (provider: Exclude<AuthProviderId, 'guest'>) => {
      const res = await requestProviderSignIn(provider);
      setCloudNotice(res.message);
      setCloudSync((prev) => ({
        ...prev,
        lastError: res.ok ? null : res.message,
      }));
    },
    [],
  );

  const handleCloudSyncNow = useCallback(async () => {
    const res = await requestSyncNow();
    setCloudNotice(res.message);
    setCloudSync((prev) => ({
      ...prev,
      lastError: res.ok ? null : res.message,
    }));
  }, []);

  const handleCloudSignOut = useCallback(async () => {
    const res = await requestSignOutSafely();
    setCloudNotice(res.message);
    setCloudSync((prev) => ({
      ...createInitialCloudSyncState(),
      backendConfigured: prev.backendConfigured,
    }));
  }, []);

  const handleResolveCloudConflict = useCallback(
    (choice: 'merge' | 'keep_local' | 'use_cloud') => {
      const conflict = cloudSync.pendingConflict;
      if (!conflict) return;
      updateSave((prev) => {
        if (choice === 'keep_local') return prev;
        if (choice === 'use_cloud') {
          return applyCloudSaveSafely(prev, conflict.cloud.data);
        }
        return mergeGuestAndCloudSave(prev, conflict.decision.mergedPreview);
      });
      setCloudSync((prev) => ({ ...prev, pendingConflict: null }));
      setCloudNotice(
        choice === 'merge'
          ? 'Local and cloud saves were merged safely.'
          : choice === 'use_cloud'
            ? 'Cloud save was applied.'
            : 'Local device save was kept.',
      );
    },
    [cloudSync.pendingConflict, updateSave],
  );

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
        const levelsGained = Math.max(0, level - prev.level);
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
          hoverboardUses: Math.max(0, Math.floor(prev.hoverboardUses)) + levelsGained,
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

  // Persist rare Rhythm Notes immediately when collected so they can never be lost mid-run
  const handleRhythmNoteCollected = useCallback(() => {
    updateSave((prev) => ({
      ...prev,
      rhythmNotes: prev.rhythmNotes + 1,
    }));
  }, [updateSave]);

  const handleSyncNoteCooldown = useCallback(
    (metersSinceLastNote: number) => {
      updateSave((prev) => ({
        ...prev,
        metersSinceLastNote: Math.max(0, Math.floor(metersSinceLastNote)),
      }));
    },
    [updateSave],
  );

  const handleHoverboardConsumed = useCallback(
    (remainingUses: number) => {
      updateSave((prev) => ({
        ...prev,
        hoverboardUses: Math.max(0, Math.floor(remainingUses)),
      }));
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
    audio.startMenuTheme(1.4);
    audioRef.current = audio;

    // Unlock audio & start main menu theme on first permitted user gesture if autoplay was blocked
    const handleFirstInteraction = () => {
      audio.unlock();
    };
    window.addEventListener('pointerdown', handleFirstInteraction, { capture: true, passive: true });
    window.addEventListener('keydown', handleFirstInteraction, { capture: true, passive: true });
    window.addEventListener('touchstart', handleFirstInteraction, { capture: true, passive: true });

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
        onRhythmNoteCollected: handleRhythmNoteCollected,
        onSyncNoteCooldown: handleSyncNoteCooldown,
        onHoverboardConsumed: handleHoverboardConsumed,
      },
      initial.powerUpLevels,
      initial.metersSinceLastNote,
      getEquippedOutfit(initial, initial.selectedCharacterId),
      initial.hoverboardUses,
      initial.hoverboardDurationLevel,
    );
    engine.setTrack(activeTrackRef.current);
    engine.setEquippedHoverboard(initial.equippedHoverboardId);
    engineRef.current = engine;

    const input = new LahseInputController(viewport, {
      onAction: (dir) => {
        engine.handleInput(dir);
      },
      onHoverboardActivate: () => {
        engine.activateHoverboard();
      },
      onAbilityActivate: () => {
        engine.triggerCharacterAbility();
      },
      onSuperpowerActivate: () => {
        engine.triggerHoverboardSuperpower();
      },
      onPauseToggle: () => {
        const phase = engine.getPhase();
        if (phase === 'playing' || phase === 'paused') {
          engine.togglePause();
        }
      },
      onQuickRestart: () => {
        if (engine.getPhase() === 'gameover') {
          quickRestartRef.current();
        }
      },
      isGameplayActive: () =>
        engine.getPhase() === 'playing' && activeDrawerRef.current === null,
    });
    input.setSwipeSensitivity(initial.settings.swipeSensitivity);
    input.setKeyBindings(
      initial.settings.hoverboardKey,
      initial.settings.abilityKey,
      initial.settings.superpowerKey,
    );
    setIsTouchPlatform(input.getIsTouchPlatform());
    inputRef.current = input;

    return () => {
      window.removeEventListener('pointerdown', handleFirstInteraction, { capture: true });
      window.removeEventListener('keydown', handleFirstInteraction, { capture: true });
      window.removeEventListener('touchstart', handleFirstInteraction, { capture: true });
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
    inputRef.current?.setKeyBindings(
      save.settings.hoverboardKey,
      save.settings.abilityKey,
      save.settings.superpowerKey,
    );
  }, [save.settings]);

  useEffect(() => {
    const id = hud.slotsFullNoticeId ?? 0;
    if (id > lastSlotsFullRef.current) {
      lastSlotsFullRef.current = id;
      setSlotsFullToast(id);
      const t = window.setTimeout(() => setSlotsFullToast(0), 2100);
      return () => window.clearTimeout(t);
    }
  }, [hud.slotsFullNoticeId]);

  useEffect(() => {
    const id = hud.hoverboardEmptyNoticeId ?? 0;
    if (id > lastHoverboardEmptyRef.current) {
      lastHoverboardEmptyRef.current = id;
      setHoverboardEmptyToast(id);
      const t = window.setTimeout(() => setHoverboardEmptyToast(0), 2600);
      return () => window.clearTimeout(t);
    }
  }, [hud.hoverboardEmptyNoticeId]);

  useEffect(() => {
    engineRef.current?.setBestScore(save.bestScore);
  }, [save.bestScore]);

  useEffect(() => {
    engineRef.current?.setPowerUpLevels(save.powerUpLevels);
  }, [save.powerUpLevels]);

  useEffect(() => {
    engineRef.current?.setEquippedHoverboard(save.equippedHoverboardId);
  }, [save.equippedHoverboardId]);

  useEffect(() => {
    engineRef.current?.setHoverboardUses(save.hoverboardUses);
  }, [save.hoverboardUses]);

  useEffect(() => {
    engineRef.current?.setHoverboardDurationLevel(save.hoverboardDurationLevel);
  }, [save.hoverboardDurationLevel]);

  useEffect(() => {
    const targetId = save.unlockedEnvironments.includes(save.selectedEnvironmentId)
      ? save.selectedEnvironmentId
      : 'neon_metropolis';
    engineRef.current?.setEnvironment(targetId);
  }, [save.selectedEnvironmentId, save.unlockedEnvironments]);

  const triggerWorldTransition = useCallback((envId: EnvironmentConfig['id']) => {
    if (envId === 'stardust_eternity' || envId === 'shadows_realm') {
      const id = Date.now();
      setWorldTransition({ id, kind: envId });
      window.setTimeout(() => {
        setWorldTransition((curr) => (curr?.id === id ? null : curr));
      }, 860);
    }
  }, []);

  quickRestartRef.current = () => {
    const engine = engineRef.current;
    if (!engine || engine.getPhase() !== 'gameover') return;
    const track = activeTrackRef.current;
    const selectedEnvId = saveRef.current.unlockedEnvironments.includes(
      saveRef.current.selectedEnvironmentId,
    )
      ? saveRef.current.selectedEnvironmentId
      : 'neon_metropolis';
    setShowReviveConfirm(false);
    setActiveDrawer(null);
    updateSave((prev) => ({
      ...prev,
      recentlyPlayed: [
        track.id,
        ...prev.recentlyPlayed.filter((id) => id !== track.id),
      ].slice(0, 12),
    }));
    triggerWorldTransition(selectedEnvId);
    engine.startRun(modeRef.current, track, selectedEnvId);
  };

  const handleStartRun = (overrideHeadstart?: HeadstartTier) => {
    const audio = audioRef.current;
    audio?.unlock();
    audio?.playUiClick();
    audio?.fadeOutMenuTheme(1.25, true);
    setPreviewTrackId(null);
    setActiveDrawer(null);
    setShowReviveConfirm(false);

    const desiredTier: HeadstartTier =
      overrideHeadstart !== undefined ? overrideHeadstart : selectedHeadstartTier;
    let tierToUse: HeadstartTier = 0;
    if (desiredTier === 1 && saveRef.current.headstartCharges.basic > 0) tierToUse = 1;
    else if (desiredTier === 2 && saveRef.current.headstartCharges.advanced > 0) tierToUse = 2;
    else if (desiredTier === 3 && saveRef.current.headstartCharges.ultimate > 0) tierToUse = 3;

    updateSave((prev) => {
      const charges = { ...prev.headstartCharges };
      if (tierToUse === 1 && charges.basic > 0) charges.basic -= 1;
      else if (tierToUse === 2 && charges.advanced > 0) charges.advanced -= 1;
      else if (tierToUse === 3 && charges.ultimate > 0) charges.ultimate -= 1;
      return {
        ...prev,
        headstartCharges: charges,
        recentlyPlayed: [
          activeTrack.id,
          ...prev.recentlyPlayed.filter((id) => id !== activeTrack.id),
        ].slice(0, 12),
      };
    });
    if (tierToUse > 0) setSelectedHeadstartTier(0);

    const launch = () => {
      const selectedEnvId = saveRef.current.unlockedEnvironments.includes(
        saveRef.current.selectedEnvironmentId,
      )
        ? saveRef.current.selectedEnvironmentId
        : 'neon_metropolis';
      triggerWorldTransition(selectedEnvId);
      engineRef.current?.startRun(
        mode,
        activeTrack,
        selectedEnvId,
        tierToUse,
      );
    };

    if (audio && activeTrack.isImported) {
      void audio.ensureAudioReady().finally(launch);
    } else {
      launch();
    }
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
      recentlyPlayed: [
        track.id,
        ...prev.recentlyPlayed.filter((id) => id !== track.id),
      ].slice(0, 12),
    }));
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

  const handleImportFile = async (
    file: File,
    onProgress?: (pct: number, label: string) => void,
  ) => {
    const audio = audioRef.current;
    if (!audio) return;
    const meta = await audio.importAudioFile(file, onProgress);
    const newTrack: MusicTrack = {
      id: meta.id,
      title: meta.title,
      artist: meta.artist,
      genre: 'Imported',
      category: 'imported',
      bpm: meta.bpm,
      durationSec: Math.max(15, meta.durationSec),
      difficulty:
        meta.bpm >= 140
          ? 'Extreme'
          : meta.bpm >= 126
            ? 'Intense'
            : meta.bpm >= 110
              ? 'Balanced'
              : 'Chill',
      environmentId: save.selectedEnvironmentId,
      accentFrom: '#22d3ee',
      accentTo: '#a855f7',
      unlockCost: 0,
      description: 'Stored locally in your browser. Never uploaded.',
      isImported: true,
      fileName: meta.fileName,
      beatOffsetSec: meta.beatOffsetSec,
      beatConfidence: meta.beatConfidence,
      hasReliableBeat: meta.hasReliableBeat,
      mood: meta.mood,
      dropTimestamps: meta.dropTimestamps,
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

  const handleUpdateImportedSync = (
    trackId: string,
    patch: { bpm?: number; beatOffsetSec?: number; mood?: MusicMood },
  ) => {
    audioRef.current?.updateTrackSync(trackId, patch);
    setImportedTracks((prev) =>
      prev.map((t) => {
        if (t.id !== trackId) return t;
        const updated = { ...t, ...patch };
        if (activeTrackRef.current.id === trackId) {
          engineRef.current?.setTrack(updated);
        }
        return updated;
      }),
    );
  };

  const handleSelectChar = (char: CharacterConfig) => {
    audioRef.current?.playUiClick();
    engineRef.current?.setCharacter(
      char,
      getEquippedOutfit(saveRef.current, char.id),
    );
    updateSave((prev) => ({ ...prev, selectedCharacterId: char.id }));
  };

  const handleUnlockChar = (char: CharacterConfig) => {
    const notesReq = char.rhythmNotesCost ?? 0;
    if (
      save.unlockedCharacters.includes(char.id) ||
      save.coins < char.unlockCost ||
      save.rhythmNotes < notesReq
    ) {
      return;
    }
    audioRef.current?.playPowerUp();
    engineRef.current?.setCharacter(
      char,
      getEquippedOutfit(saveRef.current, char.id),
    );
    updateSave((prev) => {
      if (
        prev.unlockedCharacters.includes(char.id) ||
        prev.coins < char.unlockCost ||
        prev.rhythmNotes < notesReq
      ) {
        return prev;
      }
      return {
        ...prev,
        coins: prev.coins - char.unlockCost,
        rhythmNotes: prev.rhythmNotes - notesReq,
        unlockedCharacters: Array.from(new Set([...prev.unlockedCharacters, char.id])),
        selectedCharacterId: char.id,
      };
    });
  };

  const handlePurchaseOutfit = (
    outfitId: string,
    currency: 'coins' | 'notes',
  ): { ok: boolean; reason?: string } => {
    const result = purchaseOutfitTransaction(saveRef.current, outfitId, currency);
    if (!result.ok) {
      return { ok: false, reason: result.reason };
    }
    audioRef.current?.playPowerUp();
    updateSave(() => result.nextSave);
    const activeCharId = result.nextSave.selectedCharacterId;
    engineRef.current?.setCharacter(
      getCharacterById(activeCharId),
      getEquippedOutfit(result.nextSave, activeCharId),
    );
    return { ok: true };
  };

  const handleEquipOutfit = (characterId: string, outfitId: string | null) => {
    audioRef.current?.playUiClick();
    updateSave((prev) => {
      const next = equipOutfitSafe(prev, characterId, outfitId);
      if (characterId === next.selectedCharacterId) {
        engineRef.current?.setCharacter(
          getCharacterById(characterId),
          getEquippedOutfit(next, characterId),
        );
      }
      return next;
    });
  };

  const handleSelectWorld = (env: EnvironmentConfig) => {
    if (!saveRef.current.unlockedEnvironments.includes(env.id)) return;
    audioRef.current?.playUiClick();
    engineRef.current?.setEnvironment(env.id);
    triggerWorldTransition(env.id);
    updateSave((prev) => {
      if (!prev.unlockedEnvironments.includes(env.id)) return prev;
      return { ...prev, selectedEnvironmentId: env.id };
    });
  };

  const handleUnlockWorld = (env: EnvironmentConfig) => {
    // Exclusive relic-only worlds (Stardust's Eternity & Shadow's Realm) can NEVER be purchased with coins.
    if (env.unlockType === 'relics') return;
    if (save.unlockedEnvironments.includes(env.id) || save.coins < env.unlockCost) return;
    audioRef.current?.playPowerUp();
    engineRef.current?.setEnvironment(env.id);
    updateSave((prev) => {
      if (
        env.unlockType === 'relics' ||
        prev.unlockedEnvironments.includes(env.id) ||
        prev.coins < env.unlockCost
      ) {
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
      coins: prev.coins + 120,
      mysteryBoxes: prev.mysteryBoxes + 1,
      dailyStreak: prev.dailyStreak + 1,
      lastDailyClaimDate: todayKey(),
    }));
  };

  const handleEquipHoverboard = (boardId: string | null) => {
    audioRef.current?.playUiClick();
    engineRef.current?.setEquippedHoverboard(boardId);
    updateSave((prev) => ({
      ...prev,
      equippedHoverboardId:
        boardId && prev.unlockedHoverboards.includes(boardId) ? boardId : null,
    }));
  };

  const handleUpgradeHoverboardDuration = () => {
    const next = getNextHoverboardUpgrade(save.hoverboardDurationLevel);
    if (!next || save.coins < next.coinCost) return;
    audioRef.current?.playPowerUp();
    updateSave((prev) => {
      const currentLv = clampHoverboardDurationLevel(prev.hoverboardDurationLevel);
      const step = getNextHoverboardUpgrade(currentLv);
      if (!step || prev.coins < step.coinCost) return prev;
      return {
        ...prev,
        coins: prev.coins - step.coinCost,
        hoverboardDurationLevel: step.level,
      };
    });
  };

  const handleChangeRegion = (region: StoreRegion) => {
    updateSave((prev) => ({ ...prev, preferredRegion: region }));
  };

  const handleLogPurchaseRecord = (record: PurchaseRecord) => {
    updateSave((prev) => ({
      ...prev,
      purchaseHistory: [record, ...prev.purchaseHistory].slice(0, 40),
    }));
  };

  const handleOpenMysteryBox = (): MysteryReward | null => {
    if (save.mysteryBoxes <= 0) return null;
    const outcome = rollMysteryBoxReward(save);
    const { reward, nextSave } = outcome;
    audioRef.current?.playMysteryCategorySound(
      reward.category ?? 'coins',
      reward.relicSetId,
    );
    updateSave(nextSave);
    return reward;
  };

  const handleToggleCosmetic = (item: CosmeticItem) => {
    updateSave((prev) => {
      if (!prev.unlockedCosmetics.includes(item.id)) return prev;
      const current = prev.equippedCosmetics?.[item.category] ?? null;
      return {
        ...prev,
        equippedCosmetics: {
          ...prev.equippedCosmetics,
          [item.category]: current === item.id ? null : item.id,
        },
      };
    });
  };

  const handleClaimMission = (missionId: string) => {
    const def = MISSIONS.find((m) => m.id === missionId);
    if (!def) return;
    const current = saveRef.current;
    if (
      current.claimedMissions.includes(missionId) ||
      (current.missionProgress[missionId] ?? 0) < def.target
    ) {
      return;
    }
    audioRef.current?.playPowerUp();
    updateSave((prev) => {
      if (
        prev.claimedMissions.includes(missionId) ||
        (prev.missionProgress[missionId] ?? 0) < def.target
      ) {
        return prev;
      }
      let xp = prev.xp + def.rewardXp;
      let level = prev.level;
      while (xp >= xpForNextLevel(level)) {
        xp -= xpForNextLevel(level);
        level += 1;
      }
      const levelsGained = Math.max(0, level - prev.level);
      const bonusUses = Math.max(0, Math.floor(def.rewardHoverboardUses ?? 0));
      return {
        ...prev,
        coins: prev.coins + def.rewardCoins,
        hoverboardUses:
          Math.max(0, Math.floor(prev.hoverboardUses)) + bonusUses + levelsGained,
        xp,
        level,
        claimedMissions: [...prev.claimedMissions, missionId],
      };
    });
  };

  const handleSettingsChange = (next: GameSettings) => {
    updateSave((prev) => ({ ...prev, settings: next }));
  };

  const openSubDrawer = useCallback((next: MenuDrawer, from: MenuDrawer) => {
    setPreviousDrawer(from === next ? null : from);
    setActiveDrawer(next);
  }, []);

  const closeDrawer = useCallback(() => {
    if (previewTrackId) {
      audioRef.current?.stopTrack();
      setPreviewTrackId(null);
    }
    setPreviousDrawer(null);
    setActiveDrawer(null);
  }, [previewTrackId]);

  const goBackDrawer = useCallback(() => {
    if (previousDrawer) {
      const target = previousDrawer;
      setPreviousDrawer(null);
      setActiveDrawer(target);
      return;
    }
    closeDrawer();
  }, [previousDrawer, closeDrawer]);

  useEffect(() => {
    if (!activeDrawer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeDrawer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDrawer, closeDrawer]);

  const claimableMissionsCount = MISSIONS.filter(
    (m) =>
      (save.missionProgress[m.id] ?? 0) >= m.target &&
      !save.claimedMissions.includes(m.id),
  ).length;

  return (
    <div
      ref={viewportRef}
      className="relative w-screen h-screen h-dvh overflow-hidden bg-[#090b14]"
    >
      {/* Dedicated isolated WebGL canvas mount */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {/* GPU-composited radial speed lines during Zipline / Velocity Rush / Headstart / Spring / Drop */}
      {hud.phase === 'playing' && (hud.speedLineIntensity ?? 0) > 0.05 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[5] pointer-events-none"
          style={{
            opacity: Math.min(0.62, (hud.speedLineIntensity ?? 0) * 0.65),
            background:
              'repeating-conic-gradient(from 0deg at 50% 48%, rgba(255,255,255,0.22) 0deg 1.1deg, transparent 1.1deg 12deg)',
            maskImage:
              'radial-gradient(circle at 50% 48%, transparent 38%, black 88%)',
            WebkitMaskImage:
              'radial-gradient(circle at 50% 48%, transparent 38%, black 88%)',
          }}
        />
      )}

      {/* Exclusive Stardust TIME FREEZE cosmic frost overlay */}
      {hud.phase === 'playing' && hud.timeFreezeActive && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[6] pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, transparent 45%, rgba(216,180,254,0.34) 100%)',
            boxShadow: 'inset 0 0 80px rgba(245,208,254,0.45)',
          }}
        />
      )}

      {/* Exclusive Shadow VOID PHASE dark violet distortion overlay */}
      {hud.phase === 'playing' && hud.voidPhaseActive && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[6] pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, transparent 38%, rgba(46,16,101,0.52) 100%)',
            boxShadow: 'inset 0 0 90px rgba(139,92,246,0.55)',
          }}
        />
      )}

      {/* PREMIUM MAIN MENU (keeps center 3D hero character & world unobstructed) */}
      {hud.phase === 'menu' && (
        <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between safe-hud-menu">
          {/* Top Bar: Logo top-left + Level & Currency top-right */}
          <div className="flex items-start justify-between gap-4">
            <div className="pointer-events-auto">
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.65)]">
                LAHSE RUN
              </h1>
              <p className="text-xs text-slate-200/85 mt-0.5 tracking-wide drop-shadow-[0_2px_8px_rgba(0,0,0,0.7)]">
                {activeEnv.name} · {activeChar.name}
              </p>
            </div>

            <div className="hud-panel-subtle pointer-events-auto rounded-xl px-3.5 py-2 flex items-center gap-2.5 sm:gap-3 text-xs tabular-nums">
              <span className="text-slate-300">
                Lvl <strong className="text-white">{save.level}</strong>
              </span>
              <span className="text-white/20" aria-hidden="true">·</span>
              <span className="text-amber-300 font-semibold">
                {save.coins.toLocaleString()} coins
              </span>
              <span className="text-white/20" aria-hidden="true">·</span>
              <span className="text-cyan-300 font-semibold">
                {save.rhythmNotes.toLocaleString()} notes
              </span>
              <span className="text-white/20 hidden sm:inline" aria-hidden="true">·</span>
              <span className="text-slate-300 hidden sm:inline">
                Best <strong className="text-white">{save.bestScore.toLocaleString()}</strong>
              </span>
            </div>
          </div>

          {/* Slim Bottom-Edge Play Strip & Compact Navigation Dock */}
          <div className="flex flex-col items-center gap-2.5">
            {/* Compact Floating Track + Mode + Prominent PLAY Button */}
            <div className="hud-panel pointer-events-auto w-full max-w-3xl rounded-2xl px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => setActiveDrawer('music')}
                className="min-w-0 text-left hover:opacity-90 transition-opacity cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Music2 className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  <span className="font-display text-sm font-bold text-white truncate">
                    {activeTrack.title}
                  </span>
                  <span className="text-xs text-slate-400 tabular-nums shrink-0">
                    {activeTrack.bpm} BPM
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 truncate pl-5">
                  {activeTrack.artist} · {activeTrack.genre}
                </div>
              </button>

              <div className="flex items-center gap-2 shrink-0 justify-end">
                <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-white/[0.06]">
                  {MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        audioRef.current?.playUiClick();
                        setMode(m.id);
                      }}
                      className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
                  onClick={() => handleStartRun()}
                  className="inline-flex items-center gap-2 px-6 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-sm font-extrabold tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-lg shadow-amber-500/20"
                >
                  <Play className="w-4 h-4 fill-current" />
                  PLAY
                </button>
              </div>
            </div>

            {/* Compact optional Headstart launcher bar when charges are owned */}
            {(save.headstartCharges.basic > 0 ||
              save.headstartCharges.advanced > 0 ||
              save.headstartCharges.ultimate > 0) && (
              <div className="hud-panel-subtle pointer-events-auto rounded-xl px-3 py-1.5 flex items-center gap-2 text-[11px] tabular-nums">
                <Rocket className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="text-slate-300 font-medium">Headstart:</span>
                {([
                  { tier: 1 as HeadstartTier, key: 'basic' as const, label: 'Basic' },
                  { tier: 2 as HeadstartTier, key: 'advanced' as const, label: 'Advanced' },
                  { tier: 3 as HeadstartTier, key: 'ultimate' as const, label: 'Ultimate' },
                ]).map((h) => {
                  const count = save.headstartCharges[h.key];
                  if (count <= 0) return null;
                  const active = selectedHeadstartTier === h.tier;
                  return (
                    <button
                      key={h.key}
                      type="button"
                      onClick={() =>
                        setSelectedHeadstartTier(active ? 0 : h.tier)
                      }
                      className={`px-2 py-0.5 rounded font-medium cursor-pointer transition-colors ${
                        active
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-white/10 text-slate-200 hover:bg-white/15'
                      }`}
                    >
                      {h.label} ({count})
                    </button>
                  );
                })}
              </div>
            )}

            {/* Ultra-slim single-row navigation bar */}
            <div className="hud-panel-subtle pointer-events-auto w-full max-w-4xl rounded-xl px-2 py-1.5 flex items-center justify-between gap-2 overflow-x-auto hud-scroll-x">
              <div className="flex items-center gap-0.5 sm:gap-1">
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
                  icon={<ShoppingBag className="w-3.5 h-3.5" />}
                  label="Store"
                  onClick={() => {
                    setStoreFocusCharId(null);
                    setActiveDrawer('store');
                  }}
                />
                <DockButton
                  icon={<Wind className="w-3.5 h-3.5" />}
                  label={`Hoverboards (${save.unlockedHoverboards.length}/20)`}
                  onClick={() => setActiveDrawer('hoverboards')}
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
                  icon={<Layers className="w-3.5 h-3.5" />}
                  label="Collection"
                  onClick={() => setActiveDrawer('collection')}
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
              <span className="hidden lg:inline text-[11px] text-slate-400 pr-2 whitespace-nowrap shrink-0">
                {isTouchPlatform
                  ? 'Swipe · Double-tap board'
                  : `WASD · ${save.settings.hoverboardKey.toUpperCase()} board`}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* SEPARATED COMPACT GAMEPLAY HUD (zero permanent directional buttons) */}
      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between safe-hud-play">
          {/* Top HUD Row */}
          <div className="flex items-start justify-between gap-3">
            {/* Score & Streak */}
            <div className="hud-panel-subtle rounded-xl px-3.5 py-2 min-w-[120px]">
              <div className="font-mono text-xl sm:text-2xl font-bold text-white tabular-nums leading-none">
                {hud.score.toLocaleString()}
              </div>
              <div className="flex items-center gap-2 mt-1 text-xs text-slate-300 tabular-nums">
                <span className="text-amber-400 font-semibold">x{hud.multiplier}</span>
                <span aria-hidden="true">·</span>
                <span>{hud.streak} streak</span>
              </div>
            </div>

            {/* Compact Song Progress & Live Beat Readout */}
            <div className="hidden sm:flex hud-panel-subtle rounded-xl px-4 py-2 flex-col items-center min-w-[210px] max-w-xs">
              <div className="text-xs text-white font-semibold truncate max-w-full">
                {activeTrack.title} · {hud.bpm} BPM
              </div>
              <div className="w-full h-1 rounded-full bg-white/15 mt-1.5 overflow-hidden">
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

            {/* Coins, Rhythm Notes, Distance & Pause */}
            <div className="flex items-center gap-2">
              <div className="hud-panel-subtle rounded-xl px-3.5 py-2 text-right tabular-nums">
                <div className="flex items-center justify-end gap-2 text-xs sm:text-sm font-mono font-bold leading-none">
                  <span className="text-amber-300">{hud.coins}c</span>
                  <span className="text-white/25" aria-hidden="true">·</span>
                  <span className="text-cyan-300">{hud.notesCollected}♪</span>
                </div>
                <div className="text-[11px] text-slate-300 mt-1">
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

          {/* Bottom Row: 4-Slot Active Power-Up HUD, Hoverboard Superpower & Character Ability */}
          <div className="flex items-end justify-between gap-2 sm:gap-3">
            <div className="flex flex-col items-start gap-2">
              {slotsFullToast > 0 && (
                <div className="hud-panel-subtle rounded-lg px-2.5 py-1 text-[11px] font-semibold text-amber-200 border border-amber-400/45">
                  4/4 Slots Full · Bonus +5 Coins
                </div>
              )}
              {hoverboardEmptyToast > 0 && (
                <div className="hud-panel-subtle rounded-lg px-2.5 py-1 text-[11px] font-semibold text-rose-200 border border-rose-400/45">
                  No hoverboard uses available. Find hoverboards in Mystery Boxes.
                </div>
              )}

              <div className="flex flex-wrap items-end gap-2">
                {hud.headstartActive && hud.headstartDuration && hud.headstartDuration > 0 && (
                  <div className="hud-panel-subtle rounded-lg px-3 py-1.5 min-w-[122px]">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-amber-300">
                        HEADSTART T{hud.headstartTier}
                      </span>
                      <span className="font-mono tabular-nums text-slate-200">
                        {(hud.headstartRemaining ?? 0).toFixed(1)}s
                      </span>
                    </div>
                    <div className="h-1 w-full bg-white/15 rounded-full mt-1 overflow-hidden">
                      <div
                        className="h-full bg-amber-400 origin-left"
                        style={{
                          transform: `scaleX(${Math.max(0, Math.min(1, (hud.headstartRemaining ?? 0) / hud.headstartDuration))})`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {hud.hoverboardActive && hud.hoverboardDuration && hud.hoverboardDuration > 0 && (
                  <div className="hud-panel-subtle rounded-lg px-3 py-1.5 min-w-[132px]">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className="font-semibold truncate max-w-[96px]"
                        style={{ color: hud.hoverboardAccent ?? '#22d3ee' }}
                      >
                        {hud.hoverboardName}
                      </span>
                      <span className="font-mono tabular-nums text-slate-200">
                        {(hud.hoverboardRemaining ?? 0).toFixed(1)}s
                      </span>
                    </div>
                    <div className="h-1 w-full bg-white/15 rounded-full mt-1 overflow-hidden">
                      <div
                        className="h-full origin-left"
                        style={{
                          backgroundColor: hud.hoverboardAccent ?? '#22d3ee',
                          transform: `scaleX(${Math.max(0, Math.min(1, (hud.hoverboardRemaining ?? 0) / hud.hoverboardDuration))})`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Compact 4-Slot Active Power-Up Bar (Circular SVG Countdown Rings) */}
              <div
                aria-label="Active Power-Up Slots"
                className="flex items-center gap-1.5 sm:gap-2"
              >
                {Array.from({ length: MAX_ACTIVE_POWERUP_SLOTS }).map((_, idx) => {
                  const slot = hud.activePowerUps[idx];
                  if (!slot) {
                    return (
                      <div
                        key={`empty_${idx}`}
                        className="hud-panel-subtle w-11 h-11 sm:w-12 sm:h-12 rounded-full border border-dashed border-white/18 flex items-center justify-center opacity-55"
                        title={`Empty Power-Up Slot ${idx + 1}`}
                      >
                        <span className="text-[10px] font-mono text-slate-400">
                          {idx + 1}
                        </span>
                      </div>
                    );
                  }
                  const meta = POWERUP_META[slot.type];
                  const ratio = Math.max(0, Math.min(1, slot.remaining / Math.max(0.1, slot.duration)));
                  const radius = 19;
                  const circumference = 2 * Math.PI * radius;
                  const dashOffset = circumference * (1 - ratio);
                  const expiring = slot.remaining <= 2.5;

                  return (
                    <div
                      key={slot.type}
                      className={`hud-panel-subtle relative w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center ${
                        expiring ? 'animate-expiring' : ''
                      }`}
                      style={{
                        boxShadow: `0 0 12px ${meta.color}44`,
                      }}
                      title={`${meta.label} L${slot.level} · ${slot.remaining.toFixed(1)}s`}
                    >
                      <svg
                        viewBox="0 0 44 44"
                        className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
                      >
                        <circle
                          cx="22"
                          cy="22"
                          r={radius}
                          fill="none"
                          stroke="rgba(255,255,255,0.16)"
                          strokeWidth="3"
                        />
                        <circle
                          cx="22"
                          cy="22"
                          r={radius}
                          fill="none"
                          stroke={expiring ? '#fbbf24' : meta.color}
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeDasharray={circumference}
                          strokeDashoffset={dashOffset}
                        />
                      </svg>
                      <div className="relative flex flex-col items-center justify-center leading-none">
                        <span style={{ color: expiring ? '#fde047' : meta.color }}>
                          <PowerUpSlotIcon type={slot.type} className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </span>
                        <span className="font-mono text-[9px] font-bold text-white tabular-nums mt-0.5">
                          {Math.ceil(slot.remaining)}s
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-end gap-2">
              {/* Compact Hoverboard Uses Indicator / Trigger when a board is equipped */}
              {hud.hoverboardEquipped && !hud.hoverboardActive && (
                <button
                  type="button"
                  data-ui-interactive="true"
                  onClick={() => engineRef.current?.activateHoverboard()}
                  disabled={(hud.hoverboardCooldown ?? 0) > 0}
                  className={`hud-panel-subtle pointer-events-auto rounded-xl px-3 py-2 text-left min-w-[116px] transition-opacity touch-manipulation border ${
                    (hud.hoverboardUses ?? save.hoverboardUses) <= 0
                      ? 'border-rose-400/35 opacity-75 hover:opacity-95 cursor-pointer'
                      : (hud.hoverboardCooldown ?? 0) > 0
                        ? 'opacity-60 cursor-not-allowed border-white/10'
                        : 'hover:bg-white/15 border-cyan-400/35 cursor-pointer'
                  }`}
                  title="Activate equipped hoverboard (consumes 1 use)"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={`font-bold inline-flex items-center gap-1 ${
                        (hud.hoverboardUses ?? save.hoverboardUses) > 0
                          ? 'text-cyan-300'
                          : 'text-rose-300'
                      }`}
                    >
                      <Shield className="w-3 h-3 shrink-0" />
                      BOARD
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-white font-semibold">
                      ×{Math.max(0, hud.hoverboardUses ?? save.hoverboardUses)}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                    {(hud.hoverboardUses ?? save.hoverboardUses) <= 0
                      ? 'Empty'
                      : (hud.hoverboardCooldown ?? 0) > 0
                        ? `CD ${Math.ceil(hud.hoverboardCooldown ?? 0)}s`
                        : isTouchPlatform
                          ? 'TAP / 2×TAP'
                          : `${save.settings.hoverboardKey.toUpperCase()} / 2×CLICK`}
                  </div>
                </button>
              )}

              {/* Dedicated Epic / Legendary Hoverboard Superpower Control (separate from 4 power-up slots) */}
              {hud.hoverboardActive && hud.boardSuperpowerId && (
                <button
                  type="button"
                  data-ui-interactive="true"
                  onClick={() => engineRef.current?.triggerHoverboardSuperpower()}
                  disabled={(hud.boardSuperpowerCooldown ?? 0) > 0 && !hud.boardSuperpowerActive}
                  className={`hud-panel-subtle pointer-events-auto rounded-xl px-3 py-2 text-left min-w-[132px] transition-opacity touch-manipulation ${
                    hud.boardSuperpowerActive
                      ? 'border'
                      : (hud.boardSuperpowerCooldown ?? 0) > 0
                        ? 'opacity-65 cursor-not-allowed border border-white/10'
                        : 'hover:bg-white/15 border border-white/25 cursor-pointer'
                  }`}
                  style={
                    hud.boardSuperpowerActive
                      ? {
                          borderColor: hud.boardSuperpowerColor ?? '#38bdf8',
                          boxShadow: `0 0 18px ${hud.boardSuperpowerColor ?? '#38bdf8'}55`,
                        }
                      : undefined
                  }
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className="font-bold inline-flex items-center gap-1 truncate max-w-[96px]"
                      style={{ color: hud.boardSuperpowerColor ?? '#38bdf8' }}
                    >
                      <Zap className="w-3 h-3 shrink-0" />
                      {hud.boardSuperpowerName}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-slate-200 shrink-0">
                      {hud.boardSuperpowerActive
                        ? `${(hud.boardSuperpowerRemaining ?? 0).toFixed(1)}s`
                        : (hud.boardSuperpowerCooldown ?? 0) > 0
                          ? `${Math.ceil(hud.boardSuperpowerCooldown ?? 0)}s`
                          : isTouchPlatform
                            ? 'TAP'
                            : save.settings.superpowerKey.toUpperCase()}
                    </span>
                  </div>
                  <div className="h-1 w-full bg-white/15 rounded-full mt-1 overflow-hidden">
                    <div
                      className="h-full origin-left"
                      style={{
                        backgroundColor: hud.boardSuperpowerColor ?? '#38bdf8',
                        transform: `scaleX(${
                          hud.boardSuperpowerActive
                            ? Math.max(
                                0,
                                (hud.boardSuperpowerRemaining ?? 0) /
                                  Math.max(0.1, hud.boardSuperpowerDuration ?? 1),
                              )
                            : Math.max(
                                0,
                                1 -
                                  (hud.boardSuperpowerCooldown ?? 0) /
                                    Math.max(1, hud.boardSuperpowerCooldownMax ?? 30),
                              )
                        })`,
                      }}
                    />
                  </div>
                </button>
              )}

              {/* Exclusive Super Legendary Character Ability Indicator (Stardust / Shadow ONLY) */}
              {hud.abilityId && hud.abilityId !== 'none' && (
                <button
                  type="button"
                  data-ui-interactive="true"
                  onClick={() => engineRef.current?.triggerCharacterAbility()}
                  disabled={(hud.abilityCooldown ?? 0) > 0 && !hud.abilityActive}
                  className={`hud-panel-subtle pointer-events-auto rounded-xl px-3 py-2 text-left min-w-[126px] transition-opacity cursor-pointer touch-manipulation ${
                    hud.abilityActive
                      ? 'border border-violet-300/80'
                      : (hud.abilityCooldown ?? 0) > 0
                        ? 'opacity-65 cursor-not-allowed'
                        : 'hover:bg-white/15 border border-white/15'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={`font-bold ${
                        hud.abilityId === 'time_freeze'
                          ? 'text-fuchsia-200'
                          : 'text-violet-300'
                      }`}
                    >
                      {hud.abilityId === 'time_freeze' ? 'TIME FREEZE' : 'VOID PHASE'}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-slate-200">
                      {hud.abilityActive
                        ? `${(hud.abilityRemaining ?? 0).toFixed(1)}s`
                        : (hud.abilityCooldown ?? 0) > 0
                          ? `${Math.ceil(hud.abilityCooldown ?? 0)}s`
                          : save.settings.abilityKey.toUpperCase()}
                    </span>
                  </div>
                  <div className="h-1 w-full bg-white/15 rounded-full mt-1 overflow-hidden">
                    <div
                      className={`h-full origin-left ${
                        hud.abilityId === 'time_freeze'
                          ? 'bg-fuchsia-300'
                          : 'bg-violet-400'
                      }`}
                      style={{
                        transform: `scaleX(${
                          hud.abilityActive
                            ? Math.max(0, (hud.abilityRemaining ?? 0) / (hud.abilityDuration ?? 5))
                            : Math.max(
                                0,
                                1 - (hud.abilityCooldown ?? 0) / (hud.abilityCooldownMax ?? 60),
                              )
                        })`,
                      }}
                    />
                  </div>
                </button>
              )}

              {hud.distance < 95 && hud.phase === 'playing' && (
                <div className="hidden md:block text-xs text-slate-200/80 px-3 py-1.5 rounded-lg bg-black/35 whitespace-nowrap">
                  {hud.hoverboardEquipped
                    ? isTouchPlatform
                      ? 'Swipe · Double-tap Hoverboard'
                      : `WASD · ${save.settings.hoverboardKey.toUpperCase()} Board · ${save.settings.superpowerKey.toUpperCase()} Power`
                    : isTouchPlatform
                      ? 'Swipe left / right / up / down'
                      : 'Arrows / WASD · Space jump'}
                </div>
              )}
            </div>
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
                onClick={() => handleStartRun()}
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

            {hud.notesCollected > 0 && (
              <p className="text-xs text-center text-cyan-300 tabular-nums">
                Found +{hud.notesCollected} rare Rhythm Note{hud.notesCollected > 1 ? 's' : ''} (saved)
              </p>
            )}

            {hud.boxesEarned > 0 && (
              <p className="text-xs text-center text-violet-300">
                Earned {hud.boxesEarned} Mystery Box{hud.boxesEarned > 1 ? 'es' : ''} — open in Rewards
              </p>
            )}

            <div className="flex flex-col gap-2.5">
              {!hud.reviveUsed && !showReviveConfirm && (
                <button
                  type="button"
                  disabled={save.rhythmNotes < REVIVE_RHYTHM_NOTE_COST}
                  onClick={() => setShowReviveConfirm(true)}
                  className="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed tabular-nums"
                >
                  {save.rhythmNotes >= REVIVE_RHYTHM_NOTE_COST
                    ? `Revive · ${REVIVE_RHYTHM_NOTE_COST} Rhythm Notes`
                    : `Need ${REVIVE_RHYTHM_NOTE_COST} Rhythm Notes (${save.rhythmNotes} owned)`}
                </button>
              )}

              {!hud.reviveUsed && showReviveConfirm && (
                <div className="rounded-xl border border-cyan-400/40 bg-cyan-500/10 p-3 space-y-2.5 text-center">
                  <p className="text-xs text-cyan-100 tabular-nums">
                    Spend <strong>{REVIVE_RHYTHM_NOTE_COST} Rhythm Notes</strong> to continue with a shield? Balance: {save.rhythmNotes} → {Math.max(0, save.rhythmNotes - REVIVE_RHYTHM_NOTE_COST)}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setShowReviveConfirm(false)}
                      className="py-2 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-medium cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={save.rhythmNotes < REVIVE_RHYTHM_NOTE_COST}
                      onClick={() => {
                        if (save.rhythmNotes < REVIVE_RHYTHM_NOTE_COST) return;
                        const revived = engineRef.current?.reviveRun();
                        if (revived) {
                          updateSave((prev) => ({
                            ...prev,
                            rhythmNotes: Math.max(0, prev.rhythmNotes - REVIVE_RHYTHM_NOTE_COST),
                          }));
                        }
                        setShowReviveConfirm(false);
                      }}
                      className="py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-45"
                    >
                      Confirm Revive
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => handleStartRun()}
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Run Again
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowReviveConfirm(false);
                  engineRef.current?.returnToMenu();
                }}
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
          onUpdateImportedSync={handleUpdateImportedSync}
          onClose={closeDrawer}
        />
      )}

      {activeDrawer === 'characters' && (
        <CharactersDrawer
          selectedId={save.selectedCharacterId}
          unlockedIds={save.unlockedCharacters}
          coins={save.coins}
          rhythmNotes={save.rhythmNotes}
          unlockedOutfits={save.unlockedOutfits}
          equippedOutfits={save.equippedOutfits}
          onSelect={handleSelectChar}
          onUnlock={handleUnlockChar}
          onOpenStore={(charId) => {
            setStoreFocusCharId(charId);
            openSubDrawer('store', 'characters');
          }}
          onBack={previousDrawer ? goBackDrawer : undefined}
          onClose={closeDrawer}
        />
      )}

      {activeDrawer === 'store' && (
        <LahseStoreDrawer
          save={save}
          initialCharacterId={storeFocusCharId}
          onPurchaseOutfit={handlePurchaseOutfit}
          onEquipOutfit={handleEquipOutfit}
          onSelectChar={handleSelectChar}
          onUnlockChar={handleUnlockChar}
          onEquipHoverboard={handleEquipHoverboard}
          onSelectWorld={handleSelectWorld}
          onUnlockWorld={handleUnlockWorld}
          onChangeRegion={handleChangeRegion}
          onLogPurchaseRecord={handleLogPurchaseRecord}
          onOpenRewards={() => openSubDrawer('rewards', 'store')}
          onOpenCollection={() => openSubDrawer('collection', 'store')}
          onClose={closeDrawer}
        />
      )}

      {activeDrawer === 'hoverboards' && (
        <HoverboardsDrawer
          unlockedIds={save.unlockedHoverboards}
          equippedId={save.equippedHoverboardId}
          hoverboardUses={save.hoverboardUses}
          hoverboardDurationLevel={save.hoverboardDurationLevel}
          coins={save.coins}
          mysteryBoxes={save.mysteryBoxes}
          hoverboardKey={save.settings.hoverboardKey}
          superpowerKey={save.settings.superpowerKey}
          isTouchPlatform={isTouchPlatform}
          onEquip={handleEquipHoverboard}
          onUpgradeDuration={handleUpgradeHoverboardDuration}
          onOpenRewards={() => openSubDrawer('rewards', 'hoverboards')}
          onBack={previousDrawer ? goBackDrawer : undefined}
          onClose={closeDrawer}
        />
      )}

      {activeDrawer === 'worlds' && (
        <WorldsDrawer
          selectedId={save.selectedEnvironmentId}
          unlockedIds={save.unlockedEnvironments}
          coins={save.coins}
          unlockedRelics={save.unlockedRelics}
          onSelect={handleSelectWorld}
          onUnlock={handleUnlockWorld}
          onOpenCollection={() => openSubDrawer('collection', 'worlds')}
          onBack={previousDrawer ? goBackDrawer : undefined}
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

      {activeDrawer === 'collection' && (
        <CollectionDrawer
          save={save}
          onEquipHoverboard={handleEquipHoverboard}
          onToggleCosmetic={handleToggleCosmetic}
          onOpenRewards={() => openSubDrawer('rewards', 'collection')}
          onBack={previousDrawer ? goBackDrawer : undefined}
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
          onOpenCollection={() => openSubDrawer('collection', 'rewards')}
          onBack={previousDrawer ? goBackDrawer : undefined}
          onClose={closeDrawer}
        />
      )}

      {activeDrawer === 'settings' && (
        <SettingsDrawer
          settings={save.settings}
          isTouchPlatform={isTouchPlatform}
          cloudSync={cloudSync}
          cloudNotice={cloudNotice}
          onProviderSignIn={handleProviderSignIn}
          onSyncNow={handleCloudSyncNow}
          onSignOut={handleCloudSignOut}
          onResolveConflict={handleResolveCloudConflict}
          onChange={handleSettingsChange}
          onClose={closeDrawer}
        />
      )}

      {/* Brief non-blocking entry transition overlays for Stardust's Eternity & Shadow's Realm */}
      {worldTransition?.kind === 'stardust_eternity' && (
        <div
          key={worldTransition.id}
          aria-hidden="true"
          className="animate-stardust-enter fixed inset-0 z-50 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 44%, rgba(255,247,237,0.72) 0%, rgba(245,208,254,0.42) 38%, rgba(36,30,78,0.18) 100%)',
          }}
        />
      )}
      {worldTransition?.kind === 'shadows_realm' && (
        <div
          key={worldTransition.id}
          aria-hidden="true"
          className="animate-shadow-enter fixed inset-0 z-50 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 44%, rgba(147,51,234,0.48) 0%, rgba(15,10,32,0.82) 52%, rgba(3,3,10,0.92) 100%)',
          }}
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
