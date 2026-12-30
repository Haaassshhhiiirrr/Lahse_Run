import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  CHARACTERS,
  ENVIRONMENT_MAP,
  getPowerUpDuration,
  POWERUP_META,
} from './catalog';
import { LahseAudioEngine } from './audioEngine';
import {
  buildCoinMesh,
  buildFlyingTraffic,
  buildMysteryBoxMesh,
  buildNoteMesh,
  buildObstacleMesh,
  buildPlayerRig,
  buildPowerUpMesh,
  buildSideProp,
  buildSkylineBackdrop,
  buildSpringPadVisual,
  buildZiplineWorldRig,
  FlyingCraftEntry,
  ObstacleColliderBounds,
  PlayerRig,
} from './models';
import {
  createBillboardTexture,
  createBuildingWindowTexture,
  createContactShadowTexture,
  createHazardStripeTexture,
  createRoadTexture,
  createSkyGradientTexture,
  createSunHaloTexture,
} from './textures';
import {
  createLightShaftTexture,
  createSoftHazeTexture,
  createWaterNormalTexture,
  ensureUv2,
  getQualityAnisotropy,
  getWorldVisualProfile,
  PbrTextureLibrary,
  WorldVisualProfile,
} from './pbrTextures';
import {
  AtmosphericMotesRig,
  createAtmosphericMotes,
  createVolumetricHazeRig,
  VolumetricHazeRig,
} from './materialShaders';
import { createWaterSurfaceRig, WaterSurfaceRig } from './waterSurface';
import {
  buildHoverboardMesh,
  clampHoverboardDurationLevel,
  getHoverboardDurationForLevel,
  HOVERBOARD_MAP,
  HoverboardMeshBundle,
} from './hoverboards';
import {
  CharacterConfig,
  CharacterOutfit,
  EnvironmentConfig,
  EnvironmentId,
  GameMode,
  GamePhase,
  GameSettings,
  HeadstartTier,
  HoverboardConfig,
  HoverboardSuperpowerId,
  HudSnapshot,
  MusicTrack,
  PowerUpType,
  RhythmJudgment,
  SongSection,
} from './types';

export const MAX_ACTIVE_POWERUP_SLOTS = 4;

const WEIGHTED_SPAWN_POWERUPS: { type: PowerUpType; weight: number }[] = [
  { type: 'magnet', weight: 3.0 },
  { type: 'double_coins', weight: 3.0 },
  { type: 'rhythm_boost', weight: 2.8 },
  { type: 'spring', weight: 2.8 },
  { type: 'multiplier', weight: 2.0 },
  { type: 'speed_boost', weight: 2.0 },
  { type: 'slow_motion', weight: 1.8 },
  { type: 'stardust_trail', weight: 2.0 },
  { type: 'shield', weight: 1.1 },
  { type: 'zipline', weight: 1.0 },
];
import { InputDirection } from './inputController';
import { DEFAULT_POWERUP_LEVELS } from './saveSystem';

const LANE_WIDTH = 2.85;
const LANE_POS = [-LANE_WIDTH, 0, LANE_WIDTH];
const ROAD_WIDTH = LANE_WIDTH * 3 + 0.9;
const TRACK_SEGMENT_LEN = 32;
const SEGMENT_COUNT = 8;
const SPAWN_Z = -132;
const DESPAWN_Z = 22;

import {
  PHYSICS,
  checkSweptObstacleCollision,
  stepVerticalMotion,
  tryJump,
} from './physics';

const _vec3 = new THREE.Vector3();
const _color = new THREE.Color();
const _colorAlt = new THREE.Color();

interface ActiveObstacle {
  id: number;
  kind: 'low' | 'high' | 'full' | 'moving';
  mesh: THREE.Group;
  lane: number;
  z: number;
  baseX: number;
  movePhase: number;
  moveSpeed: number;
  halfWidth: number;
  halfDepth: number;
  height: number;
  bottomY: number;
  passed: boolean;
  nearMissed: boolean;
  glowMat?: THREE.MeshStandardMaterial;
}

interface ActiveCollectible {
  kind: 'coin' | 'note' | 'powerup' | 'mystery' | 'beat_zone';
  mesh: THREE.Object3D;
  lane: number;
  z: number;
  baseY: number;
  phase: number;
  powerUpType?: PowerUpType;
  collected: boolean;
}

interface ParticleItem {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface SidePropEntry {
  group: THREE.Group;
  reactiveMats: THREE.MeshStandardMaterial[];
  dance: boolean;
  shakeKind: 'building' | 'tree' | 'float' | 'lamp' | 'wheel' | 'spire';
  baseX: number;
  baseZ: number;
  baseY: number;
  phase: number;
}

interface BeatTileEntry {
  mat: THREE.MeshStandardMaterial;
  segmentIndex: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRunFinished: (snapshot: HudSnapshot) => void;
  onRhythmNoteCollected?: () => void;
  onSyncNoteCooldown?: (metersSinceLastNote: number) => void;
  onHoverboardConsumed?: (remainingUses: number) => void;
}

export class LahseWorldEngine {
  private container: HTMLElement;
  private audio: LahseAudioEngine;
  private callbacks: EngineCallbacks;

  private isSoftwareGl = false;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  private env: EnvironmentConfig;
  private character: CharacterConfig;
  private activeOutfit: CharacterOutfit | null = null;
  private track: MusicTrack | null = null;
  private settings: GameSettings;
  private powerUpLevels: Record<PowerUpType, number> = { ...DEFAULT_POWERUP_LEVELS };

  private shadowTex: THREE.Texture;
  private roadTex: THREE.CanvasTexture;
  private skyTex: THREE.CanvasTexture;
  private winTex: THREE.CanvasTexture;
  private hazardTex: THREE.CanvasTexture;
  private sunHaloTex: THREE.CanvasTexture;
  private billboardTexs: THREE.CanvasTexture[] = [];
  private pbrLib: PbrTextureLibrary;
  private hazeTex: THREE.CanvasTexture;
  private shaftTex: THREE.CanvasTexture;
  private waterNormalTex: THREE.CanvasTexture;
  private worldProfile: WorldVisualProfile;
  private waterRig: WaterSurfaceRig | null = null;
  private motesRig: AtmosphericMotesRig | null = null;
  private hazeRig: VolumetricHazeRig | null = null;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private useBloom = false;
  private cinematicTime = 0;

  private worldGroup = new THREE.Group();
  private roadSegments: THREE.Group[] = [];
  private sideProps: SidePropEntry[] = [];
  private flyingTraffic: FlyingCraftEntry[] = [];
  private beatTiles: BeatTileEntry[] = [];
  private beatArchMats: THREE.MeshStandardMaterial[] = [];
  private roadMat!: THREE.MeshStandardMaterial;
  private groundMat!: THREE.MeshStandardMaterial;
  private sunDisc!: THREE.Mesh;
  private sunHaloDisc!: THREE.Mesh;
  private moonRingGroup: THREE.Group | null = null;
  private playerRig: PlayerRig;

  private obstacles: ActiveObstacle[] = [];
  private collectibles: ActiveCollectible[] = [];
  private particles: ParticleItem[] = [];
  private envPmremTex: THREE.Texture | null = null;
  private disposedResources = new WeakSet<object>();
  private particleMatRefs = new Map<THREE.Material, number>();
  private particleGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
  private waveGeo = new THREE.TorusGeometry(0.6, 0.048, 8, 28);
  private waveEffects: {
    mesh: THREE.Mesh;
    life: number;
    maxLife: number;
    grow: number;
    riseY: number;
  }[] = [];
  private openingChests: {
    group: THREE.Group;
    lid: THREE.Object3D | null;
    holo: THREE.Object3D | null;
    beam: THREE.Mesh;
    life: number;
    maxLife: number;
  }[] = [];

  // Game state
  private phase: GamePhase = 'menu';
  private mode: GameMode = 'endless';
  private bestScore = 0;
  private score = 0;
  private distance = 0;
  private coinsRun = 0;
  private notesRun = 0;
  private obstaclesDodged = 0;
  private streak = 0;
  private maxStreak = 0;
  private multiplier = 1;
  private perfectCount = 0;
  private greatCount = 0;
  private goodCount = 0;
  private missCount = 0;
  private boxesEarned = 0;
  private reviveUsed = false;
  private newBest = false;

  // STRICT: Max ONE mystery box per complete run (distance-gated against instant restart farming)
  private mysteryBoxSpawnedThisRun = false;
  private mysteryBoxTargetDistance = 580;

  // RARE Rhythm Note currency cooldown (persisted across runs/restarts to prevent farming)
  private metersSinceLastNote = 0;
  private noteThresholdMeters = 2200;
  private lastDodgeMilestonePaid = 0;
  private runFinalized = false;

  // Sky Zipline & Kinetic Spring aerial power-up rigs & state
  private ziplineRig!: {
    group: THREE.Group;
    cableMat: THREE.MeshStandardMaterial;
    harnessGroup: THREE.Group;
    cableMesh: THREE.Mesh;
  };
  private springPadMesh!: THREE.Group;
  private ziplineActive = false;
  private ziplineLevel = 1;
  private ziplineCoinTimer = 0;
  private ziplineTargetY = 4.9;
  private springActive = false;
  private springElapsed = 0;
  private springDuration = 2.6;
  private springPeakHeight = 7.8;
  private springLevel = 1;
  private springPadTimer = 0;
  private speedLineIntensity = 0;

  // Hoverboard System (strictly Mystery-Box unlocked; limited consumable uses + shared duration upgrades)
  private equippedHoverboardId: string | null = null;
  private hoverboardUses = 0;
  private hoverboardDurationLevel = 1;
  private hoverboardEmptyNoticeId = 0;
  private activeHoverboard: HoverboardConfig | null = null;
  private hoverboardBundle: HoverboardMeshBundle | null = null;
  private hoverboardMountGroup = new THREE.Group();
  private hoverboardRemaining = 0;
  private hoverboardDuration = 0;
  private hoverboardCooldown = 0;
  private hoverboardEnterAnim = 0;
  private hoverboardLiftCurr = 0;
  private hoverboardAutoDodgeUsed = false;
  private hoverboardTempPhaseTimer = 0;
  private hoverboardTempMagnetTimer = 0;
  private hoverboardHazardClearTimer = 0;
  private hoverboardElectricBurstTimer = 0;

  // Dedicated Epic & Legendary Hoverboard Superpower state (separate from 4 power-up slots)
  private boardSuperpowerActive = false;
  private boardSuperpowerId: HoverboardSuperpowerId | null = null;
  private boardSuperpowerRemaining = 0;
  private boardSuperpowerDuration = 0;
  private boardSuperpowerCooldowns: Record<string, number> = {};
  private boardSuperpowerColor = '#38bdf8';
  private boardSuperpowerFlightTargetY = 4.2;
  private boardSuperpowerTrailTimer = 0;

  // Exclusive Super Legendary Character Abilities (Stardust TIME FREEZE / Shadow VOID PHASE)
  private abilityActive = false;
  private abilityRemaining = 0;
  private abilityDuration = 5;
  private abilityCooldown = 0;
  private abilityCooldownMax = 60;
  private abilityAuraRing!: THREE.Mesh;

  // Shield Pulse expanding wave ring
  private shieldWaveMesh!: THREE.Mesh;
  private shieldWaveTimer = 0;

  // 3-Tier Headstart launch state (Basic / Advanced / Ultimate)
  private headstartActive = false;
  private headstartTier: HeadstartTier = 0;
  private headstartRemaining = 0;
  private headstartDuration = 0;

  // Player kinematics
  private lane = 1;
  private playerX = 0;
  private playerY = 0;
  private velY = 0;
  private isGrounded = true;
  private jumpsUsed = 0;
  private slideTimer = 0;
  private invulnTimer = 0;
  private runCycle = 0;
  private speed = 22;
  private lastSection: SongSection = 'intro';
  private camShakeAmt = 0;
  private camTilt = 0;
  private camFovCurrent = 62;
  private spawnTimer = 0;
  private obstacleSeq = 1;
  private nextBeatZoneBeat = 8;
  private activeBeatStep = 0;

  // Active power-up timers (strictly capped at MAX_ACTIVE_POWERUP_SLOTS = 4)
  private powerUps: Map<PowerUpType, { remaining: number; duration: number; level: number }> =
    new Map();
  private powerUpSpawnTimer = 14;
  private lastSpawnedPowerUp: PowerUpType | null = null;
  private slotsFullNoticeId = 0;

  // Transient judgment
  private judgmentText: RhythmJudgment | null = null;
  private judgmentId = 0;

  // Loop management
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private hudEmitAccum = 0;
  private elapsedMenu = 0;
  private maxAniso = 1;
  private lastBeatSeen = -1;
  private contextLost = false;
  private trailTimer = 0;
  private ambientBurstTimer = 0;

  constructor(
    container: HTMLElement,
    audio: LahseAudioEngine,
    initialEnvId: EnvironmentId,
    initialCharacter: CharacterConfig,
    initialSettings: GameSettings,
    bestScore: number,
    callbacks: EngineCallbacks,
    initialPowerUpLevels?: Record<PowerUpType, number>,
    initialMetersSinceLastNote = 0,
    initialOutfit?: CharacterOutfit | null,
    initialHoverboardUses = 0,
    initialHoverboardDurationLevel = 1,
  ) {
    this.container = container;
    this.audio = audio;
    this.callbacks = callbacks;
    this.env = ENVIRONMENT_MAP[initialEnvId] ?? ENVIRONMENT_MAP.neon_metropolis;
    this.character = initialCharacter;
    this.activeOutfit =
      initialOutfit && initialOutfit.characterId === initialCharacter.id
        ? initialOutfit
        : null;
    this.settings = initialSettings;
    this.bestScore = bestScore;
    this.metersSinceLastNote = Math.max(0, initialMetersSinceLastNote);
    this.hoverboardUses = Math.max(0, Math.floor(initialHoverboardUses));
    this.hoverboardDurationLevel = clampHoverboardDurationLevel(
      initialHoverboardDurationLevel,
    );
    if (initialPowerUpLevels) {
      this.powerUpLevels = { ...DEFAULT_POWERUP_LEVELS, ...initialPowerUpLevels };
    }

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.worldProfile = getWorldVisualProfile(this.env.ambientType);
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.worldProfile.exposure;
    const dprCap =
      this.isSoftwareGl || this.settings.graphicsQuality === 'low'
        ? 1
        : this.settings.graphicsQuality === 'medium'
          ? 1.5
          : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);

