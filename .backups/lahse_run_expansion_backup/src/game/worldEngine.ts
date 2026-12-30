import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CHARACTERS,
  ENVIRONMENT_MAP,
  getPowerUpDuration,
  POWERUP_META,
} from './catalog';
import { LahseAudioEngine } from './audioEngine';
import {
  buildCoinMesh,
  buildMysteryBoxMesh,
  buildNoteMesh,
  buildObstacleMesh,
  buildPlayerRig,
  buildPowerUpMesh,
  buildSideProp,
  PlayerRig,
} from './models';
import {
  createBuildingWindowTexture,
  createContactShadowTexture,
  createHazardStripeTexture,
  createRoadTexture,
  createSkyGradientTexture,
} from './textures';
import {
  CharacterConfig,
  EnvironmentConfig,
  EnvironmentId,
  GameMode,
  GamePhase,
  GameSettings,
  HudSnapshot,
  MusicTrack,
  PowerUpType,
  RhythmJudgment,
  SongSection,
} from './types';
import { InputDirection } from './inputController';
import { DEFAULT_POWERUP_LEVELS } from './saveSystem';

const LANE_WIDTH = 2.85;
const LANE_POS = [-LANE_WIDTH, 0, LANE_WIDTH];
const ROAD_WIDTH = LANE_WIDTH * 3 + 0.9;
const TRACK_SEGMENT_LEN = 32;
const SEGMENT_COUNT = 8;
const SPAWN_Z = -132;
const DESPAWN_Z = 22;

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
  private track: MusicTrack | null = null;
  private settings: GameSettings;
  private powerUpLevels: Record<PowerUpType, number> = { ...DEFAULT_POWERUP_LEVELS };

  private shadowTex: THREE.Texture;
  private roadTex: THREE.CanvasTexture;
  private skyTex: THREE.CanvasTexture;
  private winTex: THREE.CanvasTexture;
  private hazardTex: THREE.CanvasTexture;

  private worldGroup = new THREE.Group();
  private roadSegments: THREE.Group[] = [];
  private sideProps: SidePropEntry[] = [];
  private beatTiles: BeatTileEntry[] = [];
  private beatArchMats: THREE.MeshStandardMaterial[] = [];
  private roadMat!: THREE.MeshStandardMaterial;
  private groundMat!: THREE.MeshStandardMaterial;
  private sunDisc!: THREE.Mesh;
  private playerRig: PlayerRig;

  private obstacles: ActiveObstacle[] = [];
  private collectibles: ActiveCollectible[] = [];
  private particles: ParticleItem[] = [];
  private particleGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);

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

  // STRICT: Max ONE mystery box per complete run
  private mysteryBoxSpawnedThisRun = false;
  private mysteryBoxTargetDistance = 260;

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

  // Active power-up timers
  private powerUps: Map<PowerUpType, { remaining: number; duration: number; level: number }> =
    new Map();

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
  ) {
    this.container = container;
    this.audio = audio;
    this.callbacks = callbacks;
    this.env = ENVIRONMENT_MAP[initialEnvId] ?? ENVIRONMENT_MAP.neon_district;
    this.character = initialCharacter;
    this.settings = initialSettings;
    this.bestScore = bestScore;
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

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    const dprCap =
      this.isSoftwareGl || this.settings.graphicsQuality === 'low'
        ? 1
        : this.settings.graphicsQuality === 'medium'
          ? 1.5
          : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    this.renderer.shadowMap.enabled =
      !this.isSoftwareGl && this.settings.graphicsQuality === 'high';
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
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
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
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 4;
    this.keyLight.shadow.camera.far = 90;
    this.keyLight.shadow.camera.left = -22;
    this.keyLight.shadow.camera.right = 22;
    this.keyLight.shadow.camera.top = 24;
    this.keyLight.shadow.camera.bottom = -24;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(
      this.env.rimLightColor,
      this.env.rimLightIntensity,
    );
    this.rimLight.position.set(-14, 12, -26);
    this.scene.add(this.rimLight);

    this.shadowTex = createContactShadowTexture();
    this.roadTex = createRoadTexture(this.env, this.maxAniso);
    this.skyTex = createSkyGradientTexture(this.env);
    this.winTex = createBuildingWindowTexture(
      this.env.accentPrimary,
      this.env.accentSecondary,
      this.env.propPalette[0] ?? '#1e293b',
      this.maxAniso,
    );
    this.hazardTex = createHazardStripeTexture(
      this.env.accentPrimary,
      '#0f172a',
      this.maxAniso,
    );

    this.scene.add(this.worldGroup);
    this.playerRig = buildPlayerRig(this.character, this.shadowTex);
    this.scene.add(this.playerRig.root);

    this.buildEnvironment();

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

  private clearWorldGroup(): void {
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.roadSegments = [];
    this.sideProps = [];
    this.beatTiles = [];
    this.beatArchMats = [];
  }

  private buildEnvironment(): void {
    this.clearWorldGroup();

    this.roadTex.dispose();
    this.skyTex.dispose();
    this.winTex.dispose();
    this.hazardTex.dispose();

    this.roadTex = createRoadTexture(this.env, this.maxAniso);
    this.skyTex = createSkyGradientTexture(this.env);
    this.winTex = createBuildingWindowTexture(
      this.env.accentPrimary,
      this.env.accentSecondary,
      this.env.propPalette[0] ?? '#1e293b',
      this.maxAniso,
    );
    this.hazardTex = createHazardStripeTexture(
      this.env.accentPrimary,
      '#0f172a',
      this.maxAniso,
    );

    this.scene.background = this.skyTex;
    this.scene.fog = new THREE.FogExp2(this.env.fogColor, this.env.fogDensity);

    this.keyLight.color.set(this.env.keyLightColor);
    this.keyLight.intensity = this.env.keyLightIntensity;
    this.hemiLight.color.set(this.env.hemiSkyColor);
    this.hemiLight.groundColor.set(this.env.hemiGroundColor);
    this.hemiLight.intensity = this.env.hemiIntensity;
    this.rimLight.color.set(this.env.rimLightColor);
    this.rimLight.intensity = this.env.rimLightIntensity;

    // Distant celestial disc / moon / eclipse sun
    const sunGeo = new THREE.CircleGeometry(22, 32);
    const sunMat = new THREE.MeshBasicMaterial({
      color: this.env.accentPrimary,
      transparent: true,
      opacity: this.env.ambientType === 'eternal_night' ? 0.62 : 0.44,
      fog: false,
    });
    this.sunDisc = new THREE.Mesh(sunGeo, sunMat);
    this.sunDisc.position.set(0, 26, -185);
    this.worldGroup.add(this.sunDisc);

    this.groundMat = new THREE.MeshStandardMaterial({
      color: this.env.groundColor,
      roughness: this.env.ambientType === 'the_abyss' ? 0.28 : 0.84,
      metalness: this.env.ambientType === 'the_abyss' ? 0.35 : 0.1,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(340, 360), this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.35, -80);
    ground.receiveShadow = true;
    this.worldGroup.add(ground);

    this.roadMat = new THREE.MeshStandardMaterial({
      map: this.roadTex,
      roughness: this.env.ambientType === 'cyberpunk_tokyo' ? 0.28 : 0.56,
      metalness: this.env.ambientType === 'cyberpunk_tokyo' ? 0.42 : 0.12,
    });

    const railMat = new THREE.MeshStandardMaterial({
      color: this.env.roadEdge,
      emissive: this.env.roadEdge,
      emissiveIntensity: 0.72,
      roughness: 0.25,
      metalness: 0.6,
    });
    this.beatArchMats.push(railMat);

    // Build reusable track segments + sequential beat-lit tile strips + side props
    for (let i = 0; i < SEGMENT_COUNT; i++) {
      const seg = new THREE.Group();
      const z = 18 - i * TRACK_SEGMENT_LEN;
      seg.position.set(0, 0, z);

      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(ROAD_WIDTH, 0.36, TRACK_SEGMENT_LEN),
        this.roadMat,
      );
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

      if (i % 2 === 0) {
        const archMat = new THREE.MeshStandardMaterial({
          color: this.env.accentPrimary,
          emissive: this.env.accentPrimary,
          emissiveIntensity: 0.78,
          roughness: 0.2,
          metalness: 0.7,
        });
        this.beatArchMats.push(archMat);
        for (const sx of [-ROAD_WIDTH / 2 - 0.55, ROAD_WIDTH / 2 + 0.55]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.6, 0.45), archMat);
          post.position.set(sx, 3.8, 0);
          seg.add(post);
        }
        const beam = new THREE.Mesh(
          new THREE.BoxGeometry(ROAD_WIDTH + 1.6, 0.38, 0.42),
          archMat,
        );
        beam.position.set(0, 7.6, 0);
        seg.add(beam);
      }

      this.roadSegments.push(seg);
      this.worldGroup.add(seg);

      for (const side of [-1, 1]) {
        const propOffsetX =
          this.env.ambientType === 'neon_district' ||
          this.env.ambientType === 'cyberpunk_tokyo'
            ? 9.8
            : this.env.ambientType === 'eternal_night'
              ? 10.6
              : 8.9;
        const prop = buildSideProp(this.env, this.winTex, side, i * 2 + (side > 0 ? 1 : 0));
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
  }

  public setCharacter(char: CharacterConfig): void {
    if (char.id === this.character.id) return;
    this.character = char;
    this.scene.remove(this.playerRig.root);
    this.playerRig = buildPlayerRig(char, this.shadowTex);
    this.scene.add(this.playerRig.root);
  }

  public setTrack(track: MusicTrack): void {
    this.track = track;
    if (track.environmentId !== this.env.id && this.phase === 'menu') {
      this.setEnvironment(track.environmentId);
    }
  }

  public setPowerUpLevels(levels: Record<PowerUpType, number>): void {
    this.powerUpLevels = { ...DEFAULT_POWERUP_LEVELS, ...levels };
  }

  public setSettings(settings: GameSettings): void {
    const qualityChanged = settings.graphicsQuality !== this.settings.graphicsQuality;
    this.settings = settings;
    if (qualityChanged) {
      const dprCap =
        this.isSoftwareGl || settings.graphicsQuality === 'low'
          ? 1
          : settings.graphicsQuality === 'medium'
            ? 1.5
            : 2;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
      this.renderer.shadowMap.enabled =
        !this.isSoftwareGl && settings.graphicsQuality === 'high';
      this.keyLight.castShadow =
        !this.isSoftwareGl && settings.graphicsQuality === 'high';
    }
  }

  public setBestScore(best: number): void {
    this.bestScore = best;
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public startRun(mode: GameMode, track: MusicTrack, envId?: EnvironmentId): void {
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

    // Reset STRICT 1-mystery-box-per-run quota
    this.mysteryBoxSpawnedThisRun = false;
    this.mysteryBoxTargetDistance = 180 + Math.random() * 240;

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
    this.nextBeatZoneBeat = 8;
    this.powerUps.clear();
    this.judgmentText = null;
    this.camShakeAmt = 0;
    this.lastSection = 'intro';
    this.lastBeatSeen = -1;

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
    this.phase = 'menu';
    this.audio.stopTrack();
    this.clearDynamicEntities();
    this.powerUps.clear();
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
    this.phase = 'playing';
    this.invulnTimer = 2.6;
    this.powerUps.set('shield', { remaining: 6, duration: 6, level: this.powerUpLevels.shield ?? 1 });
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      if (this.obstacles[i].z > -32) {
        this.scene.remove(this.obstacles[i].mesh);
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
      if (this.isGrounded || this.jumpsUsed < 2) {
        const isDouble = !this.isGrounded;
        this.velY = isDouble ? 13.8 : 15.6;
        this.isGrounded = false;
        this.jumpsUsed += 1;
        this.slideTimer = 0;
        this.audio.playJump(isDouble);
        this.spawnBurst(this.playerX, this.playerY + 0.2, 0, this.character.trailColor, 8);
        this.evaluateRhythmAction();
      }
    } else if (dir === 'down') {
      if (!this.isGrounded) {
        this.velY = -28;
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

  private clearDynamicEntities(): void {
    for (const o of this.obstacles) this.scene.remove(o.mesh);
    this.obstacles = [];
    for (const c of this.collectibles) this.scene.remove(c.mesh);
    this.collectibles = [];
    for (const p of this.particles) this.scene.remove(p.mesh);
    this.particles = [];
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: string, count: number, spread = 8): void {
    if (this.particles.length > 125 || this.settings.reducedMotion) return;
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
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

      const mesh = buildObstacleMesh(kind, this.env, this.hazardTex);
      const baseX = LANE_POS[lane];
      mesh.position.set(baseX, 0, SPAWN_Z);
      this.scene.add(mesh);

      this.obstacles.push({
        id: this.obstacleSeq++,
        kind,
        mesh,
        lane,
        z: SPAWN_Z,
        baseX,
        movePhase: Math.random() * Math.PI * 2,
        moveSpeed: 1.6 + Math.random() * 0.9,
        halfWidth: kind === 'full' ? 1.05 : 1.02,
        halfDepth: kind === 'full' ? 2.0 : 0.42,
        height: kind === 'low' ? 1.0 : kind === 'high' ? 2.8 : 2.3,
        bottomY: kind === 'high' ? 1.38 : 0,
        passed: false,
        nearMissed: false,
      });

      if (kind === 'low' && Math.random() < 0.65) {
        for (let k = -2; k <= 2; k++) {
          const arcY = 1.05 + Math.cos((k / 2) * (Math.PI / 2)) * 1.65;
          this.spawnCollectible('coin', lane, SPAWN_Z + k * 2.1, arcY);
        }
      }
    }

    const lineType = Math.random();
    if (lineType < 0.62) {
      for (let k = 0; k < 5; k++) {
        this.spawnCollectible('coin', freeLane, SPAWN_Z - k * 2.6, 0.92);
      }
    } else {
      for (let k = 0; k < 3; k++) {
        this.spawnCollectible('note', freeLane, SPAWN_Z - k * 3.4, 1.15);
      }
    }

    if (currentBeat >= this.nextBeatZoneBeat) {
      this.nextBeatZoneBeat = currentBeat + (isDrop ? 4 : 8);
      this.spawnCollectible('beat_zone', freeLane, SPAWN_Z + 5.5, 0.06);
    }

    // STRICT: At most ONE mystery box per complete run!
    if (
      !this.mysteryBoxSpawnedThisRun &&
      this.distance >= this.mysteryBoxTargetDistance
    ) {
      this.mysteryBoxSpawnedThisRun = true;
      this.spawnCollectible('mystery', freeLane, SPAWN_Z - 14, 1.28);
    } else if (Math.random() < 0.25) {
      const types: PowerUpType[] = [
        'magnet',
        'shield',
        'multiplier',
        'double_coins',
        'speed_boost',
        'rhythm_boost',
        'slow_motion',
        'stardust_trail',
      ];
      const chosen = types[Math.floor(Math.random() * types.length)];
      this.spawnCollectible('powerup', freeLane, SPAWN_Z - 14, 1.1, chosen);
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

    const orbitX = Math.sin(this.elapsedMenu * 0.35) * 2.2;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, orbitX, 3, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 4.1, 3, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, 8.6, 3, dt);
    _vec3.set(0, 1.45, -10);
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
    const slowMoState = this.powerUps.get('slow_motion');
    const slowMo = slowMoState ? 0.56 : 1.0;
    const speedSurge = this.powerUps.has('speed_boost') ? 1.36 : 1.0;
    const dropBoost =
      this.settings.rhythmSpeedChanges && this.mode !== 'practice'
        ? audioFrame.section === 'drop'
          ? 1.16
          : audioFrame.section === 'buildup'
            ? 1.06
            : audioFrame.section === 'breakdown'
              ? 0.94
              : 1.0
        : 1.0;
    const worldDt = dt * slowMo;

    // Trigger drop fireworks & dramatic transition
    if (audioFrame.section === 'drop' && this.lastSection !== 'drop') {
      this.camShakeAmt = Math.max(this.camShakeAmt, 0.36);
      this.showJudgment('DROP!');
      this.triggerDropExplosion();
    }
    this.lastSection = audioFrame.section;

    if (audioFrame.isNewBeat && audioFrame.currentBeat !== this.lastBeatSeen) {
      this.lastBeatSeen = audioFrame.currentBeat;
      this.activeBeatStep = (this.activeBeatStep + 1) % (SEGMENT_COUNT * 2);
      if (audioFrame.section === 'drop' && !this.settings.reducedFlashing && !this.settings.reducedMotion) {
        this.camShakeAmt = Math.max(this.camShakeAmt, 0.08 * this.getRhythmIntensityScale());
        if (audioFrame.currentBeat % 4 === 0) {
          this.spawnBurst(
            (Math.random() - 0.5) * 14,
            4.5 + Math.random() * 2,
            -26 - Math.random() * 16,
            audioFrame.currentBeat % 8 === 0 ? this.env.accentPrimary : this.env.accentSecondary,
            8,
            10,
          );
        }
      }
    }

    // Progressive dynamic speed (audio stays strictly at 1.0x pitch & speed!)
    const baseSpeed = this.computeBaseSpeed(audioFrame.bpm);
    const distBonus = Math.min(13, this.distance * 0.0085);
    const targetSpeed = (baseSpeed + distBonus) * dropBoost * speedSurge;
    this.speed = THREE.MathUtils.damp(this.speed, targetSpeed, 3.8, dt);
    const moveZ = this.speed * worldDt;

    this.distance += moveZ;

    const surgeState = this.powerUps.get('multiplier');
    const surgeFactor = surgeState ? 2 + (surgeState.level - 1) * 0.4 : 1;
    this.multiplier = Number(
      ((1 + Math.min(4, Math.floor(this.streak / 6))) * surgeFactor).toFixed(1),
    );
    this.score += moveZ * 1.45 * this.multiplier * (1 + this.character.scoreBonus);

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    for (const [k, v] of this.powerUps.entries()) {
      v.remaining -= dt;
      if (v.remaining <= 0) this.powerUps.delete(k);
    }

    const targetX = LANE_POS[this.lane];
    const prevX = this.playerX;
    this.playerX = THREE.MathUtils.damp(this.playerX, targetX, 15, dt);
    const lateralVel = (this.playerX - prevX) / Math.max(0.001, dt);

    if (!this.isGrounded) {
      this.velY -= 44 * worldDt;
      this.playerY += this.velY * worldDt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.velY = 0;
        this.isGrounded = true;
        this.jumpsUsed = 0;
      }
    }

    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
    }
    const isSliding = this.slideTimer > 0;

    // Player animation + flowing hair/coat sway + orbiting legendary stars
    this.runCycle += moveZ * 0.56;
    this.playerRig.root.position.set(this.playerX, this.playerY, 0);
    this.playerRig.shadowMesh.position.y = -this.playerY + 0.03;
    const shadowScale = Math.max(0.45, 1 - this.playerY * 0.14);
    this.playerRig.shadowMesh.scale.setScalar(shadowScale);
    this.playerRig.orbitGroup.rotation.y += dt * (this.character.isSuperLegendary ? 2.4 : 1.4);

    for (let f = 0; f < this.playerRig.flowingParts.length; f++) {
      this.playerRig.flowingParts[f].rotation.x =
        0.22 + Math.sin(this.runCycle * 1.4 + f) * 0.16;
    }

    this.playerRig.body.visible =
      this.invulnTimer <= 0 || Math.floor(this.invulnTimer * 14) % 2 === 0;

    if (isSliding) {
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

    // Character-specific signature trail particles (Stardust stars, Shadow smoke, Stardust Trail power-up)
    this.trailTimer -= dt;
    if (this.trailTimer <= 0 && !this.isSoftwareGl) {
      const hasStarPower = this.powerUps.has('stardust_trail');
      this.trailTimer = this.character.isSuperLegendary || hasStarPower ? 0.045 : 0.095;
      const col = hasStarPower
        ? '#f5d0fe'
        : this.character.specialVfx === 'shadow'
          ? '#18181b'
          : this.character.trailColor;
      this.spawnBurst(this.playerX, this.playerY + 0.25, 0.4, col, hasStarPower ? 2 : 1, 3.5);
    }

    // Eternal Night embers & Abyss ambient particles
    this.ambientBurstTimer -= dt;
    if (
      this.ambientBurstTimer <= 0 &&
      !this.isSoftwareGl &&
      !this.settings.reducedMotion &&
      (this.env.ambientType === 'eternal_night' || this.env.ambientType === 'celestial_garden')
    ) {
      this.ambientBurstTimer = 0.25;
      this.spawnBurst(
        (Math.random() - 0.5) * 18,
        0.5,
        -24 - Math.random() * 20,
        this.env.accentPrimary,
        2,
        4,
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

    // Obstacles & collision
    const playerHalfW = 0.44;
    const playerTop = this.playerY + (isSliding ? 0.85 : 1.75);
    const playerBottom = this.playerY;

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      o.z += moveZ;
      o.mesh.position.z = o.z;

      if (o.kind === 'moving') {
        o.movePhase += worldDt * o.moveSpeed;
        o.mesh.position.x = Math.sin(o.movePhase) * (LANE_WIDTH * 0.92);
      }

      const ox = o.mesh.position.x;
      const dx = Math.abs(this.playerX - ox);
      const dz = Math.abs(o.z);

      if (
        !o.passed &&
        !o.nearMissed &&
        o.z > 0.2 &&
        o.z < 1.5 &&
        dx > o.halfWidth + playerHalfW &&
        dx < o.halfWidth + playerHalfW + 1.5
      ) {
        o.nearMissed = true;
        this.score += Math.round(50 * this.multiplier);
        this.showJudgment('NEAR MISS');
      }

      if (!o.passed && o.z > 2.2) {
        o.passed = true;
        this.obstaclesDodged += 1;
      }

      if (
        this.invulnTimer <= 0 &&
        this.mode !== 'practice' &&
        dz < o.halfDepth + 0.42 &&
        dx < o.halfWidth + playerHalfW * 0.72 &&
        playerBottom < o.height - 0.14 &&
        playerTop > o.bottomY + 0.12
      ) {
        const shieldState = this.powerUps.get('shield');
        if (shieldState) {
          const recovery = 1.4 + (shieldState.level - 1) * 0.3;
          this.powerUps.delete('shield');
          this.invulnTimer = recovery;
          this.camShakeAmt = 0.42;
          this.audio.playShieldBreak();
          this.spawnBurst(this.playerX, this.playerY + 1.1, 0, '#38bdf8', 18);
          this.scene.remove(o.mesh);
          this.obstacles.splice(i, 1);
          continue;
        } else {
          this.triggerGameOver();
          return;
        }
      }

      if (o.z > DESPAWN_Z) {
        this.scene.remove(o.mesh);
        this.obstacles.splice(i, 1);
      }
    }

    // Collectibles & upgraded attraction radii
    const magState = this.powerUps.get('magnet');
    const starState = this.powerUps.get('stardust_trail');
    const pullRadius = magState
      ? 16 + (magState.level - 1) * 4
      : starState
        ? 12 + (starState.level - 1) * 4
        : 0;
    const coinMult =
      (this.powerUps.has('double_coins') ? 2 : 1) * (1 + this.character.coinBonus);

    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const c = this.collectibles[i];
      c.z += moveZ;
      c.mesh.position.z = c.z;
      c.phase += dt * 3.2;

      if (c.kind === 'beat_zone') {
        c.mesh.scale.setScalar(1 + audioFrame.beatPulse * 0.25);
      } else {
        c.mesh.rotation.y += dt * (c.kind === 'coin' ? 3.5 : 2.2);
        c.mesh.position.y = c.baseY + Math.sin(c.phase) * 0.16 + audioFrame.beatPulse * 0.08;
      }

      if (pullRadius > 0 && (c.kind === 'coin' || c.kind === 'note') && c.z > -pullRadius && c.z < 4) {
        c.mesh.position.x = THREE.MathUtils.damp(c.mesh.position.x, this.playerX, 13, dt);
        c.mesh.position.y = THREE.MathUtils.damp(c.mesh.position.y, this.playerY + 1.0, 13, dt);
        c.z = THREE.MathUtils.damp(c.z, 0, 13, dt);
        c.mesh.position.z = c.z;
      }

      const dx = Math.abs(c.mesh.position.x - this.playerX);
      const dy = Math.abs(c.mesh.position.y - (this.playerY + 0.9));
      const dz = Math.abs(c.z);
      const pickupRadius = c.kind === 'beat_zone' ? 1.45 : 1.15;

      if (dx < pickupRadius && dz < 1.25 && (c.kind === 'beat_zone' || dy < 1.45)) {
        if (c.kind === 'coin') {
          this.coinsRun += Math.max(1, Math.round(1 * coinMult));
          this.score += Math.round(18 * this.multiplier);
          this.audio.playCoin(this.streak);
          this.spawnBurst(c.mesh.position.x, c.mesh.position.y, 0, '#fbbf24', 5);
        } else if (c.kind === 'note') {
          this.notesRun += 1;
          this.streak += 1 + this.character.rhythmStreakBonus;
          this.maxStreak = Math.max(this.maxStreak, this.streak);
          this.score += Math.round(80 * this.multiplier);
          this.audio.playNote();
          this.spawnBurst(c.mesh.position.x, c.mesh.position.y, 0, this.env.accentSecondary, 9);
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
          this.powerUps.set(c.powerUpType, { remaining: dur, duration: dur, level: lv });
          this.audio.playPowerUp();
          this.spawnBurst(c.mesh.position.x, c.mesh.position.y, 0, meta.color, 14);
        } else if (c.kind === 'mystery') {
          this.boxesEarned += 1;
          this.audio.playMysteryReveal();
          this.showJudgment('GREAT');
          this.spawnBurst(c.mesh.position.x, c.mesh.position.y, 0, '#fde047', 22, 12);
        }

        this.scene.remove(c.mesh);
        this.collectibles.splice(i, 1);
        continue;
      }

      if (c.z > DESPAWN_Z) {
        this.scene.remove(c.mesh);
        this.collectibles.splice(i, 1);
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
      (audioFrame.section === 'drop' && !this.settings.reducedMotion ? 4.5 : 0) +
      audioFrame.beatPulse * (this.settings.reducedMotion ? 0 : 1.6);
    this.camFovCurrent = THREE.MathUtils.damp(this.camFovCurrent, targetFov, 6, dt);
    if (Math.abs(this.camera.fov - this.camFovCurrent) > 0.05) {
      this.camera.fov = this.camFovCurrent;
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.x =
      THREE.MathUtils.damp(this.camera.position.x, this.playerX * 0.72, 8.5, dt) + shakeX;
    this.camera.position.y =
      THREE.MathUtils.damp(this.camera.position.y, 4.9 + this.playerY * 0.35, 8, dt) + shakeY;
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, 9.6, 5, dt);

    _vec3.set(this.playerX * 0.55, 1.85 + this.playerY * 0.2, -16);
    this.camera.lookAt(_vec3);
    this.camera.rotation.z += this.camTilt;

    this.updateBeatVisuals(dt, audioFrame);
  }

  private updateBeatVisuals(
    dt: number,
    audioFrame: ReturnType<LahseAudioEngine['sampleFrame']>,
  ): void {
    const intensityScale = this.getRhythmIntensityScale();
    const flashGuard = this.settings.reducedFlashing ? 0.32 : 1.0;
    const pulse = audioFrame.beatPulse * intensityScale * flashGuard;
    const dropBonus = audioFrame.section === 'drop' ? 0.48 : 0;

    // Archways & rails
    for (const mat of this.beatArchMats) {
      mat.emissiveIntensity = 0.52 + pulse * 1.15 + dropBonus * flashGuard;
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

    // Horizon sun / moon / eclipse disc reacts to bass and shifts color on drops
    if (this.sunDisc) {
      const s = 1 + audioFrame.bass * 0.16 * intensityScale;
      this.sunDisc.scale.setScalar(s);
      _color.set(this.env.accentPrimary);
      if (audioFrame.section === 'drop') {
        _color.lerp(_colorAlt, 0.55 + pulse * 0.3);
      }
      (this.sunDisc.material as THREE.MeshBasicMaterial).color.copy(_color);
    }

    for (const m of this.playerRig.accentMats) {
      m.emissiveIntensity = 0.48 + pulse * 0.85;
    }
  }

  private triggerGameOver(): void {
    this.phase = 'gameover';
    this.camShakeAmt = 0.65;
    this.audio.playCrash();
    this.audio.pauseTrack();
    this.spawnBurst(this.playerX, this.playerY + 1.0, 0, '#f43f5e', 24);
    const finalScore = Math.round(this.score);
    if (finalScore > this.bestScore) {
      this.bestScore = finalScore;
      this.newBest = true;
    }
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

      this.renderer.render(this.scene, this.camera);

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
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.onContextRestored,
    );
    this.roadTex.dispose();
    this.skyTex.dispose();
    this.winTex.dispose();
    this.hazardTex.dispose();
    this.shadowTex.dispose();
    this.particleGeo.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

export function getCharacterById(id: string): CharacterConfig {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS.find((c) => c.id === 'kael') ?? CHARACTERS[0];
}