    this.scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envPmremTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envPmremTex;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) /
        Math.max(1, container.clientHeight || window.innerHeight),
      0.2,
      260,
    );
    this.camera.position.set(0, 4.8, 9.5);

    this.hemiLight = new THREE.HemisphereLight(
      this.env.hemiSkyColor,
      this.env.hemiGroundColor,
      this.env.hemiIntensity,
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(
      this.env.keyLightColor,
      this.env.keyLightIntensity,
    );
    this.keyLight.position.set(16, 26, 18);
    this.keyLight.shadow.camera.near = 4;
    this.keyLight.shadow.camera.far = 92;
    this.keyLight.shadow.camera.left = -22;
    this.keyLight.shadow.camera.right = 22;
    this.keyLight.shadow.camera.top = 24;
    this.keyLight.shadow.camera.bottom = -24;
    this.keyLight.shadow.bias = -0.00045;
    this.keyLight.shadow.normalBias = 0.022;
    this.configureShadowQuality(this.settings.graphicsQuality);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(
      this.env.rimLightColor,
      this.env.rimLightIntensity,
    );
    this.rimLight.position.set(-14, 12, -26);
    this.scene.add(this.rimLight);

    const activeAniso = getQualityAnisotropy(this.maxAniso, this.settings.graphicsQuality);
    this.pbrLib = new PbrTextureLibrary(this.maxAniso, this.settings.graphicsQuality);
    this.hazeTex = createSoftHazeTexture();
    this.shaftTex = createLightShaftTexture();
    this.waterNormalTex = createWaterNormalTexture();

    this.shadowTex = createContactShadowTexture();
    this.roadTex = createRoadTexture(this.env, activeAniso);
    this.skyTex = createSkyGradientTexture(this.env);
    this.winTex = createBuildingWindowTexture(
      this.env.accentPrimary,
      this.env.accentSecondary,
      this.env.propPalette[0] ?? '#1e293b',
      activeAniso,
      this.env.ambientType === 'neon_metropolis',
    );
    this.hazardTex = createHazardStripeTexture(
      this.env.accentPrimary,
      '#0f172a',
      activeAniso,
    );
    this.sunHaloTex = createSunHaloTexture(this.env.accentPrimary);
    this.billboardTexs = [0, 1, 2].map((v) =>
      createBillboardTexture(this.env.accentPrimary, this.env.accentSecondary, v),
    );

    this.scene.add(this.worldGroup);
    this.playerRig = buildPlayerRig(
      this.character,
      this.shadowTex,
      this.activeOutfit,
      this.pbrLib,
    );
    this.scene.add(this.playerRig.root);

    this.ziplineRig = buildZiplineWorldRig(this.env);
    this.scene.add(this.ziplineRig.group);
    this.springPadMesh = buildSpringPadVisual('#a3e635');
    this.scene.add(this.springPadMesh);

    this.hoverboardMountGroup.visible = false;
    this.scene.add(this.hoverboardMountGroup);

    this.shieldWaveMesh = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.08, 10, 40),
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.85,
      }),
    );
    this.shieldWaveMesh.rotation.x = Math.PI / 2;
    this.shieldWaveMesh.visible = false;
    this.scene.add(this.shieldWaveMesh);

    this.abilityAuraRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.42, 0.06, 10, 48),
      new THREE.MeshBasicMaterial({
        color: '#f5d0fe',
        transparent: true,
        opacity: 0.82,
      }),
    );
    this.abilityAuraRing.rotation.x = Math.PI / 2;
    this.abilityAuraRing.visible = false;
    this.scene.add(this.abilityAuraRing);

    this.buildEnvironment();
    this.configureBloomPipeline(this.settings.graphicsQuality);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    this.lastTime = performance.now();
    this.emitHud();
    this.scheduleNextFrame();
  }

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private onContextRestored = (): void => {
    this.contextLost = false;
  };

  private configureShadowQuality(quality: GameSettings['graphicsQuality']): void {
    const enabled = !this.isSoftwareGl && quality !== 'low';
    this.renderer.shadowMap.enabled = enabled;
    this.keyLight.castShadow = enabled;
    if (!enabled) return;

    const targetSize = quality === 'ultra' ? 2048 : quality === 'high' ? 1024 : 512;
    this.keyLight.shadow.radius = quality === 'ultra' ? 3.5 : quality === 'high' ? 3.0 : 2.2;
    if (this.keyLight.shadow.mapSize.x !== targetSize) {
      if (this.keyLight.shadow.map) {
        this.keyLight.shadow.map.dispose();
        this.keyLight.shadow.map = null;
      }
      this.keyLight.shadow.mapSize.set(targetSize, targetSize);
      this.keyLight.shadow.needsUpdate = true;
    }
  }

  private disposeBloomPipeline(): void {
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
    if (this.bloomPass) {
      this.bloomPass.dispose();
      this.bloomPass = null;
    }
    this.useBloom = false;
  }

  private configureBloomPipeline(quality: GameSettings['graphicsQuality']): void {
    const wantsBloom = !this.isSoftwareGl && (quality === 'high' || quality === 'ultra');
    if (!wantsBloom) {
      this.disposeBloomPipeline();
      return;
    }
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);

    if (!this.composer || !this.bloomPass) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      // Half-resolution bloom target keeps GPU load light on high-DPI & mobile displays
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2))),
        this.worldProfile.bloomStrength,
        this.worldProfile.bloomRadius,
        this.worldProfile.bloomThreshold,
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    } else {
      this.composer.setSize(w, h);
      this.bloomPass.resolution.set(
        Math.max(1, Math.floor(w / 2)),
        Math.max(1, Math.floor(h / 2)),
      );
    }

    const strengthMul = quality === 'ultra' ? 1.18 : 0.85;
    const flashScale = this.settings.reducedFlashing ? 0.5 : 1.0;
    this.bloomPass.strength = this.worldProfile.bloomStrength * strengthMul * flashScale;
    this.bloomPass.radius = this.worldProfile.bloomRadius;
    this.bloomPass.threshold = this.worldProfile.bloomThreshold;
    this.useBloom = true;
  }

  private clearWorldGroup(): void {
    if (this.waterRig) {
      this.worldGroup.remove(this.waterRig.group);
      this.waterRig.dispose();
      this.waterRig = null;
    }
    if (this.motesRig) {
      this.worldGroup.remove(this.motesRig.points);
      this.motesRig.dispose();
      this.motesRig = null;
    }
    if (this.hazeRig) {
      this.worldGroup.remove(this.hazeRig.group);
      this.hazeRig.dispose();
      this.hazeRig = null;
    }
    while (this.worldGroup.children.length > 0) {
      const child = this.worldGroup.children[0];
      this.worldGroup.remove(child);
      this.safeDisposeObject(child);
    }
    this.roadSegments = [];
    this.sideProps = [];
    this.flyingTraffic = [];
    this.beatTiles = [];
    this.beatArchMats = [];
  }

  private buildEnvironment(): void {
    this.clearWorldGroup();

    this.worldProfile = getWorldVisualProfile(this.env.ambientType);
    const activeAniso = getQualityAnisotropy(this.maxAniso, this.settings.graphicsQuality);
    this.pbrLib.setQuality(this.maxAniso, this.settings.graphicsQuality);

    this.roadTex.dispose();
    this.skyTex.dispose();
    this.winTex.dispose();
    this.hazardTex.dispose();
    this.sunHaloTex.dispose();
    for (const bt of this.billboardTexs) bt.dispose();

    this.roadTex = createRoadTexture(this.env, activeAniso);
    this.skyTex = createSkyGradientTexture(this.env);
    this.winTex = createBuildingWindowTexture(
      this.env.accentPrimary,
      this.env.accentSecondary,
      this.env.propPalette[0] ?? '#1e293b',
      activeAniso,
      this.env.ambientType === 'neon_metropolis',
    );
    this.hazardTex = createHazardStripeTexture(
      this.env.accentPrimary,
      '#0f172a',
      activeAniso,
    );
    this.sunHaloTex = createSunHaloTexture(this.env.accentPrimary);
    this.billboardTexs = [0, 1, 2].map((v) =>
      createBillboardTexture(this.env.accentPrimary, this.env.accentSecondary, v),
    );

    this.scene.background = this.skyTex;
    this.scene.fog = new THREE.FogExp2(
      this.env.fogColor,
      this.env.fogDensity * this.worldProfile.fogScale,
    );
    this.renderer.toneMappingExposure = this.worldProfile.exposure;

    this.keyLight.color.set(this.env.keyLightColor);
    this.keyLight.intensity = this.env.keyLightIntensity;
    this.hemiLight.color.set(this.env.hemiSkyColor);
    this.hemiLight.groundColor.set(this.env.hemiGroundColor);
    this.hemiLight.intensity = this.env.hemiIntensity;
    this.rimLight.color.set(this.env.rimLightColor);
    this.rimLight.intensity = this.env.rimLightIntensity;

    if (this.bloomPass) {
      const strengthMul = this.settings.graphicsQuality === 'ultra' ? 1.18 : 0.85;
      const flashScale = this.settings.reducedFlashing ? 0.5 : 1.0;
      this.bloomPass.strength = this.worldProfile.bloomStrength * strengthMul * flashScale;
      this.bloomPass.radius = this.worldProfile.bloomRadius;
      this.bloomPass.threshold = this.worldProfile.bloomThreshold;
    }

    // Distant celestial disc / ringed moon / dark eclipse sun with soft atmospheric halo
    this.moonRingGroup = null;
    const isStardustWorld = this.env.ambientType === 'stardust_eternity';
    const isShadowsWorld = this.env.ambientType === 'shadows_realm';
    const sunGeo = new THREE.CircleGeometry(isStardustWorld || isShadowsWorld ? 23 : 20, 40);
    const sunMat = new THREE.MeshBasicMaterial({
      color: isShadowsWorld
        ? '#05040d'
        : isStardustWorld
          ? '#fff7ed'
          : this.env.accentPrimary,
      transparent: !isShadowsWorld,
      opacity: isShadowsWorld
        ? 1.0
        : isStardustWorld
          ? 0.92
          : this.env.ambientType === 'shadow_realm' ||
              this.env.ambientType === 'haunted_district'
            ? 0.58
            : 0.42,
      fog: false,
    });
    this.sunDisc = new THREE.Mesh(sunGeo, sunMat);
    this.sunDisc.position.set(0, isStardustWorld || isShadowsWorld ? 28 : 26, -186);
    this.worldGroup.add(this.sunDisc);

    if (isStardustWorld) {
      const rg = new THREE.Group();
      rg.position.copy(this.sunDisc.position);
      const r1 = new THREE.Mesh(
        new THREE.TorusGeometry(33, 0.55, 8, 64),
        new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0.72, fog: false }),
      );
      r1.rotation.x = Math.PI / 2.6;
      r1.rotation.y = 0.24;
      rg.add(r1);
      const r2 = new THREE.Mesh(
        new THREE.TorusGeometry(40, 0.35, 8, 64),
        new THREE.MeshBasicMaterial({ color: '#f5d0fe', transparent: true, opacity: 0.48, fog: false }),
      );
      r2.rotation.x = Math.PI / 2.9;
      r2.rotation.y = -0.35;
      rg.add(r2);
      this.moonRingGroup = rg;
      this.worldGroup.add(rg);
    } else if (isShadowsWorld) {
      const rg = new THREE.Group();
      rg.position.copy(this.sunDisc.position);
      const corona = new THREE.Mesh(
        new THREE.TorusGeometry(23.8, 1.35, 10, 64),
        new THREE.MeshBasicMaterial({ color: '#a855f7', transparent: true, opacity: 0.92, fog: false }),
      );
      rg.add(corona);
      const crimsonRing = new THREE.Mesh(
        new THREE.TorusGeometry(26.5, 0.42, 8, 64),
        new THREE.MeshBasicMaterial({ color: '#dc2626', transparent: true, opacity: 0.65, fog: false }),
      );
      rg.add(crimsonRing);
      this.moonRingGroup = rg;
      this.worldGroup.add(rg);
    }

    this.sunHaloDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(isStardustWorld || isShadowsWorld ? 104 : 86, isStardustWorld || isShadowsWorld ? 104 : 86),
      new THREE.MeshBasicMaterial({
        map: this.sunHaloTex,
        transparent: true,
        opacity: isShadowsWorld ? 0.72 : isStardustWorld ? 0.78 : 0.62,
        depthWrite: false,
        fog: false,
      }),
    );
    this.sunHaloDisc.position.set(0, isStardustWorld || isShadowsWorld ? 28 : 26, -188);
    this.worldGroup.add(this.sunHaloDisc);

    // Layered distant skyline backdrop flanking far behind the open horizon
    this.worldGroup.add(buildSkylineBackdrop(this.env));

    // Subtle distant flying traffic / ambient gliders crossing high above the skyline
    this.flyingTraffic = buildFlyingTraffic(this.env);
    for (const fc of this.flyingTraffic) {
      this.worldGroup.add(fc.group);
    }

    const groundMaps = this.pbrLib.get(this.worldProfile.groundSurface);
    const roadMaps = this.pbrLib.get(this.worldProfile.roadSurface);
    const buildingMaps = this.pbrLib.get(this.worldProfile.buildingSurface);
    const obstacleMaps = this.pbrLib.get(this.worldProfile.obstacleSurface);

    this.groundMat = new THREE.MeshStandardMaterial({
      color: this.env.groundColor,
      normalMap: groundMaps.normalMap,
      normalScale: new THREE.Vector2(
        this.worldProfile.groundNormalScale,
        this.worldProfile.groundNormalScale,
      ),
      roughnessMap: groundMaps.roughnessMap,
      aoMap: groundMaps.aoMap,
      aoMapIntensity: 0.55,
      metalnessMap: groundMaps.metalnessMap ?? null,
      roughness: this.worldProfile.groundRoughness,
      metalness: groundMaps.metalnessMap ? 1.0 : this.worldProfile.groundMetalness,
    });
    const groundGeo = new THREE.PlaneGeometry(340, 360);
    ensureUv2(groundGeo);
    const ground = new THREE.Mesh(groundGeo, this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.35, -80);
    ground.receiveShadow = true;
    this.worldGroup.add(ground);

    // Flanking reflective water surface with animated GLSL caustics (planar Reflector on high/ultra)
    if (this.worldProfile.hasWaterPlane) {
      this.waterRig = createWaterSurfaceRig(
        this.worldProfile,
        this.env.skyBottom,
        this.waterNormalTex,
        this.settings.graphicsQuality,
        this.isSoftwareGl,
      );
      this.worldGroup.add(this.waterRig.group);
    }

    // Volumetric horizon haze curtains & subtle light shafts
    this.hazeRig = createVolumetricHazeRig(
      this.env,
      this.worldProfile,
      this.hazeTex,
      this.shaftTex,
      this.settings.graphicsQuality,
    );
    this.worldGroup.add(this.hazeRig.group);

    // GPU-animated ambient atmospheric motes (dust, embers, bubbles, spores, stardust)
    this.motesRig = createAtmosphericMotes(
      this.worldProfile,
      this.settings.graphicsQuality,
    );
    this.worldGroup.add(this.motesRig.points);

    this.roadMat = new THREE.MeshStandardMaterial({
      map: this.roadTex,
      normalMap: roadMaps.normalMap,
      normalScale: new THREE.Vector2(
        this.worldProfile.roadNormalScale,
        this.worldProfile.roadNormalScale,
      ),
      roughnessMap: roadMaps.roughnessMap,
      aoMap: roadMaps.aoMap,
      aoMapIntensity: 0.48,
      metalnessMap: roadMaps.metalnessMap ?? null,
      roughness: this.worldProfile.roadRoughness,
      metalness: roadMaps.metalnessMap ? 1.0 : this.worldProfile.roadMetalness,
    });

    const railMat = new THREE.MeshStandardMaterial({
      color: this.env.roadEdge,
      emissive: this.env.roadEdge,
      emissiveIntensity: 0.78,
      roughness: 0.22,
      metalness: 0.68,
    });
    this.beatArchMats.push(railMat);

    // Build reusable track segments + sequential beat-lit tile strips + side props
    for (let i = 0; i < SEGMENT_COUNT; i++) {
      const seg = new THREE.Group();
      const z = 18 - i * TRACK_SEGMENT_LEN;
      seg.position.set(0, 0, z);

      const deckGeo = new THREE.BoxGeometry(ROAD_WIDTH, 0.36, TRACK_SEGMENT_LEN);
      ensureUv2(deckGeo);
      const deck = new THREE.Mesh(deckGeo, this.roadMat);
      deck.position.y = -0.18;
      deck.receiveShadow = true;
      seg.add(deck);

      // Luminous beat-reactive track tile bands (polygonOffset prevents z-fighting)
      for (let t = 0; t < 2; t++) {
        const tileMat = new THREE.MeshStandardMaterial({
          color: this.env.accentPrimary,
          emissive: this.env.accentPrimary,
          emissiveIntensity: 0.22,
          transparent: true,
          opacity: 0.32,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        const tile = new THREE.Mesh(
          new THREE.PlaneGeometry(ROAD_WIDTH - 0.55, 2.2),
          tileMat,
        );
        tile.rotation.x = -Math.PI / 2;
        tile.position.set(0, 0.02, -8 + t * 16);
        seg.add(tile);
        this.beatTiles.push({ mat: tileMat, segmentIndex: i * 2 + t });
      }

      for (const sx of [-ROAD_WIDTH / 2 - 0.18, ROAD_WIDTH / 2 + 0.18]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.26, 0.38, TRACK_SEGMENT_LEN),
          railMat,
        );
        rail.position.set(sx, 0.14, 0);
        seg.add(rail);
      }

      // Low-profile roadside curb beacon lights seated flush along outer rails (road stays 100% open overhead)
      const curbGlowMat = new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? this.env.accentPrimary : this.env.accentSecondary,
        emissive: i % 2 === 0 ? this.env.accentPrimary : this.env.accentSecondary,
        emissiveIntensity: 0.7,
        roughness: 0.22,
        metalness: 0.6,
      });
      this.beatArchMats.push(curbGlowMat);
      for (const bz of [-10, 6]) {
        for (const sx of [-ROAD_WIDTH / 2 - 0.34, ROAD_WIDTH / 2 + 0.34]) {
          const marker = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 1.35), curbGlowMat);
          marker.position.set(sx, 0.34, bz);
          seg.add(marker);
        }
      }

      this.roadSegments.push(seg);
      this.worldGroup.add(seg);

      for (const side of [-1, 1]) {
        const basePropX =
          this.env.ambientType === 'neon_metropolis' ||
          this.env.ambientType === 'royal_nocturne'
            ? 10.1
            : this.env.ambientType === 'shadow_realm' ||
                this.env.ambientType === 'haunted_district'
              ? 10.8
              : 9.1;
        const propOffsetX = basePropX + ((i + (side > 0 ? 1 : 0)) % 2) * 0.75;
        const prop = buildSideProp(
          this.env,
          this.winTex,
          side,
          i * 2 + (side > 0 ? 1 : 0),
          this.billboardTexs,
          { building: buildingMaps, detail: obstacleMaps },
        );
        prop.group.position.set(side * propOffsetX, 0, z - (side > 0 ? 10 : 2));
        this.worldGroup.add(prop.group);
        this.sideProps.push({
          group: prop.group,
          reactiveMats: prop.reactiveMats,
          dance: prop.dance,
          shakeKind: prop.shakeKind,
          baseX: prop.group.position.x,
          baseZ: prop.group.position.z,
          baseY: 0,
          phase: i * 0.9 + (side > 0 ? 1.5 : 0),
        });
      }
    }
  }

  public setEnvironment(envId: EnvironmentId): void {
    const next = ENVIRONMENT_MAP[envId];
    if (!next || next.id === this.env.id) return;
    this.env = next;
    this.buildEnvironment();
    if (this.ziplineRig) {
      this.ziplineRig.cableMat.color.set(this.env.accentPrimary);
      this.ziplineRig.cableMat.emissive.set(this.env.accentPrimary);
    }
  }

  public setCharacter(char: CharacterConfig, outfit?: CharacterOutfit | null): void {
    const validOutfit =
      outfit && outfit.characterId === char.id ? outfit : null;
    const prevOutfitId = this.activeOutfit?.id ?? null;
    const nextOutfitId = validOutfit?.id ?? null;
    if (char.id === this.character.id && prevOutfitId === nextOutfitId) return;
    this.character = char;
    this.activeOutfit = validOutfit;
    this.scene.remove(this.playerRig.root);
    this.safeDisposeObject(this.playerRig.root);
    if (!this.disposedResources.has(this.playerRig.faceTex)) {
      this.disposedResources.add(this.playerRig.faceTex);
      this.playerRig.faceTex.dispose();
    }
    this.playerRig = buildPlayerRig(char, this.shadowTex, this.activeOutfit, this.pbrLib);
    this.scene.add(this.playerRig.root);
  }

  public setOutfit(outfit: CharacterOutfit | null): void {
    this.setCharacter(this.character, outfit);
  }

  public setTrack(track: MusicTrack): void {
    this.track = track;
    // Never overwrite the player's explicitly selected world when changing tracks or initializing.
  }

  public setPowerUpLevels(levels: Record<PowerUpType, number>): void {
    this.powerUpLevels = { ...DEFAULT_POWERUP_LEVELS, ...levels };
  }

  public setSettings(settings: GameSettings): void {
    const qualityChanged = settings.graphicsQuality !== this.settings.graphicsQuality;
    const flashChanged = settings.reducedFlashing !== this.settings.reducedFlashing;
    this.settings = settings;
    if (qualityChanged) {
      const dprCap =
        this.isSoftwareGl || settings.graphicsQuality === 'low'
          ? 1
          : settings.graphicsQuality === 'medium'
            ? 1.5
            : 2;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
      this.pbrLib.setQuality(this.maxAniso, settings.graphicsQuality);
      this.configureShadowQuality(settings.graphicsQuality);
      this.buildEnvironment();
      this.configureBloomPipeline(settings.graphicsQuality);
    } else if (flashChanged && this.bloomPass) {
      const strengthMul = settings.graphicsQuality === 'ultra' ? 1.18 : 0.85;
      const flashScale = settings.reducedFlashing ? 0.5 : 1.0;
      this.bloomPass.strength = this.worldProfile.bloomStrength * strengthMul * flashScale;
    }
  }

  public setBestScore(best: number): void {
    this.bestScore = best;
  }

  public setEquippedHoverboard(boardId: string | null): void {
    this.equippedHoverboardId = boardId && HOVERBOARD_MAP[boardId] ? boardId : null;
  }

  public setHoverboardUses(uses: number): void {
    this.hoverboardUses = Math.max(0, Math.floor(Number.isFinite(uses) ? uses : 0));
  }

  public setHoverboardDurationLevel(level: number): void {
    this.hoverboardDurationLevel = clampHoverboardDurationLevel(level);
  }

  public activateHoverboard(): boolean {
    if (this.phase !== 'playing') return false;
    if (this.activeHoverboard || this.hoverboardCooldown > 0) return false;
    if (!this.equippedHoverboardId) return false;
    const board = HOVERBOARD_MAP[this.equippedHoverboardId];
    if (!board) return false;

    // Require at least 1 available consumable hoverboard use before activating
    if (this.hoverboardUses < 1) {
      this.hoverboardEmptyNoticeId += 1;
      this.audio.playUiClick();
      this.emitHud();
      return false;
    }

    let bundle: HoverboardMeshBundle;
    try {
      bundle = buildHoverboardMesh(board, this.pbrLib.get('brushed_metal'));
    } catch {
      // Do NOT consume a hoverboard use if activation/mesh construction fails
      return false;
    }

    // Consume exactly ONE use only after validation & mesh build succeed
    this.hoverboardUses = Math.max(0, this.hoverboardUses - 1);
    this.callbacks.onHoverboardConsumed?.(this.hoverboardUses);

    this.clearHoverboardMesh();
    this.hoverboardBundle = bundle;
    this.hoverboardMountGroup.add(bundle.group);
    this.hoverboardMountGroup.visible = true;

    const upgradedDuration = getHoverboardDurationForLevel(this.hoverboardDurationLevel);
    this.activeHoverboard = board;
    this.hoverboardDuration = upgradedDuration;
    this.hoverboardRemaining = upgradedDuration;
    this.hoverboardEnterAnim = 0.28;
    this.hoverboardAutoDodgeUsed = false;
    this.hoverboardHazardClearTimer = 0.35;
    this.hoverboardElectricBurstTimer = 0;

    // Only Mythic boards retain their existing launch-window effects; Common & Rare stay standard 1-hit protection
    this.hoverboardTempPhaseTimer =
      board.rarity === 'Mythic' && board.abilityId === 'void_invuln'
        ? Math.min(4.0, upgradedDuration)
        : 0;
    this.hoverboardTempMagnetTimer =
      board.rarity === 'Mythic' && board.abilityId === 'celestial_combo'
        ? Math.min(5.0, upgradedDuration)
        : 0;

    this.audio.playHoverboardActivate(board.rarity);
    this.spawnBurst(this.playerX, this.playerY + 0.35, 0, board.accentColor, 20, 11);
    this.showJudgment('GREAT');
    this.emitHud();
    return true;
  }

  public triggerHoverboardSuperpower(): boolean {
    if (this.phase !== 'playing') return false;
    const board = this.activeHoverboard;
    if (!board || !board.superpower) return false;
    if (this.boardSuperpowerActive) return false;
    if (this.hoverboardRemaining <= 0.1) return false;
    const remainingCd = this.boardSuperpowerCooldowns[board.id] ?? 0;
    if (remainingCd > 0) return false;

    const sp = board.superpower;
    // Superpower active duration never exceeds the board's remaining active time
    const effectiveDuration = Math.min(sp.durationSec, Math.max(0.1, this.hoverboardRemaining));
    this.boardSuperpowerActive = true;
    this.boardSuperpowerId = sp.id;
    this.boardSuperpowerDuration = effectiveDuration;
    this.boardSuperpowerRemaining = effectiveDuration;
    this.boardSuperpowerColor = sp.color;
    this.boardSuperpowerCooldowns[board.id] = sp.cooldownSec;
    this.boardSuperpowerTrailTimer = 0;

    // Distinct per-superpower activation VFX & instant functional gameplay impact
    const mat = this.abilityAuraRing.material as THREE.MeshBasicMaterial;
    mat.color.set(sp.color);
    this.abilityAuraRing.visible = true;
    this.camShakeAmt = Math.max(this.camShakeAmt, board.rarity === 'Legendary' ? 0.34 : 0.24);

    if (sp.id === 'inferno_wave') {
      // Clears up to 4 obstacles ahead cleanly (never clears the entire track)
      this.audio.playHoverboardBreak();
      this.spawnCollectionWave(this.playerX, 0.7, -1.2, '#f97316', 7.6, false, 0.55);
      this.spawnDirectionalStreaks(this.playerX, 0.85, -1, '#ef4444', 16);
      let cleared = 0;
      const ahead = this.obstacles
        .map((obs, idx) => ({ obs, idx }))
        .filter(({ obs }) => obs.z > -46 && obs.z < 2)
        .sort((a, b) => b.obs.z - a.obs.z);
      const toRemove = new Set<number>();
      for (const entry of ahead) {
        if (cleared >= 4) break;
        cleared += 1;
        toRemove.add(entry.idx);
        this.spawnBurst(entry.obs.mesh.position.x, 1.0, entry.obs.z, '#f97316', 14, 11);
        this.spawnBurst(entry.obs.mesh.position.x, 1.2, entry.obs.z, '#fde047', 8, 9);
      }
      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        if (toRemove.has(i)) {
          this.scene.remove(this.obstacles[i].mesh);
          this.safeDisposeObject(this.obstacles[i].mesh);
          this.obstacles.splice(i, 1);
        }
      }
      if (cleared > 0) {
        this.score += Math.round(cleared * 90 * this.multiplier);
      }
      this.showJudgment('DROP!');
    } else if (sp.id === 'aurora_flight') {
      this.audio.playSpringLaunch();
      this.boardSuperpowerFlightTargetY = 4.35;
      this.slideTimer = 0;
      this.spawnCollectionWave(this.playerX, this.playerY + 0.6, 0, '#67e8f9', 6.4, false, 0.5);
      this.spawnBurst(this.playerX, this.playerY + 0.6, 0, '#2dd4bf', 20, 12);
      // Spawn reachable airborne coin ribbon along flight path
      for (let k = 0; k < 4; k++) {
        this.spawnCollectible(
          'coin',
          this.lane,
          -16 - k * 5.8,
          this.boardSuperpowerFlightTargetY + 0.75,
        );
      }
      this.showJudgment('PERFECT');
    } else if (sp.id === 'rhythm_surge') {
      this.audio.playRhythmHit('PERFECT');
      this.spawnCollectionWave(this.playerX, this.playerY + 1.0, 0, '#f472b6', 8.2, false, 0.55);
      this.spawnCollectionWave(this.playerX, this.playerY + 1.0, 0, '#c084fc', 5.8, true, 0.45);
      this.spawnBurst(this.playerX, this.playerY + 1.0, 0, '#ec4899', 18, 12);
      this.showJudgment('PERFECT');
    } else if (sp.id === 'celestial_magnet') {
      this.audio.playTimeFreeze();
      this.spawnCollectionWave(this.playerX, this.playerY + 1.1, 0, '#fde68a', 8.5, false, 0.58);
      this.spawnCollectionWave(this.playerX, this.playerY + 1.1, 0, '#c084fc', 6.5, true, 0.5);
      this.spawnBurst(this.playerX, this.playerY + 1.1, 0, '#fde68a', 22, 13);
      this.showJudgment('PERFECT');
    } else if (sp.id === 'gravity_well') {
      this.audio.playPowerUp();
      this.spawnCollectionWave(this.playerX, this.playerY + 1.1, 0, '#c084fc', 7.2, false, 0.52);
      this.spawnBurst(this.playerX, this.playerY + 1.1, 0, '#a855f7', 18, 11);
      this.showJudgment('GREAT');
    } else if (sp.id === 'phase_shift') {
      this.audio.playVoidPhase();
      this.spawnCollectionWave(this.playerX, this.playerY + 1.0, 0, '#34d399', 6.2, true, 0.46);
      this.spawnBurst(this.playerX, this.playerY + 1.0, 0, '#10b981', 18, 11);
      this.showJudgment('GREAT');
    } else if (sp.id === 'shadow_eclipse') {
      this.audio.playVoidPhase();
      this.spawnCollectionWave(this.playerX, this.playerY + 1.0, 0, '#7c3aed', 7.4, false, 0.54);
      this.spawnBurst(this.playerX, this.playerY + 1.0, 0, '#18181b', 22, 13);
      this.spawnBurst(this.playerX, this.playerY + 1.0, 0, '#a78bfa', 18, 12);
      this.showJudgment('PERFECT');
    } else if (sp.id === 'prism_overdrive') {
      this.audio.playHoverboardActivate('Legendary');
      this.spawnCollectionWave(this.playerX, this.playerY + 1.0, 0, '#38bdf8', 7.6, false, 0.52);
      this.spawnCollectionWave(this.playerX, this.playerY + 1.0, 0, '#f472b6', 5.8, true, 0.46);
      this.spawnBurst(this.playerX, this.playerY + 1.0, 0, '#fde047', 16, 12);
      this.spawnBurst(this.playerX, this.playerY + 1.0, 0, '#38bdf8', 16, 12);
      this.showJudgment('PERFECT');
    }

    this.emitHud();
    return true;
  }

  public triggerCharacterAbility(): boolean {
    if (this.phase !== 'playing') return false;
    if (this.character.abilityId === 'none') return false;
    if (this.abilityActive || this.abilityCooldown > 0) return false;

    const dur = this.character.abilityDurationSec ?? 5;
    const cd = this.character.abilityCooldownSec ?? 60;
    this.abilityActive = true;
    this.abilityDuration = dur;
    this.abilityRemaining = dur;
    this.abilityCooldown = cd;
    this.abilityCooldownMax = cd;

    const mat = this.abilityAuraRing.material as THREE.MeshBasicMaterial;
    if (this.character.abilityId === 'time_freeze') {
      mat.color.set('#e9d5ff');
      this.audio.playTimeFreeze();
      this.spawnBurst(this.playerX, this.playerY + 1.2, 0, '#f5d0fe', 26, 14);
      this.spawnBurst(this.playerX, this.playerY + 1.4, 0, '#e2e8f0', 18, 12);
    } else {
      mat.color.set('#8b5cf6');
      this.audio.playVoidPhase();
      this.spawnBurst(this.playerX, this.playerY + 1.2, 0, '#18181b', 24, 13);
      this.spawnBurst(this.playerX, this.playerY + 1.2, 0, '#a78bfa', 18, 12);
    }
    this.abilityAuraRing.visible = true;
    this.camShakeAmt = Math.max(this.camShakeAmt, 0.24);
    this.showJudgment('PERFECT');
    this.emitHud();
    return true;
  }

  private clearHoverboardMesh(): void {
    while (this.hoverboardMountGroup.children.length > 0) {
      this.hoverboardMountGroup.remove(this.hoverboardMountGroup.children[0]);
    }
    this.hoverboardBundle = null;
    this.hoverboardMountGroup.visible = false;
  }

  private endBoardSuperpower(grantSafetyGrace: boolean): void {
    if (!this.boardSuperpowerActive) return;
    const endedId = this.boardSuperpowerId;
    this.boardSuperpowerActive = false;
    this.boardSuperpowerId = null;
    this.boardSuperpowerRemaining = 0;
    if (!this.abilityActive) {
      this.abilityAuraRing.visible = false;
    }
    if (endedId === 'aurora_flight' && !this.ziplineActive && !this.springActive) {
      this.isGrounded = false;
      this.velY = -3.5;
      if (grantSafetyGrace) {
        this.invulnTimer = Math.max(this.invulnTimer, 0.95);
      }
    } else if (
      (endedId === 'phase_shift' || endedId === 'shadow_eclipse') &&
      grantSafetyGrace
    ) {
      this.invulnTimer = Math.max(this.invulnTimer, 0.65);
    }
  }

  private dismissHoverboard(shattered: boolean): void {
    if (!this.activeHoverboard) return;
    const board = this.activeHoverboard;
    this.activeHoverboard = null;
    this.hoverboardRemaining = 0;
    this.hoverboardLiftCurr = 0;
    this.hoverboardTempPhaseTimer = 0;
    this.hoverboardTempMagnetTimer = 0;
    this.hoverboardElectricBurstTimer = 0;
    this.endBoardSuperpower(true);
    this.hoverboardCooldown = 2.0; // Brief cooldown prevents spam
    this.clearHoverboardMesh();

    if (shattered) {
      const grace = board.rarity === 'Mythic' ? 2.4 : 1.75;
      this.invulnTimer = Math.max(this.invulnTimer, grace);
      this.camShakeAmt = Math.max(this.camShakeAmt, 0.48);
      this.audio.playHoverboardBreak();
      this.spawnBurst(this.playerX, this.playerY + 0.5, 0, board.accentColor, 28, 14);
      this.spawnBurst(this.playerX, this.playerY + 0.6, 0, board.primaryColor, 18, 12);

      // Standard protective clear around impact site so player has safe breathing room
      const clearRadius = 18;
      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        if (this.obstacles[i].z > -clearRadius && this.obstacles[i].z < 6) {
          this.spawnBurst(
            this.obstacles[i].mesh.position.x,
            1.1,
            this.obstacles[i].z,
            board.abilityId === 'explosive_break' ? '#f97316' : board.accentColor,
            10,
            9,
          );
          this.scene.remove(this.obstacles[i].mesh);
          this.safeDisposeObject(this.obstacles[i].mesh);
          this.obstacles.splice(i, 1);
        }
      }
      this.showJudgment('GREAT');
    } else {
      this.spawnBurst(this.playerX, this.playerY + 0.35, 0, board.accentColor, 12, 7);
    }
  }

  private triggerShieldPulseWave(): void {
    this.shieldWaveTimer = 0.55;
    this.shieldWaveMesh.visible = true;
    this.shieldWaveMesh.position.set(this.playerX, this.playerY + 1.0, 0);
    this.shieldWaveMesh.scale.setScalar(0.5);
    this.audio.playShieldPulse();
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public startRun(
    mode: GameMode,
    track: MusicTrack,
    envId?: EnvironmentId,
    headstartTier: HeadstartTier = 0,
  ): void {
    this.mode = mode;
    this.track = track;
    if (envId && envId !== this.env.id) {
      this.setEnvironment(envId);
    }
    this.clearDynamicEntities();

    this.phase = 'playing';
    this.score = 0;
    this.distance = 0;
    this.coinsRun = 0;
    this.notesRun = 0;
    this.obstaclesDodged = 0;
    this.streak = 0;
    this.maxStreak = 0;
    this.multiplier = 1;
    this.perfectCount = 0;
    this.greatCount = 0;
    this.goodCount = 0;
    this.missCount = 0;
    this.boxesEarned = 0;
    this.reviveUsed = false;
    this.newBest = false;

    // Reset STRICT 1-mystery-box-per-run quota (distance-gated against restart farming)
    this.mysteryBoxSpawnedThisRun = false;
    this.mysteryBoxTargetDistance = 780 + Math.random() * 920;
    this.noteThresholdMeters = 3600 + Math.random() * 2600;
    this.lastDodgeMilestonePaid = 0;
    this.runFinalized = false;

    // Reset Zipline & Spring aerial states
    this.ziplineActive = false;
    this.ziplineRig.group.visible = false;
    this.springActive = false;
    this.springElapsed = 0;
    this.springPadTimer = 0;
    this.springPadMesh.visible = false;
    this.speedLineIntensity = 0;

    // Reset Hoverboard, Character Abilities, Shield Wave & Headstart
    this.activeHoverboard = null;
    this.hoverboardRemaining = 0;
    this.hoverboardDuration = 0;
    this.hoverboardCooldown = 0;
    this.hoverboardEnterAnim = 0;
    this.hoverboardLiftCurr = 0;
    this.hoverboardTempPhaseTimer = 0;
    this.hoverboardTempMagnetTimer = 0;
    this.hoverboardElectricBurstTimer = 0;
    this.boardSuperpowerActive = false;
    this.boardSuperpowerId = null;
    this.boardSuperpowerRemaining = 0;
    this.boardSuperpowerDuration = 0;
    this.boardSuperpowerCooldowns = {};
    this.clearHoverboardMesh();
    this.abilityActive = false;
    this.abilityRemaining = 0;
    this.abilityCooldown = 0;
    this.abilityAuraRing.visible = false;
    this.shieldWaveTimer = 0;
    this.shieldWaveMesh.visible = false;

    this.lane = 1;
    this.playerX = 0;
    this.playerY = 0;
    this.velY = 0;
    this.isGrounded = true;
    this.jumpsUsed = 0;
    this.slideTimer = 0;
    this.invulnTimer = 1.2;
    this.speed = this.computeBaseSpeed(track.bpm);
    this.spawnTimer = 0.6;
    this.powerUpSpawnTimer = 14 + Math.random() * 10;
    this.lastSpawnedPowerUp = null;
    this.nextBeatZoneBeat = 8;
    this.powerUps.clear();
    this.judgmentText = null;
    this.camShakeAmt = 0;
    this.lastSection = 'intro';
    this.lastBeatSeen = -1;

    // Configure 3-tier Headstart Launch (Basic / Advanced / Ultimate)
    this.headstartActive = false;
    this.headstartTier = 0;
    this.headstartRemaining = 0;
    this.headstartDuration = 0;
    if (headstartTier > 0) {
      const lvScale = 1 + ((this.powerUpLevels.headstart ?? 1) - 1) * 0.15;
      const baseDur = headstartTier === 1 ? 3.0 : headstartTier === 2 ? 4.6 : 6.2;
      this.headstartActive = true;
      this.headstartTier = headstartTier;
      this.headstartDuration = baseDur * lvScale;
      this.headstartRemaining = this.headstartDuration;
      this.invulnTimer = Math.max(this.invulnTimer, this.headstartDuration + 1.0);
      if (headstartTier === 2) {
        // Advanced grants brief double-coin bonus window
        this.powerUps.set('double_coins', {
          remaining: 8 + (this.powerUpLevels.double_coins ?? 1),
          duration: 8 + (this.powerUpLevels.double_coins ?? 1),
          level: this.powerUpLevels.double_coins ?? 1,
        });
      } else if (headstartTier === 3) {
        // Ultimate grants brief Shield Pulse protection bubble
        const shdDur = getPowerUpDuration('shield', this.powerUpLevels.shield ?? 1);
        this.powerUps.set('shield', {
          remaining: shdDur,
          duration: shdDur,
          level: this.powerUpLevels.shield ?? 1,
        });
        this.triggerShieldPulseWave();
      }
      this.audio.playHeadstartLaunch();
      this.spawnBurst(0, 1.0, 0, '#f59e0b', 24, 14);
    }

    this.audio.startTrack(track);
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.audio.pauseTrack();
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.audio.resumeTrack();
      this.lastTime = performance.now();
      this.emitHud();
    }
  }

  public returnToMenu(): void {
    if (this.phase === 'playing' || this.phase === 'paused') {
      this.callbacks.onSyncNoteCooldown?.(this.metersSinceLastNote);
    }
    this.phase = 'menu';
    this.audio.stopTrack();
    this.clearDynamicEntities();
    this.powerUps.clear();
    this.ziplineActive = false;
    this.ziplineRig.group.visible = false;
    this.springActive = false;
    this.springPadTimer = 0;
    this.springPadMesh.visible = false;
    this.speedLineIntensity = 0;
    this.activeHoverboard = null;
    this.hoverboardRemaining = 0;
    this.hoverboardCooldown = 0;
    this.hoverboardLiftCurr = 0;
    this.boardSuperpowerActive = false;
    this.boardSuperpowerId = null;
    this.boardSuperpowerRemaining = 0;
    this.boardSuperpowerCooldowns = {};
    this.clearHoverboardMesh();
    this.abilityActive = false;
    this.abilityRemaining = 0;
    this.abilityCooldown = 0;
    this.abilityAuraRing.visible = false;
    this.shieldWaveTimer = 0;
    this.shieldWaveMesh.visible = false;
    this.headstartActive = false;
    this.headstartTier = 0;
    this.playerY = 0;
    this.playerX = 0;
    this.lane = 1;
    this.slideTimer = 0;
    this.playerRig.body.rotation.set(0, 0, 0);
    this.playerRig.body.position.set(0, 0, 0);
    this.playerRig.shieldMesh.visible = false;
    this.playerRig.magnetRing.visible = false;
    this.emitHud();
  }

  public reviveRun(): boolean {
    if (this.phase !== 'gameover' || this.reviveUsed) return false;
    this.reviveUsed = true;
    this.runFinalized = false;
    this.phase = 'playing';
    this.invulnTimer = 2.6;
    this.powerUps.set('shield', { remaining: 6, duration: 6, level: this.powerUpLevels.shield ?? 1 });
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      if (this.obstacles[i].z > -32) {
        this.scene.remove(this.obstacles[i].mesh);
        this.safeDisposeObject(this.obstacles[i].mesh);
        this.obstacles.splice(i, 1);
      }
    }
    this.audio.resumeTrack();
    this.audio.playPowerUp();
    this.showJudgment('GREAT');
    this.emitHud();
    return true;
  }

  public handleInput(dir: InputDirection): void {
    if (this.phase !== 'playing') return;

    if (dir === 'left') {
      if (this.lane > 0) {
        this.lane -= 1;
        this.camTilt = this.settings.reducedMotion ? 0 : -0.095 * this.settings.cameraSensitivity;
        this.audio.playLaneSwap();
        this.evaluateRhythmAction();
      }
    } else if (dir === 'right') {
      if (this.lane < 2) {
        this.lane += 1;
        this.camTilt = this.settings.reducedMotion ? 0 : 0.095 * this.settings.cameraSensitivity;
        this.audio.playLaneSwap();
        this.evaluateRhythmAction();
      }
    } else if (dir === 'up') {
      if (this.ziplineActive || this.springActive) return;
      const result = tryJump({
        playerY: this.playerY,
        velY: this.velY,
        isGrounded: this.isGrounded,
        jumpsUsed: this.jumpsUsed,
      });
      if (result.jumped) {
        this.playerY = result.next.playerY;
        this.velY = result.next.velY;
        this.isGrounded = result.next.isGrounded;
        this.jumpsUsed = result.next.jumpsUsed;
        this.slideTimer = 0;
        this.audio.playJump(result.isDouble);
        this.spawnBurst(this.playerX, this.playerY + 0.2, 0, this.character.trailColor, 8);
        this.evaluateRhythmAction();
      }
    } else if (dir === 'down') {
      if (this.ziplineActive) return;
      if (this.springActive) {
        // Allow gentle manual cancel out of a spring jump for responsive swipe feel
        this.springActive = false;
        this.powerUps.delete('spring');
        this.velY = PHYSICS.SPRING_CANCEL_VELOCITY;
        this.audio.playSlide();
        return;
      }
      if (!this.isGrounded) {
        this.velY = PHYSICS.FAST_FALL_VELOCITY;
      }
      this.slideTimer = 0.72;
      this.audio.playSlide();
      this.spawnBurst(this.playerX, 0.25, 0, this.env.accentPrimary, 7);
      this.evaluateRhythmAction();
    }
  }

  private evaluateRhythmAction(): void {
    const frame = this.audio.sampleFrame(0, this.track?.bpm ?? 120);
    if (!frame.isPlaying) return;
    const dist = Math.min(frame.beatPhase, 1 - frame.beatPhase);
    const rhyState = this.powerUps.get('rhythm_boost');
    const scoreMult = rhyState ? 2 + (rhyState.level - 1) * 0.35 : 1;
    if (dist <= 0.13) {
      this.perfectCount += 1;
      this.streak += 1 + this.character.rhythmStreakBonus;
      this.maxStreak = Math.max(this.maxStreak, this.streak);
      this.score += Math.round(65 * this.multiplier * scoreMult);
      this.audio.playRhythmHit('PERFECT');
      this.showJudgment('PERFECT');
    } else if (dist <= 0.23) {
      this.greatCount += 1;
      this.streak += 1;
      this.maxStreak = Math.max(this.maxStreak, this.streak);
      this.score += Math.round(35 * this.multiplier * scoreMult);
      this.audio.playRhythmHit('GREAT');
      this.showJudgment('GREAT');
    } else if (this.mode === 'rhythm' && dist <= 0.31) {
      this.goodCount += 1;
      this.score += Math.round(15 * this.multiplier * scoreMult);
      this.audio.playRhythmHit('GOOD');
      this.showJudgment('GOOD');
    } else if (this.mode === 'rhythm') {
      this.missCount += 1;
    }
  }

  private showJudgment(text: RhythmJudgment): void {
    this.judgmentText = text;
    this.judgmentId += 1;
  }

  private computeBaseSpeed(bpm: number): number {
    const bpmFactor = THREE.MathUtils.clamp((bpm - 90) / 70, 0, 1);
    return (19 + bpmFactor * 8.5) * this.settings.speedMultiplier;
  }

  private safeDisposeGeometry(geo: THREE.BufferGeometry | null | undefined): void {
    if (!geo) return;
    if (geo === this.particleGeo || geo === this.waveGeo) return;
    if (this.disposedResources.has(geo)) return;
    this.disposedResources.add(geo);
    geo.dispose();
  }

  private safeDisposeMaterial(mat: THREE.Material | null | undefined): void {
    if (!mat) return;
    if (this.particleMatRefs.has(mat)) return;
    if (this.disposedResources.has(mat)) return;
    this.disposedResources.add(mat);
    mat.dispose();
  }

  private safeDisposeObject(root: THREE.Object3D): void {
    root.traverse((obj) => {
      const renderable = obj as THREE.Mesh & THREE.Line & THREE.Points;
      if (renderable.geometry && typeof renderable.geometry.dispose === 'function') {
        this.safeDisposeGeometry(renderable.geometry);
      }
      const mat = renderable.material;
      if (Array.isArray(mat)) {
        for (const m of mat) this.safeDisposeMaterial(m);
      } else if (mat && typeof mat.dispose === 'function') {
        this.safeDisposeMaterial(mat);
      }
    });
  }

  private registerParticleMaterial(mat: THREE.Material, count: number): void {
    if (count <= 0) return;
    this.particleMatRefs.set(mat, (this.particleMatRefs.get(mat) ?? 0) + count);
  }

  private releaseParticleMaterial(mat: THREE.Material): void {
    const remaining = (this.particleMatRefs.get(mat) ?? 0) - 1;
    if (remaining > 0) {
      this.particleMatRefs.set(mat, remaining);
      return;
    }
    this.particleMatRefs.delete(mat);
    if (!this.disposedResources.has(mat)) {
      this.disposedResources.add(mat);
      mat.dispose();
    }
  }

  private clearDynamicEntities(): void {
    for (const o of this.obstacles) {
      this.scene.remove(o.mesh);
      this.safeDisposeObject(o.mesh);
    }
    this.obstacles = [];
    for (const c of this.collectibles) {
      this.scene.remove(c.mesh);
      this.safeDisposeObject(c.mesh);
    }
    this.collectibles = [];
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      this.releaseParticleMaterial(p.mesh.material as THREE.Material);
    }
    this.particles = [];
    for (const w of this.waveEffects) {
      this.scene.remove(w.mesh);
      this.safeDisposeMaterial(w.mesh.material as THREE.Material);
    }
    this.waveEffects = [];
    for (const oc of this.openingChests) {
      this.scene.remove(oc.group);
      this.safeDisposeObject(oc.group);
    }
    this.openingChests = [];
  }

  private spawnCollectionWave(
    x: number,
    y: number,
    z: number,
    colorHex: string,
    grow = 5.4,
    vertical = false,
    maxLife = 0.42,
    riseY = 0,
  ): void {
    if (this.settings.reducedMotion || this.waveEffects.length > 18) return;
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
    });
    const m = new THREE.Mesh(this.waveGeo, mat);
    m.position.set(x, y, z);
    if (!vertical) m.rotation.x = Math.PI / 2;
    this.scene.add(m);
    this.waveEffects.push({ mesh: m, life: maxLife, maxLife, grow, riseY });
  }

  private spawnDirectionalStreaks(
    x: number,
    y: number,
    z: number,
    colorHex: string,
    count = 8,
  ): void {
    if (count <= 0 || this.settings.reducedMotion || this.particles.length > 125) return;
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.registerParticleMaterial(mat, count);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.set(
        x + (Math.random() - 0.5) * 1.4,
        y + (Math.random() - 0.5) * 0.9,
        z + Math.random() * 0.8,
      );
      m.scale.set(0.35, 0.35, 3.8);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 2.5,
        vy: (Math.random() - 0.5) * 1.5,
        vz: 14 + Math.random() * 8,
        life: 0.32 + Math.random() * 0.16,
        maxLife: 0.48,
      });
    }
  }

  private spawnMysteryOpenAnim(chestMesh: THREE.Object3D): void {
    const group = chestMesh as THREE.Group;
    const glowHex = (group.userData?.glowColor as string) || '#fde047';
    const lid = (group.userData?.lid as THREE.Object3D) || null;
    const holo = (group.userData?.holo as THREE.Object3D) || null;

    // Dramatic vertical rarity reveal light pillar shooting out of the chest
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.58, 5.2, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: glowHex,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    beam.position.set(0, 2.4, 0);
    group.add(beam);

    // Anchor cleanly right in front of the player camera so the opening reads crisply
    group.position.set(this.playerX, this.playerY + 1.45, -1.6);
    group.rotation.set(0, 0, 0);
    this.openingChests.push({
      group,
      lid,
      holo,
      beam,
      life: 0.52,
      maxLife: 0.52,
    });
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: string, count: number, spread = 8): void {
    if (count <= 0 || this.particles.length > 125 || this.settings.reducedMotion) return;
    const isDarkSmoke = colorHex === '#18181b' || colorHex === '#09090b';
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: isDarkSmoke ? 0.72 : 0.94,
      blending: isDarkSmoke ? THREE.NormalBlending : THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.registerParticleMaterial(mat, count);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.set(x, y, z);
      const s = 0.65 + Math.random() * 0.95;
      m.scale.setScalar(s);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * spread,
        vy: 2.5 + Math.random() * (spread * 0.9),
        vz: (Math.random() - 0.5) * (spread * 0.7),
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
      });
    }
  }

  private triggerDropExplosion(): void {
    if (this.settings.reducedMotion || this.settings.reducedFlashing) return;
    // Twin cinematic firework bursts framing the horizon (visual only!)
    this.spawnBurst(-6.5, 5.5, -28, this.env.accentPrimary, 14, 13);
    this.spawnBurst(6.5, 5.5, -28, this.env.accentSecondary, 14, 13);
  }

  private spawnWave(section: SongSection, currentBeat: number): void {
    const isDrop = section === 'drop';
    const isCalm = section === 'intro' || section === 'breakdown';
    const laneOrder = [0, 1, 2].sort(() => Math.random() - 0.5);

    const maxBlocked = isCalm ? 1 : isDrop ? 2 : Math.random() < 0.48 ? 2 : 1;
    const blockedCount =
      this.mode === 'practice' ? Math.min(1, maxBlocked) : maxBlocked;

    const freeLane = laneOrder[laneOrder.length - 1];

    for (let i = 0; i < blockedCount; i++) {
      const lane = laneOrder[i];
      const roll = Math.random();
      let kind: 'low' | 'high' | 'full' | 'moving' = 'low';
      if (isDrop && i === 0 && blockedCount === 1 && roll > 0.62) {
        kind = 'moving';
      } else if (roll < 0.34) {
        kind = 'low';
      } else if (roll < 0.66) {
        kind = 'high';
      } else {
        kind = 'full';
      }

      const variant = (this.obstacleSeq + i) % 3;
      const mesh = buildObstacleMesh(kind, this.env, this.hazardTex, variant, {
        obstacle: this.pbrLib.get(this.worldProfile.obstacleSurface),
        metal: this.pbrLib.get('metal'),
      });
      const baseX = LANE_POS[lane];
      mesh.position.set(baseX, 0, SPAWN_Z);
      this.scene.add(mesh);

      const bounds = mesh.userData.bounds as ObstacleColliderBounds | undefined;
      this.obstacles.push({
        id: this.obstacleSeq++,
        kind,
        mesh,
        lane,
        z: SPAWN_Z,
        baseX,
        movePhase: Math.random() * Math.PI * 2,
        moveSpeed: 1.6 + Math.random() * 0.9,
        halfWidth: bounds?.halfWidth ?? (kind === 'full' ? 1.16 : 1.06),
        halfDepth: bounds?.halfDepth ?? (kind === 'full' ? 2.14 : 0.24),
        height: bounds?.height ?? (kind === 'low' ? 1.12 : kind === 'high' ? 3.1 : 2.38),
        bottomY: bounds?.bottomY ?? (kind === 'high' ? 1.46 : 0),
        passed: false,
        nearMissed: false,
        glowMat: mesh.userData.glowMat as THREE.MeshStandardMaterial | undefined,
      });

      if (kind === 'low' && Math.random() < 0.18) {
        // Rebalanced compact 3-coin jump arc for long-term progression
        for (let k = -1; k <= 1; k++) {
          const arcY = 1.2 + Math.cos((k / 1.4) * (Math.PI / 2)) * 1.45;
          this.spawnCollectible('coin', lane, SPAWN_Z + k * 2.2, arcY);
        }
      }
    }

    // Rebalanced coin formations targeting ~150-250 coins per 2-minute run
    if (Math.random() < 0.33) {
      const coinCount = isDrop && Math.random() < 0.3 ? 4 : 3;
      for (let k = 0; k < coinCount; k++) {
        this.spawnCollectible('coin', freeLane, SPAWN_Z - k * 2.9, 0.92);
      }
    }

    if (currentBeat >= this.nextBeatZoneBeat) {
      this.nextBeatZoneBeat = currentBeat + (isDrop ? 4 : 8);
      this.spawnCollectible('beat_zone', freeLane, SPAWN_Z + 5.5, 0.06);
    }

    // EXTREMELY RARE Rhythm Note: persistent distance cooldown prevents restart farming
    let rareNoteSpawned = false;
    if (
      this.metersSinceLastNote >= this.noteThresholdMeters &&
      Math.random() < 0.11
    ) {
      this.metersSinceLastNote = 0;
      this.noteThresholdMeters = 4200 + Math.random() * 2800;
      this.callbacks.onSyncNoteCooldown?.(0);
      this.spawnCollectible('note', freeLane, SPAWN_Z - 14, 1.42);
      rareNoteSpawned = true;
    }

    // STRICT: At most ONE mystery box per complete run (after minimum 560m)!
    if (
      !rareNoteSpawned &&
      !this.mysteryBoxSpawnedThisRun &&
      this.distance >= this.mysteryBoxTargetDistance
    ) {
      this.mysteryBoxSpawnedThisRun = true;
      this.spawnCollectible('mystery', freeLane, SPAWN_Z - 14, 1.28);
    } else if (!rareNoteSpawned && this.powerUpSpawnTimer <= 0) {
      // Balanced randomized spawn interval: strictly 25–40s between pickups, never consecutive identical
      this.powerUpSpawnTimer = 25 + Math.random() * 15;
      const candidates = WEIGHTED_SPAWN_POWERUPS.filter(
        (p) => p.type !== this.lastSpawnedPowerUp,
      );
      const totalWeight = candidates.reduce((acc, p) => acc + p.weight, 0);
      let roll = Math.random() * totalWeight;
      let chosen: PowerUpType = candidates[0].type;
      for (const item of candidates) {
        roll -= item.weight;
        if (roll <= 0) {
          chosen = item.type;
          break;
        }
      }
      this.lastSpawnedPowerUp = chosen;
      this.spawnCollectible('powerup', freeLane, SPAWN_Z - 14, 1.15, chosen);
    }
  }

  private spawnCollectible(
    kind: ActiveCollectible['kind'],
    lane: number,
    z: number,
    y: number,
    powerUpType?: PowerUpType,
  ): void {
    let mesh: THREE.Object3D;
    if (kind === 'coin') {
      mesh = buildCoinMesh();
    } else if (kind === 'note') {
      mesh = buildNoteMesh(this.env.accentSecondary);
    } else if (kind === 'powerup' && powerUpType) {
      mesh = buildPowerUpMesh(powerUpType);
    } else if (kind === 'mystery') {
      mesh = buildMysteryBoxMesh();
    } else {
      const mat = new THREE.MeshBasicMaterial({
        color: this.env.accentPrimary,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      });
      const pad = new THREE.Mesh(new THREE.RingGeometry(0.65, 1.05, 24), mat);
      pad.rotation.x = -Math.PI / 2;
      mesh = pad;
    }
    mesh.position.set(LANE_POS[lane], y, z);
    this.scene.add(mesh);
    this.collectibles.push({
      kind,
      mesh,
      lane,
      z,
      baseY: y,
      phase: Math.random() * Math.PI * 2,
      powerUpType,
      collected: false,
    });
  }

  private updateMenu(dt: number, audioFrame: ReturnType<LahseAudioEngine['sampleFrame']>): void {
    this.elapsedMenu += dt;
    const bob = audioFrame.beatPulse * 0.14;
    this.runCycle += dt * 7.5;

    this.playerRig.root.position.set(0, 0, 0);
    this.playerRig.body.position.y = Math.abs(Math.sin(this.runCycle)) * 0.12 + bob * 0.4;
    this.playerRig.body.rotation.x = 0.08;
    this.playerRig.leftLeg.rotation.x = Math.sin(this.runCycle) * 0.65;
    this.playerRig.rightLeg.rotation.x = -Math.sin(this.runCycle) * 0.65;
    this.playerRig.leftArm.rotation.x = -Math.sin(this.runCycle) * 0.55;
    this.playerRig.rightArm.rotation.x = Math.sin(this.runCycle) * 0.55;
    this.playerRig.orbitGroup.rotation.y += dt * 1.4;
    this.playerRig.shieldMesh.visible = false;
    this.playerRig.magnetRing.visible = false;

    const previewSpeed = 10;
    for (const seg of this.roadSegments) {
      seg.position.z += previewSpeed * dt;
      if (seg.position.z > 18 + TRACK_SEGMENT_LEN) {
        seg.position.z -= TRACK_SEGMENT_LEN * SEGMENT_COUNT;
      }
    }
    for (const sp of this.sideProps) {
      sp.group.position.z += previewSpeed * dt;
      if (sp.group.position.z > 24) {
        sp.group.position.z -= TRACK_SEGMENT_LEN * SEGMENT_COUNT;
      }
    }

    // Cinematic hero framing: keeps center 3D character large and world clearly visible
    const orbitX = Math.sin(this.elapsedMenu * 0.32) * 1.45;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, orbitX, 3, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 2.55, 3, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, 6.2, 3, dt);
    _vec3.set(0, 1.25, -2.5);
    this.camera.lookAt(_vec3);
    this.updateBeatVisuals(dt, audioFrame);
  }

  private getRhythmIntensityScale(): number {
    if (this.settings.reducedMotion) return 0.25;
    const base =
      this.settings.rhythmIntensity === 'low'
        ? 0.45
        : this.settings.rhythmIntensity === 'medium'
          ? 0.85
          : this.settings.rhythmIntensity === 'extreme'
            ? 1.75
            : 1.25;
    return base;
  }

  private updateGameplay(dt: number, audioFrame: ReturnType<LahseAudioEngine['sampleFrame']>): void {
    // Update exclusive character ability timers (Stardust TIME FREEZE / Shadow VOID PHASE)
    if (this.abilityCooldown > 0) this.abilityCooldown = Math.max(0, this.abilityCooldown - dt);
    if (this.abilityActive) {
      this.abilityRemaining = Math.max(0, this.abilityRemaining - dt);
      if (this.abilityRemaining <= 0) {
        this.abilityActive = false;
        if (!this.boardSuperpowerActive) {
          this.abilityAuraRing.visible = false;
        }
      }
    }
    const timeFreezeActive = this.abilityActive && this.character.abilityId === 'time_freeze';
    const voidPhaseActive = this.abilityActive && this.character.abilityId === 'void_phase';

    // Update Headstart launch timer
    if (this.headstartActive) {
      this.headstartRemaining = Math.max(0, this.headstartRemaining - dt);
      if (this.headstartRemaining <= 0) {
        this.headstartActive = false;
        this.headstartTier = 0;
        this.invulnTimer = Math.max(this.invulnTimer, 1.4);
        this.spawnBurst(this.playerX, this.playerY + 1.0, 0, '#fbbf24', 14, 10);
      }
    }

    // Update Hoverboard timers & abilities (zero stacking!)
    if (this.hoverboardCooldown > 0) {
      this.hoverboardCooldown = Math.max(0, this.hoverboardCooldown - dt);
    }
    if (this.activeHoverboard) {
      this.hoverboardRemaining -= dt;
      if (this.hoverboardEnterAnim > 0) {
        this.hoverboardEnterAnim = Math.max(0, this.hoverboardEnterAnim - dt);
      }
      if (this.hoverboardTempPhaseTimer > 0) {
        this.hoverboardTempPhaseTimer = Math.max(0, this.hoverboardTempPhaseTimer - dt);
      }
      if (this.hoverboardTempMagnetTimer > 0) {
        this.hoverboardTempMagnetTimer = Math.max(0, this.hoverboardTempMagnetTimer - dt);
      }
      if (this.hoverboardElectricBurstTimer > 0) {
        this.hoverboardElectricBurstTimer = Math.max(0, this.hoverboardElectricBurstTimer - dt);
      }
      if (this.hoverboardRemaining <= 0) {
        this.dismissHoverboard(false);
      }
    }

    // Tick persistent hoverboard superpower cooldowns (anti-spam across ride reactivations)
    for (const boardId of Object.keys(this.boardSuperpowerCooldowns)) {
      if (this.boardSuperpowerCooldowns[boardId] > 0) {
        this.boardSuperpowerCooldowns[boardId] = Math.max(
          0,
          this.boardSuperpowerCooldowns[boardId] - dt,
        );
      }
    }
    if (this.boardSuperpowerActive) {
      this.boardSuperpowerRemaining -= dt;
      this.boardSuperpowerTrailTimer -= dt;
      if (this.boardSuperpowerTrailTimer <= 0 && !this.isSoftwareGl) {
        this.boardSuperpowerTrailTimer = 0.08;
        this.spawnBurst(
          this.playerX,
          this.playerY + 0.55,
          0.35,
          this.boardSuperpowerColor,
          2,
          5.5,
        );
      }
      if (this.boardSuperpowerRemaining <= 0) {
        this.endBoardSuperpower(true);
      }
    }

    // Keep power-up spawn countdown progressing cleanly during active play
    if (this.powerUpSpawnTimer > 0) {
      this.powerUpSpawnTimer -= dt;
    }

    const slowMoState = this.powerUps.get('slow_motion');
    const slowMo = slowMoState ? 0.56 : 1.0;

    const speedSurge =
      (this.powerUps.has('speed_boost') ? 1.32 : 1.0) *
      (this.ziplineActive ? 1.24 : 1.0) *
      (this.headstartActive ? 1.95 : 1.0);
    const moodSpeedScale =
      audioFrame.mood === 'phonk'
        ? 1.05
        : audioFrame.mood === 'edm'
          ? 1.02
          : audioFrame.mood === 'lofi' || audioFrame.mood === 'classical'
            ? 0.94
            : 1.0;
    const allowSpeedWave =
      this.settings.rhythmSpeedChanges &&
      this.mode !== 'practice' &&
      (this.mode === 'rhythm' || this.mode === 'song');
    const dropBoost = allowSpeedWave
      ? (audioFrame.section === 'drop'
          ? 1.13
          : audioFrame.section === 'buildup'
            ? 1.05
            : audioFrame.section === 'breakdown'
              ? 0.94
              : 1.0) * moodSpeedScale
      : 1.0;
    const worldDt = timeFreezeActive ? 0 : dt * slowMo;

    // Trigger drop fireworks & dramatic transition (including live imported drop moments!)
    const enteringDrop =
      (audioFrame.section === 'drop' && this.lastSection !== 'drop') ||
      audioFrame.isDropMoment;
    if (enteringDrop) {
      const moodShake =
        audioFrame.mood === 'lofi' || audioFrame.mood === 'classical' ? 0.08 : 0.32;
      this.camShakeAmt = Math.max(this.camShakeAmt, moodShake);
      this.showJudgment('DROP!');
      if (audioFrame.mood !== 'lofi' && audioFrame.mood !== 'classical') {
        this.triggerDropExplosion();
      }
    }
    this.lastSection = audioFrame.section;

    if (audioFrame.isNewBeat && audioFrame.currentBeat !== this.lastBeatSeen) {
      this.lastBeatSeen = audioFrame.currentBeat;
      this.activeBeatStep = (this.activeBeatStep + 1) % (SEGMENT_COUNT * 2);
      if (
        this.activeHoverboard?.abilityId === 'electric_burst' &&
        audioFrame.currentBeat % 8 === 0
      ) {
        this.hoverboardElectricBurstTimer = 2.0;
        this.spawnBurst(this.playerX, this.playerY + 0.5, 0, '#facc15', 10, 8);
      }
      if (
        audioFrame.section === 'drop' &&
        audioFrame.mood !== 'lofi' &&
        !this.settings.reducedFlashing &&
        !this.settings.reducedMotion
      ) {
        const beatMag = audioFrame.beatStrength ?? 0.8;
        this.camShakeAmt = Math.max(
          this.camShakeAmt,
          0.075 * beatMag * this.getRhythmIntensityScale(),
        );
        if (audioFrame.currentBeat % 4 === 0) {
          this.spawnBurst(
            (Math.random() - 0.5) * 14,
            4.5 + Math.random() * 2,
            -26 - Math.random() * 16,
            audioFrame.currentBeat % 8 === 0
              ? this.env.accentPrimary
              : this.env.accentSecondary,
            8,
            10,
          );
        }
      }
    }

    // Progressive dynamic speed (audio stays strictly at 1.0x pitch & speed!)
    const baseSpeed = this.computeBaseSpeed(audioFrame.bpm);
    const distBonus = Math.min(12, this.distance * 0.0075);
    const targetSpeed = (baseSpeed + distBonus) * dropBoost * speedSurge;
    this.speed = THREE.MathUtils.damp(this.speed, targetSpeed, 3.0, dt);
    const moveZ = this.speed * worldDt;

    this.distance += moveZ;
    this.metersSinceLastNote += moveZ;

    const surgeState = this.powerUps.get('multiplier');
    const surgeFactor = surgeState ? 2 + (surgeState.level - 1) * 0.4 : 1;
    const mythicMultBonus =
      this.activeHoverboard?.rarity === 'Mythic' &&
      this.activeHoverboard.abilityId === 'celestial_combo'
        ? 0.6
        : 0;
    const superpowerMultBonus =
      this.boardSuperpowerActive && this.boardSuperpowerId === 'rhythm_surge'
        ? 1.5
        : this.boardSuperpowerActive && this.boardSuperpowerId === 'prism_overdrive'
          ? 2.0
          : 0;
    this.multiplier = Number(
      (
        (1 +
          Math.min(4, Math.floor(this.streak / 6)) +
          mythicMultBonus +
          superpowerMultBonus) *
        surgeFactor
      ).toFixed(1),
    );
    this.score += moveZ * 1.45 * this.multiplier;

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    for (const [k, v] of this.powerUps.entries()) {
      v.remaining -= dt;
      if (v.remaining <= 0) {
        this.powerUps.delete(k);
        if (k === 'zipline' && this.ziplineActive) {
          this.ziplineActive = false;
          this.ziplineRig.group.visible = false;
          this.isGrounded = false;
          this.velY = -4;
          this.invulnTimer = Math.max(this.invulnTimer, 1.25);
          this.audio.playLand();
          this.spawnBurst(this.playerX, this.playerY, 0, this.env.accentPrimary, 12, 8);
        }
      }
    }

    const targetX = LANE_POS[this.lane];
    const prevPlayerX = this.playerX;
    const prevPlayerY = this.playerY;
    const laneDamp = this.activeHoverboard?.abilityId === 'aqua_control' ? 22 : 15;
    this.playerX = THREE.MathUtils.damp(this.playerX, targetX, laneDamp, dt);
    const lateralVel = (this.playerX - prevPlayerX) / Math.max(0.001, dt);

    // Update Sky Zipline flight & aerial coin formations
    if (this.ziplineActive) {
      this.playerY = THREE.MathUtils.damp(this.playerY, this.ziplineTargetY, 8.5, dt);
      this.velY = 0;
      this.isGrounded = false;
      this.slideTimer = 0;
      this.ziplineRig.group.visible = true;
      this.ziplineRig.group.position.set(this.playerX, this.playerY, 0);
      this.ziplineRig.cableMesh.scale.set(
        1 + (this.ziplineLevel - 1) * 0.16,
        1,
        1 + (this.ziplineLevel - 1) * 0.16,
      );
      this.ziplineRig.cableMat.emissiveIntensity =
        1.4 + audioFrame.beatPulse * 0.7 + (this.ziplineLevel - 1) * 0.15;

      // Spawn balanced aerial coin formation along the zipline route
      this.ziplineCoinTimer -= dt;
      if (this.ziplineCoinTimer <= 0) {
        const interval = Math.max(0.45, 0.85 - (this.ziplineLevel - 1) * 0.08);
        this.ziplineCoinTimer = interval;
        const coinLane = Math.floor(Math.random() * 3);
        for (let k = 0; k < 2; k++) {
          this.spawnCollectible('coin', coinLane, -44 - k * 4.5, this.ziplineTargetY + 0.9);
        }
      }
      if (!this.isSoftwareGl && !this.settings.reducedMotion) {
        this.spawnBurst(this.playerX, this.playerY + 1.9, 0.3, this.env.accentPrimary, 1, 3.2);
      }
    } else if (this.springActive) {
      // Smooth parabolic Kinetic Spring launch arc
      this.springElapsed += dt;
      const t = Math.min(1, this.springElapsed / Math.max(0.5, this.springDuration));
      this.playerY = 4 * t * (1 - t) * this.springPeakHeight;
      this.isGrounded = false;
      this.slideTimer = 0;
      if (t >= 1) {
        this.springActive = false;
        this.powerUps.delete('spring');
        this.playerY = 0;
        this.velY = 0;
        this.isGrounded = true;
        this.jumpsUsed = 0;
        this.invulnTimer = Math.max(this.invulnTimer, 0.95);
        this.audio.playLand();
        this.spawnBurst(this.playerX, 0.2, 0, '#a3e635', 14, 9);
      }
    } else if (this.boardSuperpowerActive && this.boardSuperpowerId === 'aurora_flight') {
      // Smooth Aurora Flight lift hovering safely above ground obstacles
      this.playerY = THREE.MathUtils.damp(
        this.playerY,
        this.boardSuperpowerFlightTargetY,
        7.5,
        dt,
      );
      this.velY = 0;
      this.isGrounded = false;
      this.slideTimer = 0;
    } else if (!this.isGrounded) {
      const nextJump = stepVerticalMotion(
        {
          playerY: this.playerY,
          velY: this.velY,
          isGrounded: this.isGrounded,
          jumpsUsed: this.jumpsUsed,
        },
        worldDt,
      );
      this.playerY = nextJump.playerY;
      this.velY = nextJump.velY;
      this.isGrounded = nextJump.isGrounded;
      this.jumpsUsed = nextJump.jumpsUsed;
    }

    // Animate spring pad compression & retraction after launch
    if (this.springPadTimer > 0) {
      this.springPadTimer = Math.max(0, this.springPadTimer - dt);
      const ratio = this.springPadTimer / 0.5;
      this.springPadMesh.visible = true;
      this.springPadMesh.position.z += moveZ * 0.5;
      this.springPadMesh.scale.y = 0.4 + Math.sin(ratio * Math.PI) * 1.15;
      if (this.springPadTimer <= 0) {
        this.springPadMesh.visible = false;
      }
    }

    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
    }
    const isSliding = this.slideTimer > 0;

    // Speed-line intensity driven smoothly by Headstart, Zipline, Velocity Rush, Spring, or Drop
    const targetSpeedLines = this.settings.reducedMotion
      ? 0
      : this.headstartActive
        ? 0.96
        : this.ziplineActive
          ? 0.92
          : this.powerUps.has('speed_boost') ||
              this.activeHoverboard?.abilityId === 'speed_up' ||
              this.hoverboardElectricBurstTimer > 0
            ? 0.78
            : this.springActive
              ? 0.52
              : audioFrame.section === 'drop' && allowSpeedWave
                ? 0.38
                : 0;
    this.speedLineIntensity = THREE.MathUtils.damp(
      this.speedLineIntensity,
      targetSpeedLines,
      6,
      dt,
    );

    // Player animation + flowing hair/coat sway + orbiting legendary stars
    this.runCycle += (timeFreezeActive ? dt * 1.2 : moveZ * 0.56);
    const prevHoverLift = this.hoverboardLiftCurr;
    const targetHoverLift = this.activeHoverboard
      ? isSliding
        ? PHYSICS.HOVERBOARD_SLIDE_LIFT
        : PHYSICS.HOVERBOARD_BASE_LIFT
      : 0;
    this.hoverboardLiftCurr = THREE.MathUtils.damp(
      this.hoverboardLiftCurr,
      targetHoverLift,
      isSliding ? 20 : 14,
      dt,
    );
    const hoverLift = this.hoverboardLiftCurr;
    // Visual hoverboard bob is strictly cosmetic and does not shift the physical collider
    const visualHoverBob =
      this.activeHoverboard && !isSliding
        ? Math.sin(performance.now() * 0.006) * 0.045
        : 0;
    const visualPlayerY = this.playerY + hoverLift + visualHoverBob;
    this.playerRig.root.position.set(this.playerX, visualPlayerY, 0);
    this.playerRig.shadowMesh.position.y = -visualPlayerY + 0.03;
    const shadowScale = Math.max(0.32, 1 - visualPlayerY * 0.11);
    this.playerRig.shadowMesh.scale.setScalar(shadowScale);
    this.playerRig.orbitGroup.rotation.y += dt * (this.character.isSuperLegendary ? 2.4 : 1.4);

    const clothTime = this.runCycle * 0.42;
    const clothAmp = this.settings.reducedMotion
      ? 0.01
      : Math.min(0.085, 0.032 + this.speed * 0.0016);
    for (let f = 0; f < this.playerRig.flowingParts.length; f++) {
      const part = this.playerRig.flowingParts[f];
      part.rotation.x =
        (this.ziplineActive || this.activeHoverboard ? 0.5 : 0.22) +
        Math.sin(this.runCycle * 1.4 + f) * 0.16;
      const mat = (part as THREE.Mesh).material as THREE.Material | undefined;
      const sway = mat?.userData?.clothSwayUniforms;
      if (sway) {
        sway.uTime.value = clothTime;
        sway.uAmp.value = clothAmp;
      }
    }

    // Update live 3D Hoverboard rig underneath the runner
    if (this.activeHoverboard && this.hoverboardBundle) {
      const pop =
        this.hoverboardEnterAnim > 0
          ? 0.35 + (1 - this.hoverboardEnterAnim / 0.28) * 0.65
          : this.hoverboardRemaining < 0.45
            ? Math.max(0.15, this.hoverboardRemaining / 0.45)
            : 1.0;
      this.hoverboardMountGroup.visible = true;
      this.hoverboardMountGroup.position.set(this.playerX, this.playerY + hoverLift - 0.12, 0);
      this.hoverboardMountGroup.scale.setScalar(pop);
      this.hoverboardMountGroup.rotation.z = THREE.MathUtils.clamp(-lateralVel * 0.032, -0.32, 0.32);
      this.hoverboardMountGroup.rotation.x = this.isGrounded ? 0.04 : -0.14;
      for (let i = 0; i < this.hoverboardBundle.orbitParts.length; i++) {
        this.hoverboardBundle.orbitParts[i].rotation.y += dt * (i === 0 ? 1.5 : -2.2);
      }
      for (const gm of this.hoverboardBundle.glowMats) {
        gm.emissiveIntensity = 0.9 + audioFrame.beatPulse * 0.8;
      }
    }

    // Shield Pulse expanding wave ring animation
    if (this.shieldWaveTimer > 0) {
      this.shieldWaveTimer = Math.max(0, this.shieldWaveTimer - dt);
      const t = 1 - this.shieldWaveTimer / 0.55;
      this.shieldWaveMesh.visible = true;
      this.shieldWaveMesh.position.set(this.playerX, this.playerY + 1.05, 0);
      this.shieldWaveMesh.scale.setScalar(0.5 + t * 3.8);
      (this.shieldWaveMesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      if (this.shieldWaveTimer <= 0) this.shieldWaveMesh.visible = false;
    }

    // Stardust TIME FREEZE / Shadow VOID PHASE & active Hoverboard Superpower aura ring
    if (this.abilityActive || this.boardSuperpowerActive) {
      const auraCol = this.abilityActive
        ? timeFreezeActive
          ? '#e9d5ff'
          : '#8b5cf6'
        : this.boardSuperpowerColor;
      (this.abilityAuraRing.material as THREE.MeshBasicMaterial).color.set(auraCol);
      this.abilityAuraRing.visible = true;
      this.abilityAuraRing.position.set(this.playerX, this.playerY + 0.18, 0);
      this.abilityAuraRing.scale.setScalar(
        (this.boardSuperpowerActive &&
        (this.boardSuperpowerId === 'celestial_magnet' ||
          this.boardSuperpowerId === 'rhythm_surge')
          ? 1.45
          : 1.0) + Math.sin(performance.now() * 0.008) * 0.18,
      );
      this.abilityAuraRing.rotation.z += dt * (this.boardSuperpowerActive ? 2.4 : 1.4);
      if (!this.isSoftwareGl && Math.random() < 0.45) {
        this.spawnBurst(
          this.playerX + (Math.random() - 0.5) * 1.8,
          this.playerY + 0.4 + Math.random() * 1.6,
          (Math.random() - 0.5) * 1.2,
          auraCol,
          1,
          3.2,
        );
      }
    }

    const phaseShimmer =
      this.boardSuperpowerActive &&
      (this.boardSuperpowerId === 'phase_shift' ||
        this.boardSuperpowerId === 'shadow_eclipse');
    this.playerRig.body.visible =
      (this.invulnTimer <= 0 || voidPhaseActive || Math.floor(this.invulnTimer * 14) % 2 === 0) &&
      (!phaseShimmer || Math.floor(performance.now() / 55) % 4 !== 0);

    if (this.ziplineActive) {
      // Hero hanging silhouette clutching overhead magnetic harness
      this.playerRig.body.position.y = THREE.MathUtils.damp(this.playerRig.body.position.y, 0, 12, dt);
      this.playerRig.body.scale.y = THREE.MathUtils.damp(this.playerRig.body.scale.y, 1, 14, dt);
      this.playerRig.body.rotation.x = THREE.MathUtils.damp(this.playerRig.body.rotation.x, 0.34, 10, dt);
      this.playerRig.leftArm.rotation.x = -2.45;
      this.playerRig.rightArm.rotation.x = -2.45;
      this.playerRig.leftLeg.rotation.x = 0.42 + Math.sin(this.runCycle * 0.5) * 0.1;
      this.playerRig.rightLeg.rotation.x = 0.28 - Math.sin(this.runCycle * 0.5) * 0.1;
    } else if (this.springActive) {
      this.playerRig.body.position.y = THREE.MathUtils.damp(this.playerRig.body.position.y, 0, 12, dt);
      this.playerRig.body.scale.y = THREE.MathUtils.damp(this.playerRig.body.scale.y, 1, 14, dt);
      this.playerRig.body.rotation.x = THREE.MathUtils.damp(this.playerRig.body.rotation.x, 0.12, 10, dt);
      this.playerRig.leftArm.rotation.x = -2.1;
      this.playerRig.rightArm.rotation.x = -2.1;
      this.playerRig.leftLeg.rotation.x = 0.55;
      this.playerRig.rightLeg.rotation.x = -0.35;
    } else if (isSliding) {
      this.playerRig.body.position.y = THREE.MathUtils.damp(
        this.playerRig.body.position.y,
        -0.36,
        18,
        dt,
      );
      this.playerRig.body.scale.y = THREE.MathUtils.damp(
        this.playerRig.body.scale.y,
        0.58,
        18,
        dt,
      );
      this.playerRig.body.rotation.x = THREE.MathUtils.damp(
        this.playerRig.body.rotation.x,
        -0.55,
        14,
        dt,
      );
    } else if (!this.isGrounded) {
      this.playerRig.body.position.y = THREE.MathUtils.damp(this.playerRig.body.position.y, 0, 12, dt);
      this.playerRig.body.scale.y = THREE.MathUtils.damp(this.playerRig.body.scale.y, 1, 14, dt);
      this.playerRig.body.rotation.x = THREE.MathUtils.damp(this.playerRig.body.rotation.x, 0.22, 10, dt);
      this.playerRig.leftLeg.rotation.x = 0.65;
      this.playerRig.rightLeg.rotation.x = -0.45;
      this.playerRig.leftArm.rotation.x = -1.1;
      this.playerRig.rightArm.rotation.x = -1.1;
    } else if (this.activeHoverboard) {
      // Dynamic sideways hoverboard riding stance with smooth carving lean
      this.playerRig.body.position.y = THREE.MathUtils.damp(this.playerRig.body.position.y, 0.04, 14, dt);
      this.playerRig.body.scale.y = THREE.MathUtils.damp(this.playerRig.body.scale.y, 1, 16, dt);
      this.playerRig.body.rotation.x = THREE.MathUtils.damp(this.playerRig.body.rotation.x, 0.1, 12, dt);
      this.playerRig.leftLeg.rotation.x = 0.22;
      this.playerRig.rightLeg.rotation.x = -0.18;
      this.playerRig.leftArm.rotation.x = -0.35;
      this.playerRig.rightArm.rotation.x = 0.25;
    } else {
      this.playerRig.body.position.y = Math.abs(Math.sin(this.runCycle)) * 0.14;
      this.playerRig.body.scale.y = THREE.MathUtils.damp(this.playerRig.body.scale.y, 1, 16, dt);
      this.playerRig.body.rotation.x = THREE.MathUtils.damp(this.playerRig.body.rotation.x, 0.14, 12, dt);
      this.playerRig.leftLeg.rotation.x = Math.sin(this.runCycle) * 0.92;
      this.playerRig.rightLeg.rotation.x = -Math.sin(this.runCycle) * 0.92;
      this.playerRig.leftArm.rotation.x = -Math.sin(this.runCycle) * 0.85;
      this.playerRig.rightArm.rotation.x = Math.sin(this.runCycle) * 0.85;
    }
    this.playerRig.body.rotation.z = THREE.MathUtils.clamp(-lateralVel * 0.025, -0.28, 0.28);

    this.playerRig.shieldMesh.visible = this.powerUps.has('shield');
    if (this.playerRig.shieldMesh.visible) {
      this.playerRig.shieldMesh.rotation.y += dt * 1.6;
    }
    const magnetOrStar = this.powerUps.has('magnet') || this.powerUps.has('stardust_trail');
    this.playerRig.magnetRing.visible = magnetOrStar;
    if (magnetOrStar) {
      this.playerRig.magnetRing.scale.setScalar(1 + audioFrame.beatPulse * 0.25);
      (this.playerRig.magnetRing.material as THREE.MeshStandardMaterial).color.set(
        this.powerUps.has('stardust_trail') ? '#f5d0fe' : '#f43f5e',
      );
      (this.playerRig.magnetRing.material as THREE.MeshStandardMaterial).emissive.set(
        this.powerUps.has('stardust_trail') ? '#c4b5fd' : '#f43f5e',
      );
    }

    // Character & Hoverboard trail particles
    this.trailTimer -= dt;
    if (this.trailTimer <= 0 && !this.isSoftwareGl) {
      const hasStarPower = this.powerUps.has('stardust_trail');
      this.trailTimer =
        this.activeHoverboard || this.character.isSuperLegendary || hasStarPower ? 0.045 : 0.095;
      const col = this.activeHoverboard
        ? this.activeHoverboard.trailColor
        : hasStarPower
          ? '#f5d0fe'
          : voidPhaseActive
            ? '#7c3aed'
            : this.activeOutfit?.trailColor
              ? this.activeOutfit.trailColor
              : this.character.specialVfx === 'shadow'
                ? '#18181b'
                : this.character.trailColor;
      this.spawnBurst(this.playerX, this.playerY + 0.25, 0.4, col, hasStarPower || this.activeHoverboard ? 2 : 1, 3.5);
    }

    // Ambient world-specific particles across all 12 worlds (dust, stardust, spores, sparks, bubbles, lightning embers)
    this.ambientBurstTimer -= dt;
    if (
      this.ambientBurstTimer <= 0 &&
      !this.isSoftwareGl &&
      !this.settings.reducedMotion
    ) {
      const aType = this.env.ambientType;
      const isCalm = aType === 'stardust_eternity' || aType === 'celestial_gardens' || aType === 'ocean_depths';
      this.ambientBurstTimer = isCalm ? 0.3 : 0.24;
      const burstCol =
        aType === 'abandoned_world'
          ? '#d6a46c'
          : aType === 'stardust_eternity'
            ? '#fde68a'
            : aType === 'shadows_realm'
              ? Math.random() < 0.35
                ? '#dc2626'
                : '#a855f7'
              : this.env.accentPrimary;
      this.spawnBurst(
        (Math.random() - 0.5) * 18,
        aType === 'abandoned_world' ? 0.7 : 0.5 + Math.random() * 1.4,
        -24 - Math.random() * 20,
        burstCol,
        2,
        aType === 'shadows_realm' ? 5.2 : 3.6,
      );
    }

    // Scroll track & props
    for (const seg of this.roadSegments) {
      seg.position.z += moveZ;
      if (seg.position.z > 18 + TRACK_SEGMENT_LEN) {
        seg.position.z -= TRACK_SEGMENT_LEN * SEGMENT_COUNT;
      }
    }
    for (const sp of this.sideProps) {
      sp.group.position.z += moveZ;
      sp.baseZ = sp.group.position.z;
      if (sp.group.position.z > 24) {
        sp.group.position.z -= TRACK_SEGMENT_LEN * SEGMENT_COUNT;
        sp.baseZ = sp.group.position.z;
      }
    }

    // Spawn waves
    this.spawnTimer -= worldDt;
    if (this.spawnTimer <= 0) {
      this.spawnWave(audioFrame.section, audioFrame.currentBeat);
      const spacing = audioFrame.section === 'drop' ? 23 : 27;
      this.spawnTimer = THREE.MathUtils.clamp(spacing / Math.max(12, this.speed), 0.72, 1.48);
    }

    // Obstacles & continuous swept collision detection (eliminates high-speed tunneling & clipping)
    const playerHalfW = PHYSICS.PLAYER_HALF_W;
    const playerHalfZ = PHYSICS.PLAYER_HALF_Z;
    const playerHeight = isSliding
      ? PHYSICS.PLAYER_SLIDE_HEIGHT
      : PHYSICS.PLAYER_STAND_HEIGHT;
    const prevPlayerBottom = prevPlayerY + prevHoverLift;
    const curPlayerBottom = this.playerY + hoverLift;

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      const prevZ = o.z;
      const prevOx = o.mesh.position.x;

      o.z += moveZ;
      o.mesh.position.z = o.z;

      if (o.kind === 'moving') {
        o.movePhase += worldDt * o.moveSpeed;
        o.mesh.position.x = Math.sin(o.movePhase) * (LANE_WIDTH * 0.92);
      }
      if (o.glowMat && !this.settings.reducedFlashing) {
        o.glowMat.emissiveIntensity = 0.72 + audioFrame.beatPulse * 0.55;
      }

      const ox = o.mesh.position.x;
      const dx = Math.abs(this.playerX - ox);
      const backZ = o.z - o.halfDepth;

      if (
        !o.passed &&
        !o.nearMissed &&
        backZ > 0.2 &&
        backZ < 1.6 &&
        dx > o.halfWidth + playerHalfW &&
        dx < o.halfWidth + playerHalfW + 1.5
      ) {
        o.nearMissed = true;
        this.score += Math.round(50 * this.multiplier);
        this.showJudgment('NEAR MISS');
      }

      if (!o.passed && backZ > 1.8) {
        o.passed = true;
        this.obstaclesDodged += 1;
        // Modest skill bonus: +2 coins every 10 dodges (anti-duplicate milestone check)
        const milestone = Math.floor(this.obstaclesDodged / 10);
        if (milestone > this.lastDodgeMilestonePaid) {
          this.lastDodgeMilestonePaid = milestone;
          this.coinsRun += 2;
        }
      }

      // Defined, non-stacking collision protection priority:
      // 1) Active temporary safety/phase/flight window (invulnTimer, Time Freeze, Void Phase, Headstart, Zipline, Phase Shift, Shadow Eclipse, Aurora Flight, Mythic launch window, Practice mode)
      // 2) Shield Pulse regular power-up (breaks FIRST)
      // 3) Active Hoverboard (standard 1-hit shatter protection — ONLY while board is active & unexpired)
      // 4) Game Over
      const superpowerPhaseActive =
        this.boardSuperpowerActive &&
        (this.boardSuperpowerId === 'phase_shift' ||
          this.boardSuperpowerId === 'shadow_eclipse');
      const immuneByAbility =
        this.invulnTimer > 0 ||
        timeFreezeActive ||
        voidPhaseActive ||
        superpowerPhaseActive ||
        this.headstartActive ||
        this.ziplineActive ||
        this.hoverboardTempPhaseTimer > 0 ||
        this.mode === 'practice';

      if (!immuneByAbility) {
        const hit = checkSweptObstacleCollision(
          {
            prevX: prevPlayerX,
            curX: this.playerX,
            prevBottomY: prevPlayerBottom,
            curBottomY: curPlayerBottom,
            height: playerHeight,
            halfWidth: playerHalfW,
            halfDepth: playerHalfZ,
          },
          {
            prevX: prevOx,
            curX: ox,
            prevZ,
            curZ: o.z,
            halfWidth: o.halfWidth,
            halfDepth: o.halfDepth,
            bottomY: o.bottomY,
            height: o.height,
          },
        );
        if (hit.collided) {
          const shieldState = this.powerUps.get('shield');
          if (shieldState) {
            const recovery = 1.4 + (shieldState.level - 1) * 0.3;
            this.powerUps.delete('shield');
            this.invulnTimer = recovery;
            this.camShakeAmt = 0.42;
            this.triggerShieldPulseWave();
            this.audio.playShieldBreak();
            this.spawnBurst(this.playerX, this.playerY + 1.1, 0, '#38bdf8', 20, 12);
            this.scene.remove(o.mesh);
            this.safeDisposeObject(o.mesh);
            this.obstacles.splice(i, 1);
            continue;
          }

          if (this.activeHoverboard && this.hoverboardRemaining > 0) {
            this.dismissHoverboard(true);
            this.scene.remove(o.mesh);
            this.safeDisposeObject(o.mesh);
            this.obstacles.splice(i, 1);
            continue;
          }

          this.triggerGameOver();
          return;
        }
      }

      // Remove only after the entire obstacle mesh is safely behind the player & camera
      if (backZ > DESPAWN_Z) {
        this.scene.remove(o.mesh);
        this.safeDisposeObject(o.mesh);
        this.obstacles.splice(i, 1);
      }
    }

    // Collectibles & upgraded attraction radii (including active hoverboard superpowers)
    const magState = this.powerUps.get('magnet');
    const starState = this.powerUps.get('stardust_trail');
    const spMagnetRadius =
      this.boardSuperpowerActive && this.boardSuperpowerId === 'celestial_magnet'
        ? 30
        : this.boardSuperpowerActive && this.boardSuperpowerId === 'gravity_well'
          ? 22
          : 0;
    const spNotePullRadius =
      this.boardSuperpowerActive &&
      (this.boardSuperpowerId === 'celestial_magnet' ||
        this.boardSuperpowerId === 'gravity_well' ||
        this.boardSuperpowerId === 'rhythm_surge')
        ? this.boardSuperpowerId === 'celestial_magnet'
          ? 30
          : 22
        : 0;
    const boardMagRadius = this.hoverboardTempMagnetTimer > 0 ? 18 : 0;
    const pullRadius = Math.max(
      spMagnetRadius,
      boardMagRadius,
      magState
        ? 16 + (magState.level - 1) * 4
        : starState
          ? 12 + (starState.level - 1) * 4
          : 0,
    );
    const coinMult = this.powerUps.has('double_coins') ? 2 : 1;

    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const c = this.collectibles[i];
      c.z += moveZ;
      c.mesh.position.z = c.z;
      c.phase += dt * 3.2;

      if (c.kind === 'beat_zone') {
        c.mesh.scale.setScalar(1 + audioFrame.beatPulse * 0.25);
      } else if (c.kind === 'coin') {
        c.mesh.rotation.y += dt * 3.5;
        c.mesh.position.y = c.baseY + Math.sin(c.phase) * 0.14 + audioFrame.beatPulse * 0.06;
      } else {
        // Distinct per-silhouette idle animations
        const ud = c.mesh.userData;
        const bobAmp = c.kind === 'note' ? 0.18 : c.powerUpType === 'headstart' ? 0.22 : 0.14;
        c.mesh.position.y =
          c.baseY +
          Math.sin(c.phase) * bobAmp +
          (c.kind === 'note' ? audioFrame.beatPulse * 0.26 : audioFrame.beatPulse * 0.08);

        if (c.powerUpType === 'speed_boost') {
          c.mesh.position.z = c.z + Math.sin(c.phase * 1.9) * 0.22;
          c.mesh.rotation.z = Math.sin(c.phase * 1.2) * 0.1;
          if (ud?.streaks) {
            (ud.streaks as THREE.Mesh[]).forEach((st, idx) => {
              st.scale.y = 0.8 + Math.sin(c.phase * 4 + idx * 1.7) * 0.35;
            });
          }
        } else if (c.powerUpType === 'shield') {
          c.mesh.rotation.y += dt * 1.2;
          if (ud?.hexTex) {
            (ud.hexTex as THREE.Texture).offset.x += dt * 0.12;
            (ud.hexTex as THREE.Texture).offset.y += dt * 0.08;
          }
          if (ud?.core) {
            (ud.core as THREE.Object3D).rotation.x += dt * 2.2;
            (ud.core as THREE.Object3D).rotation.y -= dt * 1.6;
          }
          if (ud?.waves) {
            (ud.waves as THREE.Mesh[]).forEach((w, idx) => {
              const p = (c.phase * 0.55 + idx * 0.5) % 1;
              w.scale.setScalar(0.86 + p * 0.42);
              (w.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.8;
            });
          }
        } else if (c.powerUpType === 'magnet') {
          c.mesh.rotation.y += dt * 1.6;
          if (ud?.waves) {
            (ud.waves as THREE.Mesh[]).forEach((w, idx) => {
              const p = (c.phase * 0.65 + idx * 0.5) % 1;
              w.scale.setScalar(0.6 + p * 0.72);
              w.position.y = -0.52 - p * 0.26;
              (w.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.78;
            });
          }
        } else if (c.powerUpType === 'headstart') {
          c.mesh.rotation.y += dt * 1.4;
          if (ud?.flame) {
            const f = ud.flame as THREE.Mesh;
            const flick = 0.82 + Math.sin(c.phase * 9) * 0.26;
            f.scale.set(0.95, flick, 0.95);
          }
        } else if (c.powerUpType === 'multiplier') {
          if (ud?.crystal) (ud.crystal as THREE.Object3D).rotation.y += dt * 2.1;
          if (ud?.core) {
            const s = 0.88 + Math.sin(c.phase * 2.2) * 0.2;
            (ud.core as THREE.Object3D).scale.set(0.82 * s, 1.25 * s, 0.82 * s);
          }
          if (ud?.ring) (ud.ring as THREE.Object3D).rotation.z += dt * 2.0;
          if (ud?.badge) {
            (ud.badge as THREE.Object3D).position.y = 0.92 + Math.sin(c.phase * 1.6) * 0.08;
          }
        } else if (c.powerUpType === 'rhythm_boost') {
          c.mesh.rotation.y = Math.sin(c.phase * 0.9) * 0.35;
          if (ud?.eqBars) {
            (ud.eqBars as THREE.Mesh[]).forEach((bar, idx) => {
              const h = 0.45 + Math.abs(Math.sin(c.phase * 2.4 + idx * 0.9)) * (0.95 + audioFrame.beatPulse * 0.6);
              bar.scale.y = h;
            });
          }
        } else if (c.powerUpType === 'slow_motion') {
          c.mesh.rotation.y += dt * 1.5;
          c.mesh.rotation.z = Math.sin(c.phase * 0.9) * 0.24;
          if (ud?.ring) (ud.ring as THREE.Object3D).rotation.z -= dt * 2.4;
        } else if (c.powerUpType === 'stardust_trail') {
          if (ud?.star) (ud.star as THREE.Object3D).rotation.y += dt * 2.3;
          if (ud?.orbit) (ud.orbit as THREE.Object3D).rotation.z += dt * 2.8;
        } else if (c.kind === 'note') {
          c.mesh.rotation.y += dt * 1.8;
          if (ud?.waves) {
            (ud.waves as THREE.Mesh[]).forEach((w, idx) => {
              const p = (c.phase * 0.55 + idx * 0.5) % 1;
              w.scale.setScalar(0.8 + p * 0.55);
              (w.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.72;
            });
          }
          if (ud?.dot) {
            const d = ud.dot as THREE.Object3D;
            d.position.set(
              Math.cos(c.phase * 1.4) * 0.62,
              0.25 + Math.sin(c.phase * 2.2) * 0.22,
              Math.sin(c.phase * 1.4) * 0.4,
            );
          }
        } else if (c.kind === 'mystery') {
          c.mesh.rotation.y += dt * 1.15;
          c.mesh.rotation.z = Math.sin(c.phase * 0.8) * 0.06;
          if (ud?.holo) {
            (ud.holo as THREE.Object3D).position.y = 0.96 + Math.sin(c.phase * 1.8) * 0.1;
          }
          if (ud?.waves) {
            (ud.waves as THREE.Mesh[]).forEach((w) => {
              const p = (c.phase * 0.45) % 1;
              w.scale.setScalar(0.85 + p * 0.45);
              (w.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.72;
            });
          }
        } else {
          c.mesh.rotation.y += dt * 2.2;
        }
      }

      if (
        (pullRadius > 0 && c.kind === 'coin' && c.z > -pullRadius && c.z < 4) ||
        (spNotePullRadius > 0 && c.kind === 'note' && c.z > -spNotePullRadius && c.z < 4)
      ) {
        c.mesh.position.x = THREE.MathUtils.damp(c.mesh.position.x, this.playerX, 13, dt);
        c.mesh.position.y = THREE.MathUtils.damp(c.mesh.position.y, this.playerY + 1.0, 13, dt);
        c.z = THREE.MathUtils.damp(c.z, 0, 13, dt);
        c.mesh.position.z = c.z;
      }

      const dx = Math.abs(c.mesh.position.x - this.playerX);
      const dy = Math.abs(c.mesh.position.y - (this.playerY + 0.9));
      const dz = Math.abs(c.z);
      const pickupRadius =
        c.kind === 'beat_zone' ? 1.45 : c.kind === 'coin' ? 1.15 : 1.24;

      if (!c.collected && dx < pickupRadius && dz < 1.28 && (c.kind === 'beat_zone' || dy < 1.5)) {
        // Anti-exploit: mark collected strictly before issuing ANY reward
        c.collected = true;
        let retainMeshForAnim = false;
        if (c.kind === 'coin') {
          this.coinsRun += Math.max(1, Math.round(1 * coinMult));
          const prismBonus =
            this.boardSuperpowerActive && this.boardSuperpowerId === 'prism_overdrive';
          this.score += Math.round((prismBonus ? 36 : 18) * this.multiplier);
          this.audio.playCoin(this.streak);
          this.spawnBurst(
            c.mesh.position.x,
            c.mesh.position.y,
            0,
            prismBonus ? '#38bdf8' : '#fbbf24',
            prismBonus ? 8 : 5,
          );
          if (prismBonus) {
            this.spawnBurst(c.mesh.position.x, c.mesh.position.y, 0, '#f472b6', 4);
          }
        } else if (c.kind === 'note') {
          this.notesRun += 1;
          this.streak += 1 + this.character.rhythmStreakBonus;
          this.maxStreak = Math.max(this.maxStreak, this.streak);
          const prismBonus =
            this.boardSuperpowerActive && this.boardSuperpowerId === 'prism_overdrive';
          this.score += Math.round((prismBonus ? 280 : 140) * this.multiplier);
          this.audio.playNote();
          this.showJudgment('GREAT');
          // Synchronized dual musical sound-wave rings + cyan/pink particles
          this.spawnCollectionWave(c.mesh.position.x, c.mesh.position.y, 0, '#22d3ee', 6.2, true, 0.48, 0.6);
          this.spawnCollectionWave(c.mesh.position.x, c.mesh.position.y, 0, '#ec4899', 4.8, false, 0.42, 0.2);
          this.spawnBurst(c.mesh.position.x, c.mesh.position.y, 0, '#a855f7', 12, 9);
          this.spawnBurst(c.mesh.position.x, c.mesh.position.y, 0, '#22d3ee', 8, 10);
          this.callbacks.onRhythmNoteCollected?.();
        } else if (c.kind === 'beat_zone') {
          this.perfectCount += 1;
          this.streak += 2 + this.character.rhythmStreakBonus;
          this.maxStreak = Math.max(this.maxStreak, this.streak);
          this.score += Math.round(110 * this.multiplier);
          this.audio.playRhythmHit('PERFECT');
          this.showJudgment('PERFECT');
          this.spawnBurst(this.playerX, 0.3, 0, this.env.accentPrimary, 12);
        } else if (c.kind === 'powerup' && c.powerUpType) {
          const meta = POWERUP_META[c.powerUpType];
          const lv = this.powerUpLevels[c.powerUpType] ?? 1;
          const dur =
            getPowerUpDuration(c.powerUpType, lv) +
            (c.powerUpType === 'magnet' ? this.character.magnetBonusSec : 0);
          const existing = this.powerUps.get(c.powerUpType);

          // Strict 4-slot cap: NEVER silently overwrite an occupied slot!
          if (!existing && this.powerUps.size >= MAX_ACTIVE_POWERUP_SLOTS) {
            this.coinsRun += 5;
            this.score += Math.round(60 * this.multiplier);
            this.slotsFullNoticeId += 1;
            this.audio.playCoin(this.streak);
            this.spawnBurst(c.mesh.position.x, c.mesh.position.y, 0, '#fbbf24', 10, 8);
            this.scene.remove(c.mesh);
            this.safeDisposeObject(c.mesh);
            this.collectibles.splice(i, 1);
            continue;
          }

          // Anti-stack: refreshing an already active power-up caps at its upgraded duration
          const nextRemaining = existing
            ? Math.min(dur, Math.max(existing.remaining, dur))
            : dur;
          this.powerUps.set(c.powerUpType, { remaining: nextRemaining, duration: dur, level: lv });

          if (c.powerUpType === 'zipline') {
            this.springActive = false;
            this.powerUps.delete('spring');
            this.ziplineActive = true;
            this.ziplineLevel = lv;
            this.ziplineTargetY = 4.9 + (lv - 1) * 0.28;
            this.ziplineCoinTimer = 0.2;
            this.invulnTimer = Math.max(this.invulnTimer, 0.6);
            this.camShakeAmt = Math.max(this.camShakeAmt, 0.22);
            this.audio.playZiplineAttach();
            this.spawnCollectionWave(this.playerX, this.playerY + 1.4, 0, '#06b6d4', 5.2, true, 0.4);
            this.spawnBurst(this.playerX, this.playerY + 1.4, 0, '#06b6d4', 16, 11);
            for (let k = 0; k < 3; k++) {
              this.spawnCollectible('coin', this.lane, -22 - k * 5.2, this.ziplineTargetY + 0.9);
            }
          } else if (c.powerUpType === 'spring') {
            if (!this.ziplineActive) {
              this.springActive = true;
              this.springElapsed = 0;
              this.springDuration = dur;
              this.springLevel = lv;
              this.springPeakHeight = 7.8 + (lv - 1) * 1.0;
              this.springPadTimer = 0.5;
              this.springPadMesh.position.set(this.playerX, 0, 0);
              this.springPadMesh.visible = true;
              this.audio.playSpringLaunch();
              this.spawnCollectionWave(this.playerX, 0.4, 0, '#a3e635', 5.8, false, 0.42, 0.5);
              this.spawnBurst(this.playerX, 0.4, 0, '#a3e635', 18, 12);
              const arcCount = 4 + (lv >= 3 ? 1 : 0);
              for (let k = 0; k < arcCount; k++) {
                const frac = (k + 1) / (arcCount + 1);
                const arcY = 4 * frac * (1 - frac) * this.springPeakHeight + 0.85;
                const arcZ = -this.speed * this.springDuration * frac;
                this.spawnCollectible('coin', this.lane, arcZ, arcY);
              }
            } else {
              this.audio.playPowerUp();
            }
          } else if (c.powerUpType === 'shield') {
            this.triggerShieldPulseWave();
            this.spawnCollectionWave(this.playerX, this.playerY + 1.0, 0, '#38bdf8', 5.6, true, 0.44);
            this.spawnBurst(c.mesh.position.x, c.mesh.position.y, 0, '#7dd3fc', 12, 9);
          } else if (c.powerUpType === 'magnet') {
            this.audio.playPowerUp();
            this.spawnCollectionWave(this.playerX, this.playerY + 1.0, 0, '#22d3ee', 6.4, false, 0.45);
            this.spawnBurst(c.mesh.position.x, c.mesh.position.y, 0, '#fbbf24', 10, 8);
          } else if (c.powerUpType === 'headstart') {
            this.audio.playSpringLaunch();
            this.spawnCollectionWave(this.playerX, this.playerY + 1.0, 0, '#fde047', 6.0, true, 0.42);
            this.spawnDirectionalStreaks(this.playerX, this.playerY + 1.0, 0, '#f97316', 10);
          } else if (c.powerUpType === 'speed_boost') {
            this.audio.playPowerUp();
            this.spawnCollectionWave(this.playerX, this.playerY + 1.0, 0, '#f97316', 5.5, true, 0.36);
            this.spawnDirectionalStreaks(this.playerX, this.playerY + 1.0, 0, '#ef4444', 10);
          } else if (c.powerUpType === 'multiplier') {
            this.audio.playPowerUp();
            this.spawnCollectionWave(c.mesh.position.x, c.mesh.position.y, 0, '#ec4899', 5.0, false, 0.44, 1.4);
            this.spawnBurst(c.mesh.position.x, c.mesh.position.y, 0, '#a855f7', 12, 9);
          } else if (c.powerUpType === 'rhythm_boost') {
            this.audio.playPowerUp();
            this.spawnCollectionWave(c.mesh.position.x, c.mesh.position.y, 0, '#22d3ee', 5.2, true, 0.4);
            this.spawnCollectionWave(c.mesh.position.x, c.mesh.position.y, 0, '#c084fc', 4.0, false, 0.38);
          } else if (c.powerUpType === 'slow_motion') {
            this.audio.playPowerUp();
            this.spawnCollectionWave(this.playerX, this.playerY + 1.0, 0, '#34d399', 6.6, false, 0.56);
            this.spawnBurst(c.mesh.position.x, c.mesh.position.y, 0, '#a7f3d0', 10, 6);
          } else if (c.powerUpType === 'stardust_trail') {
            this.audio.playPowerUp();
            this.spawnCollectionWave(this.playerX, this.playerY + 1.0, 0, '#f5d0fe', 5.8, false, 0.46, 0.9);
            this.spawnBurst(c.mesh.position.x, c.mesh.position.y, 0, '#f5d0fe', 14, 9);
          } else {
            this.audio.playPowerUp();
            this.spawnBurst(c.mesh.position.x, c.mesh.position.y, 0, meta.color, 12, 8);
          }
        } else if (c.kind === 'mystery') {
          this.boxesEarned += 1;
          this.audio.playMysteryReveal();
          this.showJudgment('GREAT');
          this.spawnCollectionWave(this.playerX, this.playerY + 1.4, -1.6, '#fde047', 6.8, false, 0.52, 0.4);
          this.spawnBurst(this.playerX, this.playerY + 1.4, -1.6, '#fde047', 16, 11);
          this.spawnBurst(this.playerX, this.playerY + 1.4, -1.6, '#c084fc', 10, 9);
          this.spawnMysteryOpenAnim(c.mesh);
          retainMeshForAnim = true;
        }

        if (!retainMeshForAnim) {
          this.scene.remove(c.mesh);
          this.safeDisposeObject(c.mesh);
        }
        this.collectibles.splice(i, 1);
        continue;
      }

      if (c.z > DESPAWN_Z) {
        this.scene.remove(c.mesh);
        this.safeDisposeObject(c.mesh);
        this.collectibles.splice(i, 1);
      }
    }

    // Update expanding collection energy waves
    for (let i = this.waveEffects.length - 1; i >= 0; i--) {
      const w = this.waveEffects[i];
      w.life -= dt;
      const p = 1 - Math.max(0, w.life / w.maxLife);
      w.mesh.scale.setScalar(1 + p * w.grow);
      w.mesh.position.y += w.riseY * dt;
      (w.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - p) * 0.9);
      if (w.life <= 0) {
        this.scene.remove(w.mesh);
        this.safeDisposeMaterial(w.mesh.material as THREE.Material);
        this.waveEffects.splice(i, 1);
      }
    }

    // Update dramatic hinged Mystery Box opening reveal animations
    for (let i = this.openingChests.length - 1; i >= 0; i--) {
      const oc = this.openingChests[i];
      oc.life -= dt;
      const p = 1 - Math.max(0, oc.life / oc.maxLife);
      const easeOut = 1 - Math.pow(1 - p, 3);
      if (oc.lid) {
        oc.lid.rotation.x = -easeOut * 2.05;
      }
      if (oc.holo) {
        oc.holo.position.y = 0.96 + easeOut * 1.4;
        oc.holo.scale.setScalar(0.72 * (1 + easeOut * 0.45));
      }
      oc.beam.scale.set(1 + easeOut * 0.65, 1 + easeOut * 0.5, 1 + easeOut * 0.65);
      (oc.beam.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - p) * 0.85);
      oc.group.position.x = THREE.MathUtils.damp(oc.group.position.x, this.playerX, 8, dt);
      oc.group.position.y = this.playerY + 1.45 + easeOut * 0.5;
      if (p > 0.72) {
        const fadeScale = Math.max(0.01, 1 - (p - 0.72) / 0.28);
        oc.group.scale.setScalar(fadeScale);
      }
      if (oc.life <= 0) {
        this.scene.remove(oc.group);
        this.safeDisposeObject(oc.group);
        this.openingChests.splice(i, 1);
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vy -= 18 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += (p.vz + moveZ * 0.6) * dt;
      p.mesh.rotation.x += dt * 4;
      p.mesh.rotation.y += dt * 3;
      const ratio = Math.max(0, p.life / p.maxLife);
      p.mesh.scale.setScalar(ratio);
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.releaseParticleMaterial(p.mesh.material as THREE.Material);
        this.particles.splice(i, 1);
      }
    }

    // Dynamic chase camera
    this.camTilt = THREE.MathUtils.damp(this.camTilt, 0, 8, dt);
    this.camShakeAmt = Math.max(0, this.camShakeAmt - dt * 1.9);
    const shakePower =
      this.settings.reducedFlashing || this.settings.reducedMotion
        ? 0
        : this.camShakeAmt * this.settings.cameraShake;
    const shakeX = shakePower > 0.001 ? (Math.random() - 0.5) * shakePower : 0;
    const shakeY = shakePower > 0.001 ? (Math.random() - 0.5) * shakePower * 0.7 : 0;

    const targetFov =
      62 +
      (this.powerUps.has('speed_boost') ? 10 : 0) +
      (this.ziplineActive ? 7.5 : 0) +
      (this.springActive ? 5.5 : 0) +
      (audioFrame.section === 'drop' && !this.settings.reducedMotion ? 4.2 : 0) +
      audioFrame.beatPulse * (this.settings.reducedMotion ? 0 : 1.5);
    this.camFovCurrent = THREE.MathUtils.damp(this.camFovCurrent, targetFov, 6, dt);
    if (Math.abs(this.camera.fov - this.camFovCurrent) > 0.05) {
      this.camera.fov = this.camFovCurrent;
      this.camera.updateProjectionMatrix();
    }

    const camPullbackZ = this.ziplineActive ? 12.1 : this.springActive ? 11.4 : 9.6;
    const camElevY = this.ziplineActive
      ? 4.6 + this.playerY * 0.65
      : this.springActive
        ? 4.4 + this.playerY * 0.55
        : 4.9 + this.playerY * 0.35;

    this.camera.position.x =
      THREE.MathUtils.damp(this.camera.position.x, this.playerX * 0.72, 8.5, dt) + shakeX;
    this.camera.position.y =
      THREE.MathUtils.damp(this.camera.position.y, camElevY, 7, dt) + shakeY;
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, camPullbackZ, 4.5, dt);

    _vec3.set(
      this.playerX * 0.55,
      this.ziplineActive ? 1.5 + this.playerY * 0.75 : 1.85 + this.playerY * 0.25,
      -16,
    );
    this.camera.lookAt(_vec3);
    this.camera.rotation.z += this.camTilt;

    this.updateBeatVisuals(dt, audioFrame);
  }

  private updateBeatVisuals(
    dt: number,
    audioFrame: ReturnType<LahseAudioEngine['sampleFrame']>,
  ): void {
    // Mood-aware music reactivity while preserving each world's visual identity
    const moodGain =
      audioFrame.mood === 'edm'
        ? 1.18
        : audioFrame.mood === 'phonk'
          ? 1.32
          : audioFrame.mood === 'pop'
            ? 1.0
            : audioFrame.mood === 'horror'
              ? 0.92
              : audioFrame.mood === 'classical'
                ? 0.65
                : 0.48;
    const intensityScale = this.getRhythmIntensityScale() * moodGain;
    const flashGuard = this.settings.reducedFlashing ? 0.32 : 1.0;
    const pulse = audioFrame.beatPulse * intensityScale * flashGuard;
    const dropBonus = audioFrame.section === 'drop' ? 0.48 : 0;

    // Advance animated water caustics, atmospheric motes & gentle volumetric shaft drift
    const timeFrozen = this.abilityActive && this.character.abilityId === 'time_freeze';
    const voidPhasing = this.abilityActive && this.character.abilityId === 'void_phase';
    if (!timeFrozen) {
      this.cinematicTime += dt;
    } else {
      this.cinematicTime += dt * 0.14;
    }
    if (this.waterRig) {
      this.waterRig.update(this.cinematicTime);
    }
    if (this.motesRig) {
      this.motesRig.material.uniforms.uTime.value = this.cinematicTime;
    }
    if (this.hazeRig && !this.settings.reducedMotion) {
      for (const shaft of this.hazeRig.shafts) {
        const base = (shaft.userData.baseRotZ as number) ?? -0.28;
        const phase = (shaft.userData.phase as number) ?? 0;
        shaft.rotation.z = base + Math.sin(this.cinematicTime * 0.25 + phase) * 0.04;
      }
    }

    // Subtle cinematic tone-mapping, fog, rim & bloom shifts during TIME FREEZE & VOID PHASE
    const targetExposure = timeFrozen
      ? this.worldProfile.exposure * 1.12
      : voidPhasing
        ? this.worldProfile.exposure * 0.94
        : this.worldProfile.exposure;
    this.renderer.toneMappingExposure = THREE.MathUtils.damp(
      this.renderer.toneMappingExposure,
      targetExposure,
      5,
      dt,
    );
    if (this.scene.fog instanceof THREE.FogExp2) {
      if (timeFrozen) {
        _color.set('#312e81');
      } else if (voidPhasing) {
        _color.set('#1e0836');
      } else {
        _color.set(this.env.fogColor);
      }
      this.scene.fog.color.lerp(_color, Math.min(1, dt * 4.5));
    }
    if (this.bloomPass) {
      const strengthMul = this.settings.graphicsQuality === 'ultra' ? 1.18 : 0.85;
      const flashScale = this.settings.reducedFlashing ? 0.5 : 1.0;
      const abilityBoost = timeFrozen ? 1.32 : voidPhasing ? 1.24 : 1.0;
      const targetBloom =
        this.worldProfile.bloomStrength * strengthMul * flashScale * abilityBoost;
      this.bloomPass.strength = THREE.MathUtils.damp(
        this.bloomPass.strength,
        targetBloom,
        6,
        dt,
      );
    }

    // Subtle atmospheric lighting response matched to music mood
    const targetKeyInt =
      this.env.keyLightIntensity *
      (audioFrame.mood === 'horror'
        ? 0.78 + pulse * 0.22
        : audioFrame.mood === 'lofi'
          ? 0.92 + pulse * 0.08
          : 0.95 + pulse * 0.24) *
      (timeFrozen ? 1.14 : voidPhasing ? 0.82 : 1.0);
    this.keyLight.intensity = THREE.MathUtils.damp(this.keyLight.intensity, targetKeyInt, 8, dt);

    // Road edge rails & low curb beacons (balanced to prevent excessive glow)
    for (const mat of this.beatArchMats) {
      mat.emissiveIntensity = 0.45 + pulse * 0.72 + dropBonus * 0.65 * flashGuard;
    }

    // Sequential beat-lit dynamic track tiles with smooth palette blending
    _color.set(this.env.accentPrimary);
    _colorAlt.set(this.env.accentSecondary);
    for (let i = 0; i < this.beatTiles.length; i++) {
      const tile = this.beatTiles[i];
      const isActive =
        tile.segmentIndex % (SEGMENT_COUNT * 2) === this.activeBeatStep ||
        (audioFrame.section === 'drop' && tile.segmentIndex % 2 === this.activeBeatStep % 2);
      const targetIntensity = isActive
        ? 0.95 + pulse * 0.85
        : audioFrame.section === 'drop'
          ? 0.35 + pulse * 0.45
          : 0.14;
      tile.mat.emissiveIntensity = THREE.MathUtils.damp(
        tile.mat.emissiveIntensity,
        targetIntensity * flashGuard,
        12,
        dt,
      );
      tile.mat.emissive.lerp(isActive || audioFrame.section === 'drop' ? _colorAlt : _color, Math.min(1, dt * 6));
      tile.mat.opacity = isActive ? 0.58 : 0.24;
    }

    // World-specific background tremble, sway, float, and lamp pulses!
    const tNow = performance.now() / 1000;
    for (const sp of this.sideProps) {
      for (const mat of sp.reactiveMats) {
        mat.emissiveIntensity = 0.42 + audioFrame.mid * 0.95 * intensityScale * flashGuard;
      }

      if (this.settings.reducedMotion) {
        sp.group.position.x = sp.baseX;
        sp.group.position.y = sp.baseY;
        sp.group.rotation.z = 0;
        sp.group.scale.y = 1;
        continue;
      }

      if (sp.shakeKind === 'building' || sp.shakeKind === 'spire') {
        // Subtle bass tremble for buildings & Gothic spires
        const shakeAmt = audioFrame.bass * (audioFrame.section === 'drop' ? 0.16 : 0.08) * intensityScale;
        sp.group.position.x = sp.baseX + Math.sin(tNow * 38 + sp.phase) * shakeAmt;
        sp.group.scale.y = 1 + audioFrame.bass * 0.055 * intensityScale;
      } else if (sp.shakeKind === 'tree') {
        // Natural rhythmic tree sway & drop shudder
        sp.group.rotation.z =
          Math.sin(tNow * 3.5 + sp.phase) * (0.04 + audioFrame.bass * 0.09 * intensityScale);
        sp.group.scale.y = 1 + audioFrame.beatPulse * 0.04 * intensityScale;
      } else if (sp.shakeKind === 'float') {
        // Dreamy floating hover + beat rotation for Celestial / Space / Abyss / Dreamscape
        sp.group.position.y = Math.sin(tNow * 2.2 + sp.phase) * (0.55 + audioFrame.mid * 0.45 * intensityScale);
        sp.group.rotation.y += dt * (0.25 + audioFrame.bass * 0.65 * intensityScale);
      } else if (sp.shakeKind === 'wheel') {
        sp.group.rotation.x += dt * (0.35 + audioFrame.energy * 0.9 * intensityScale);
      } else {
        // Lamps & carnival booths gently pulse
        sp.group.scale.y = 1 + audioFrame.beatPulse * 0.06 * intensityScale;
      }
    }

    // Horizon sun / ringed moon / dark eclipse disc + soft halo react subtly to bass
    if (this.sunDisc) {
      const s = 1 + audioFrame.bass * 0.14 * intensityScale;
      this.sunDisc.scale.setScalar(s);
      if (this.env.ambientType === 'shadows_realm') {
        (this.sunDisc.material as THREE.MeshBasicMaterial).color.set('#05040d');
        // Controlled distant purple lightning flash on heavy bass drops
        const stormFlash =
          audioFrame.isDropMoment && !this.settings.reducedFlashing ? 1.55 : audioFrame.bass * 0.65 * flashGuard;
        this.rimLight.intensity = THREE.MathUtils.damp(
          this.rimLight.intensity,
          this.env.rimLightIntensity + stormFlash * intensityScale,
          10,
          dt,
        );
        if (audioFrame.isDropMoment && !this.settings.reducedMotion && Math.random() < 0.22) {
          this.camShakeAmt = Math.max(this.camShakeAmt, 0.14);
        }
      } else if (this.env.ambientType === 'stardust_eternity') {
        _color.set('#fff7ed');
        if (audioFrame.section === 'drop') _color.lerp(_colorAlt, 0.28 + pulse * 0.18);
        (this.sunDisc.material as THREE.MeshBasicMaterial).color.copy(_color);
        if (audioFrame.isDropMoment && Math.random() < 0.2 && this.phase === 'playing') {
          this.spawnCollectionWave(0, 6.2, -32, '#f5d0fe', 16, true, 0.95, 0.8);
        }
      } else {
        _color.set(this.env.accentPrimary);
        if (audioFrame.section === 'drop') {
          _color.lerp(_colorAlt, 0.5 + pulse * 0.25);
        }
        (this.sunDisc.material as THREE.MeshBasicMaterial).color.copy(_color);
      }
      if (this.moonRingGroup && !this.settings.reducedMotion) {
        this.moonRingGroup.rotation.z += dt * (this.env.ambientType === 'shadows_realm' ? 0.28 : 0.16);
        this.moonRingGroup.scale.setScalar(1 + audioFrame.bass * 0.12 * intensityScale);
      }
      if (this.sunHaloDisc) {
        this.sunHaloDisc.scale.setScalar(1 + audioFrame.bass * 0.2 * intensityScale);
      }
    }

    // Subtle distant flying traffic / ambient gliders crossing high above the horizon
    if (!this.settings.reducedMotion && this.flyingTraffic.length > 0) {
      for (const fc of this.flyingTraffic) {
        fc.group.position.x += fc.dir * fc.speed * dt;
        fc.group.position.y = fc.baseY + Math.sin(tNow * 1.2 + fc.phase) * 0.45;
        if (fc.dir > 0 && fc.group.position.x > 92) fc.group.position.x = -92;
        if (fc.dir < 0 && fc.group.position.x < -92) fc.group.position.x = 92;
      }
    }

    for (const m of this.playerRig.accentMats) {
      m.emissiveIntensity = 0.48 + pulse * 0.85;
    }
  }

  private triggerGameOver(): void {
    if (this.runFinalized) return;
    this.runFinalized = true;
    this.phase = 'gameover';
    this.ziplineActive = false;
    this.ziplineRig.group.visible = false;
    this.springActive = false;
    this.springPadMesh.visible = false;
    this.speedLineIntensity = 0;
    this.activeHoverboard = null;
    this.clearHoverboardMesh();
    this.abilityActive = false;
    this.abilityAuraRing.visible = false;
    this.headstartActive = false;
    this.camShakeAmt = 0.65;
    this.audio.playCrash();
    this.audio.pauseTrack();
    this.spawnBurst(this.playerX, this.playerY + 1.0, 0, '#f43f5e', 24);
    const finalScore = Math.round(this.score);
    if (finalScore > this.bestScore) {
      this.bestScore = finalScore;
      this.newBest = true;
    }
    this.callbacks.onSyncNoteCooldown?.(this.metersSinceLastNote);
    const snap = this.buildHudSnapshot(this.audio.sampleFrame(0, this.track?.bpm ?? 120));
    this.callbacks.onHudUpdate(snap);
    this.callbacks.onRunFinished(snap);
  }

  private buildHudSnapshot(
    audioFrame: ReturnType<LahseAudioEngine['sampleFrame']>,
  ): HudSnapshot {
    const totalJudged =
      this.perfectCount + this.greatCount + this.goodCount + this.missCount;
    const weighted =
      this.perfectCount * 1.0 + this.greatCount * 0.78 + this.goodCount * 0.5;
    const rhythmAccuracy =
      totalJudged > 0 ? Math.round((weighted / totalJudged) * 100) : 100;
    const xpEarned = Math.round(
      this.distance * 0.25 + this.notesRun * 8 + this.perfectCount * 6 + this.coinsRun * 0.5,
    );

    return {
      phase: this.phase,
      mode: this.mode,
      score: Math.round(this.score),
      bestScore: Math.max(this.bestScore, Math.round(this.score)),
      distance: Math.round(this.distance),
      coins: this.coinsRun,
      notesCollected: this.notesRun,
      speedKmh: Math.round(this.speed * 3.1),
      multiplier: this.multiplier,
      streak: this.streak,
      maxStreak: this.maxStreak,
      obstaclesDodged: this.obstaclesDodged,
      perfectCount: this.perfectCount,
      greatCount: this.greatCount,
      goodCount: this.goodCount,
      missCount: this.missCount,
      rhythmAccuracy,
      beatPhase: audioFrame.beatPhase,
      beatPulse: audioFrame.beatPulse,
      section: audioFrame.section,
      songProgress: audioFrame.songProgress,
      songTime: audioFrame.songTime,
      songDuration: audioFrame.songDuration,
      bpm: audioFrame.bpm,
      activePowerUps: Array.from(this.powerUps.entries()).map(([type, v]) => ({
        type,
        remaining: v.remaining,
        duration: v.duration,
        level: v.level,
      })),
      hasShield: this.powerUps.has('shield'),
      reviveUsed: this.reviveUsed,
      boxesEarned: this.boxesEarned,
      mysteryBoxFoundThisRun: this.boxesEarned > 0,
      judgmentText: this.judgmentText,
      judgmentId: this.judgmentId,
      xpEarned,
      newBest: this.newBest,
      isZiplining: this.ziplineActive,
      isSpringing: this.springActive,
      speedLineIntensity: this.speedLineIntensity,
      hoverboardActive: Boolean(this.activeHoverboard),
      hoverboardName: this.activeHoverboard?.name ?? null,
      hoverboardRarity: this.activeHoverboard?.rarity ?? null,
      hoverboardAccent: this.activeHoverboard?.accentColor ?? null,
      hoverboardAbilityLabel: this.activeHoverboard?.abilityName ?? null,
      hoverboardRemaining: Math.max(0, this.hoverboardRemaining),
      hoverboardDuration: this.hoverboardDuration,
      hoverboardEquipped: Boolean(this.equippedHoverboardId),
      hoverboardUses: this.hoverboardUses,
      hoverboardEmptyNoticeId: this.hoverboardEmptyNoticeId,
      hoverboardCooldown: Math.max(0, this.hoverboardCooldown),
      boardSuperpowerId: this.activeHoverboard?.superpower?.id ?? null,
      boardSuperpowerName: this.activeHoverboard?.superpower?.name ?? null,
      boardSuperpowerColor: this.activeHoverboard?.superpower?.color ?? null,
      boardSuperpowerActive: this.boardSuperpowerActive,
      boardSuperpowerRemaining: Math.max(0, this.boardSuperpowerRemaining),
      boardSuperpowerDuration: this.boardSuperpowerDuration,
      boardSuperpowerCooldown: this.activeHoverboard?.superpower
        ? Math.max(0, this.boardSuperpowerCooldowns[this.activeHoverboard.id] ?? 0)
        : 0,
      boardSuperpowerCooldownMax: this.activeHoverboard?.superpower?.cooldownSec ?? 30,
      slotsFullNoticeId: this.slotsFullNoticeId,
      abilityId: this.character.abilityId,
      abilityName: this.character.abilityName ?? null,
      abilityActive: this.abilityActive,
      abilityRemaining: Math.max(0, this.abilityRemaining),
      abilityDuration: this.abilityDuration,
      abilityCooldown: Math.max(0, this.abilityCooldown),
      abilityCooldownMax: this.abilityCooldownMax,
      timeFreezeActive: this.abilityActive && this.character.abilityId === 'time_freeze',
      voidPhaseActive: this.abilityActive && this.character.abilityId === 'void_phase',
      headstartActive: this.headstartActive,
      headstartTier: this.headstartTier,
      headstartRemaining: Math.max(0, this.headstartRemaining),
      headstartDuration: this.headstartDuration,
    };
  }

  private emitHud(): void {
    const af = this.audio.sampleFrame(0, this.track?.bpm ?? 120);
    this.callbacks.onHudUpdate(this.buildHudSnapshot(af));
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (!this.contextLost) {
      const af = this.audio.sampleFrame(dt, this.track?.bpm ?? 120);

      if (this.phase === 'menu') {
        this.updateMenu(dt, af);
      } else if (this.phase === 'playing') {
        this.updateGameplay(dt, af);
      }

      if (this.useBloom && this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.085) {
        this.hudEmitAccum = 0;
        this.callbacks.onHudUpdate(this.buildHudSnapshot(af));
      }
    }

    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(
        Math.max(1, Math.floor(w / 2)),
        Math.max(1, Math.floor(h / 2)),
      );
    }
  };

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.onContextRestored,
    );
    this.clearDynamicEntities();
    this.clearWorldGroup();
    this.safeDisposeObject(this.playerRig.root);
    this.safeDisposeObject(this.shieldWaveMesh);
    this.safeDisposeObject(this.abilityAuraRing);
    if (!this.disposedResources.has(this.playerRig.faceTex)) {
      this.disposedResources.add(this.playerRig.faceTex);
      this.playerRig.faceTex.dispose();
    }
    this.roadTex.dispose();
    this.skyTex.dispose();
    this.winTex.dispose();
    this.hazardTex.dispose();
    this.shadowTex.dispose();
    this.sunHaloTex.dispose();
    this.hazeTex.dispose();
    this.shaftTex.dispose();
    this.waterNormalTex.dispose();
    for (const bt of this.billboardTexs) bt.dispose();
    this.pbrLib.dispose();
    this.disposeBloomPipeline();
    if (this.envPmremTex && !this.disposedResources.has(this.envPmremTex)) {
      this.disposedResources.add(this.envPmremTex);
      this.envPmremTex.dispose();
      this.envPmremTex = null;
    }
    if (!this.disposedResources.has(this.particleGeo)) {
      this.disposedResources.add(this.particleGeo);
      this.particleGeo.dispose();
    }
    if (!this.disposedResources.has(this.waveGeo)) {
      this.disposedResources.add(this.waveGeo);
      this.waveGeo.dispose();
    }
    this.particleMatRefs.clear();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

export function getCharacterById(id: string): CharacterConfig {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS.find((c) => c.id === 'kael') ?? CHARACTERS[0];
}
