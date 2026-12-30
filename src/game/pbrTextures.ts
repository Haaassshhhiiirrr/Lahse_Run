import * as THREE from 'three';
import { AmbientWorldType, GraphicsQuality } from './types';

export type SurfaceKind =
  | 'wet_asphalt'
  | 'stone'
  | 'marble'
  | 'wood'
  | 'sand_dirt'
  | 'metal'
  | 'facade'
  | 'candy'
  | 'obsidian'
  | 'skin'
  | 'fabric_weave'
  | 'fabric_silk'
  | 'fabric_velvet'
  | 'brushed_metal'
  | 'hair_strands';

export interface PbrMapSet {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  aoMap: THREE.CanvasTexture;
  metalnessMap?: THREE.CanvasTexture;
}

export interface WorldVisualProfile {
  roadSurface: SurfaceKind;
  groundSurface: SurfaceKind;
  obstacleSurface: SurfaceKind;
  buildingSurface: SurfaceKind;
  roadRepeat: [number, number];
  groundRepeat: [number, number];
  roadNormalScale: number;
  groundNormalScale: number;
  obstacleNormalScale: number;
  roadRoughness: number;
  roadMetalness: number;
  groundRoughness: number;
  groundMetalness: number;
  exposure: number;
  bloomStrength: number;
  bloomThreshold: number;
  bloomRadius: number;
  hasWaterPlane: boolean;
  waterTint: string;
  waterDeepColor: string;
  waterCausticColor: string;
  hazeColor: string;
  hazeOpacity: number;
  moteColor: string;
  moteAltColor: string;
  moteCount: number;
  moteSpeed: number;
  moteStyle: 'dust' | 'ember' | 'stardust' | 'bubble' | 'spore' | 'spark' | 'confetti';
  rimColor: string;
  rimStrength: number;
  fogScale: number;
}

const WORLD_PROFILES: Record<AmbientWorldType, WorldVisualProfile> = {
  neon_metropolis: {
    roadSurface: 'wet_asphalt',
    groundSurface: 'wet_asphalt',
    obstacleSurface: 'metal',
    buildingSurface: 'facade',
    roadRepeat: [2, 5],
    groundRepeat: [22, 22],
    roadNormalScale: 0.55,
    groundNormalScale: 0.45,
    obstacleNormalScale: 0.42,
    roadRoughness: 0.62,
    roadMetalness: 0.42,
    groundRoughness: 0.58,
    groundMetalness: 0.32,
    exposure: 1.04,
    bloomStrength: 0.3,
    bloomThreshold: 0.88,
    bloomRadius: 0.42,
    hasWaterPlane: false,
    waterTint: '#0ea5e9',
    waterDeepColor: '#050816',
    waterCausticColor: '#22d3ee',
    hazeColor: '#3b2478',
    hazeOpacity: 0.16,
    moteColor: '#22d3ee',
    moteAltColor: '#f472b6',
    moteCount: 110,
    moteSpeed: 0.85,
    moteStyle: 'spark',
    rimColor: '#38bdf8',
    rimStrength: 0.36,
    fogScale: 0.94,
  },
  candy_dreamland: {
    roadSurface: 'candy',
    groundSurface: 'candy',
    obstacleSurface: 'candy',
    buildingSurface: 'candy',
    roadRepeat: [2, 5],
    groundRepeat: [18, 18],
    roadNormalScale: 0.28,
    groundNormalScale: 0.22,
    obstacleNormalScale: 0.26,
    roadRoughness: 0.48,
    roadMetalness: 0.08,
    groundRoughness: 0.55,
    groundMetalness: 0.06,
    exposure: 1.0,
    bloomStrength: 0.16,
    bloomThreshold: 1.05,
    bloomRadius: 0.35,
    hasWaterPlane: false,
    waterTint: '#9333ea',
    waterDeepColor: '#5c2d16',
    waterCausticColor: '#fde047',
    hazeColor: '#fbcfe8',
    hazeOpacity: 0.12,
    moteColor: '#fde047',
    moteAltColor: '#f472b6',
    moteCount: 95,
    moteSpeed: 0.65,
    moteStyle: 'confetti',
    rimColor: '#fef08a',
    rimStrength: 0.22,
    fogScale: 0.92,
  },
  abandoned_world: {
    roadSurface: 'stone',
    groundSurface: 'sand_dirt',
    obstacleSurface: 'stone',
    buildingSurface: 'stone',
    roadRepeat: [2, 5],
    groundRepeat: [26, 26],
    roadNormalScale: 0.88,
    groundNormalScale: 0.92,
    obstacleNormalScale: 0.78,
    roadRoughness: 0.96,
    roadMetalness: 0.12,
    groundRoughness: 0.98,
    groundMetalness: 0.04,
    exposure: 1.02,
    bloomStrength: 0.14,
    bloomThreshold: 1.02,
    bloomRadius: 0.32,
    hasWaterPlane: false,
    waterTint: '#785a3d',
    waterDeepColor: '#292524',
    waterCausticColor: '#f59e0b',
    hazeColor: '#b0895c',
    hazeOpacity: 0.2,
    moteColor: '#e0be8a',
    moteAltColor: '#f59e0b',
    moteCount: 130,
    moteSpeed: 1.0,
    moteStyle: 'dust',
    rimColor: '#fbbf24',
    rimStrength: 0.26,
    fogScale: 1.02,
  },
  enchanted_forest: {
    roadSurface: 'wood',
    groundSurface: 'sand_dirt',
    obstacleSurface: 'wood',
    buildingSurface: 'stone',
    roadRepeat: [2, 5],
    groundRepeat: [24, 24],
    roadNormalScale: 0.76,
    groundNormalScale: 0.85,
    obstacleNormalScale: 0.68,
    roadRoughness: 0.88,
    roadMetalness: 0.06,
    groundRoughness: 0.94,
    groundMetalness: 0.04,
    exposure: 1.03,
    bloomStrength: 0.2,
    bloomThreshold: 0.95,
    bloomRadius: 0.4,
    hasWaterPlane: false,
    waterTint: '#0d9488',
    waterDeepColor: '#052e16',
    waterCausticColor: '#6ee7b7',
    hazeColor: '#6ee7b7',
    hazeOpacity: 0.15,
    moteColor: '#a7f3d0',
    moteAltColor: '#fde047',
    moteCount: 120,
    moteSpeed: 0.55,
    moteStyle: 'spore',
    rimColor: '#6ee7b7',
    rimStrength: 0.28,
    fogScale: 0.98,
  },
  ocean_depths: {
    roadSurface: 'stone',
    groundSurface: 'sand_dirt',
    obstacleSurface: 'stone',
    buildingSurface: 'stone',
    roadRepeat: [2, 5],
    groundRepeat: [20, 20],
    roadNormalScale: 0.64,
    groundNormalScale: 0.72,
    obstacleNormalScale: 0.62,
    roadRoughness: 0.46,
    roadMetalness: 0.28,
    groundRoughness: 0.64,
    groundMetalness: 0.16,
    exposure: 1.06,
    bloomStrength: 0.24,
    bloomThreshold: 0.92,
    bloomRadius: 0.44,
    hasWaterPlane: true,
    waterTint: '#0ea5e9',
    waterDeepColor: '#021526',
    waterCausticColor: '#5eead4',
    hazeColor: '#0e7490',
    hazeOpacity: 0.18,
    moteColor: '#7dd3fc',
    moteAltColor: '#5eead4',
    moteCount: 130,
    moteSpeed: 0.48,
    moteStyle: 'bubble',
    rimColor: '#5eead4',
    rimStrength: 0.36,
    fogScale: 0.95,
  },
  haunted_district: {
    roadSurface: 'stone',
    groundSurface: 'wet_asphalt',
    obstacleSurface: 'metal',
    buildingSurface: 'stone',
    roadRepeat: [2, 5],
    groundRepeat: [22, 22],
    roadNormalScale: 0.74,
    groundNormalScale: 0.68,
    obstacleNormalScale: 0.62,
    roadRoughness: 0.72,
    roadMetalness: 0.22,
    groundRoughness: 0.76,
    groundMetalness: 0.18,
    exposure: 1.06,
    bloomStrength: 0.22,
    bloomThreshold: 0.9,
    bloomRadius: 0.4,
    hasWaterPlane: false,
    waterTint: '#334155',
    waterDeepColor: '#09090b',
    waterCausticColor: '#fb923c',
    hazeColor: '#4c3858',
    hazeOpacity: 0.22,
    moteColor: '#fdba74',
    moteAltColor: '#c4b5fd',
    moteCount: 100,
    moteSpeed: 0.52,
    moteStyle: 'ember',
    rimColor: '#fb923c',
    rimStrength: 0.32,
    fogScale: 0.96,
  },
  celestial_gardens: {
    roadSurface: 'marble',
    groundSurface: 'marble',
    obstacleSurface: 'marble',
    buildingSurface: 'marble',
    roadRepeat: [2, 5],
    groundRepeat: [18, 18],
    roadNormalScale: 0.34,
    groundNormalScale: 0.28,
    obstacleNormalScale: 0.34,
    roadRoughness: 0.36,
    roadMetalness: 0.24,
    groundRoughness: 0.44,
    groundMetalness: 0.22,
    exposure: 1.03,
    bloomStrength: 0.24,
    bloomThreshold: 0.94,
    bloomRadius: 0.45,
    hasWaterPlane: true,
    waterTint: '#a78bfa',
    waterDeepColor: '#1e1b4b',
    waterCausticColor: '#f5d0fe',
    hazeColor: '#a78bfa',
    hazeOpacity: 0.14,
    moteColor: '#f5d0fe',
    moteAltColor: '#fde68a',
    moteCount: 130,
    moteSpeed: 0.42,
    moteStyle: 'stardust',
    rimColor: '#e9d5ff',
    rimStrength: 0.34,
    fogScale: 0.92,
  },
  royal_nocturne: {
    roadSurface: 'marble',
    groundSurface: 'stone',
    obstacleSurface: 'metal',
    buildingSurface: 'facade',
    roadRepeat: [2, 5],
    groundRepeat: [20, 20],
    roadNormalScale: 0.4,
    groundNormalScale: 0.52,
    obstacleNormalScale: 0.44,
    roadRoughness: 0.34,
    roadMetalness: 0.38,
    groundRoughness: 0.42,
    groundMetalness: 0.28,
    exposure: 1.04,
    bloomStrength: 0.24,
    bloomThreshold: 0.9,
    bloomRadius: 0.42,
    hasWaterPlane: true,
    waterTint: '#78350f',
    waterDeepColor: '#120d0a',
    waterCausticColor: '#fcd34d',
    hazeColor: '#92400e',
    hazeOpacity: 0.15,
    moteColor: '#fde68a',
    moteAltColor: '#f59e0b',
    moteCount: 105,
    moteSpeed: 0.48,
    moteStyle: 'stardust',
    rimColor: '#fcd34d',
    rimStrength: 0.32,
    fogScale: 0.94,
  },
  cosmic_frontier: {
    roadSurface: 'metal',
    groundSurface: 'obsidian',
    obstacleSurface: 'metal',
    buildingSurface: 'metal',
    roadRepeat: [2, 5],
    groundRepeat: [20, 20],
    roadNormalScale: 0.45,
    groundNormalScale: 0.48,
    obstacleNormalScale: 0.45,
    roadRoughness: 0.4,
    roadMetalness: 0.55,
    groundRoughness: 0.48,
    groundMetalness: 0.42,
    exposure: 1.06,
    bloomStrength: 0.28,
    bloomThreshold: 0.88,
    bloomRadius: 0.46,
    hasWaterPlane: false,
    waterTint: '#4f46e5',
    waterDeepColor: '#050214',
    waterCausticColor: '#67e8f9',
    hazeColor: '#4f46e5',
    hazeOpacity: 0.14,
    moteColor: '#e0e7ff',
    moteAltColor: '#38bdf8',
    moteCount: 140,
    moteSpeed: 0.62,
    moteStyle: 'stardust',
    rimColor: '#67e8f9',
    rimStrength: 0.38,
    fogScale: 0.9,
  },
  shadow_realm: {
    roadSurface: 'obsidian',
    groundSurface: 'stone',
    obstacleSurface: 'metal',
    buildingSurface: 'obsidian',
    roadRepeat: [2, 5],
    groundRepeat: [22, 22],
    roadNormalScale: 0.68,
    groundNormalScale: 0.72,
    obstacleNormalScale: 0.58,
    roadRoughness: 0.56,
    roadMetalness: 0.38,
    groundRoughness: 0.68,
    groundMetalness: 0.28,
    exposure: 1.05,
    bloomStrength: 0.22,
    bloomThreshold: 0.9,
    bloomRadius: 0.38,
    hasWaterPlane: false,
    waterTint: '#581c87',
    waterDeepColor: '#09090b',
    waterCausticColor: '#ef4444',
    hazeColor: '#581c87',
    hazeOpacity: 0.18,
    moteColor: '#c084fc',
    moteAltColor: '#ef4444',
    moteCount: 110,
    moteSpeed: 0.74,
    moteStyle: 'ember',
    rimColor: '#a855f7',
    rimStrength: 0.38,
    fogScale: 0.96,
  },
  stardust_eternity: {
    roadSurface: 'marble',
    groundSurface: 'marble',
    obstacleSurface: 'metal',
    buildingSurface: 'marble',
    roadRepeat: [2, 5],
    groundRepeat: [18, 18],
    roadNormalScale: 0.3,
    groundNormalScale: 0.25,
    obstacleNormalScale: 0.32,
    roadRoughness: 0.28,
    roadMetalness: 0.36,
    groundRoughness: 0.36,
    groundMetalness: 0.34,
    exposure: 1.05,
    bloomStrength: 0.3,
    bloomThreshold: 0.9,
    bloomRadius: 0.48,
    hasWaterPlane: true,
    waterTint: '#8b5cf6',
    waterDeepColor: '#120a2e',
    waterCausticColor: '#fde68a',
    hazeColor: '#c4b5fd',
    hazeOpacity: 0.16,
    moteColor: '#fef3c7',
    moteAltColor: '#f5d0fe',
    moteCount: 150,
    moteSpeed: 0.45,
    moteStyle: 'stardust',
    rimColor: '#fde68a',
    rimStrength: 0.4,
    fogScale: 0.88,
  },
  shadows_realm: {
    roadSurface: 'obsidian',
    groundSurface: 'obsidian',
    obstacleSurface: 'obsidian',
    buildingSurface: 'obsidian',
    roadRepeat: [2, 5],
    groundRepeat: [20, 20],
    roadNormalScale: 0.56,
    groundNormalScale: 0.52,
    obstacleNormalScale: 0.56,
    roadRoughness: 0.28,
    roadMetalness: 0.62,
    groundRoughness: 0.32,
    groundMetalness: 0.54,
    exposure: 1.08,
    bloomStrength: 0.28,
    bloomThreshold: 0.86,
    bloomRadius: 0.42,
    hasWaterPlane: true,
    waterTint: '#4c1d95',
    waterDeepColor: '#05020d',
    waterCausticColor: '#dc2626',
    hazeColor: '#3b0764',
    hazeOpacity: 0.2,
    moteColor: '#a855f7',
    moteAltColor: '#ef4444',
    moteCount: 120,
    moteSpeed: 0.78,
    moteStyle: 'ember',
    rimColor: '#dc2626',
    rimStrength: 0.42,
    fogScale: 0.94,
  },
};

export function getWorldVisualProfile(ambientType: AmbientWorldType): WorldVisualProfile {
  return WORLD_PROFILES[ambientType] ?? WORLD_PROFILES.neon_metropolis;
}

export function ensureUv2(geo: THREE.BufferGeometry): void {
  const uv = geo.getAttribute('uv');
  if (uv && !geo.getAttribute('uv2')) {
    geo.setAttribute('uv2', uv.clone());
  }
}

export function getQualityAnisotropy(maxAniso: number, quality: GraphicsQuality): number {
  if (quality === 'low') return 1;
  if (quality === 'medium') return Math.min(2, maxAniso);
  if (quality === 'high') return Math.min(4, maxAniso);
  return Math.min(8, maxAniso);
}

// Fast tileable hash & value noise (deterministic integer lattice)
function hash2i(ix: number, iy: number, period: number, seed: number): number {
  const wx = ((ix % period) + period) % period;
  const wy = ((iy % period) + period) % period;
  let n = wx * 374761393 + wy * 668265263 + seed * 1442695041;
  n = (n ^ (n >> 13)) * 1274126177;
  n = n ^ (n >> 16);
  return (n >>> 0) / 4294967296;
}

function tileableValueNoise(
  u: number,
  v: number,
  period: number,
  seed: number,
): number {
  const x = u * period;
  const y = v * period;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2i(ix, iy, period, seed);
  const b = hash2i(ix + 1, iy, period, seed);
  const c = hash2i(ix, iy + 1, period, seed);
  const d = hash2i(ix + 1, iy + 1, period, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function tileableFbm(
  u: number,
  v: number,
  basePeriod: number,
  octaves: number,
  seed: number,
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let period = basePeriod;
  for (let o = 0; o < octaves; o++) {
    sum += tileableValueNoise(u, v, period, seed + o * 17) * amp;
    norm += amp;
    amp *= 0.5;
    period *= 2;
  }
  return sum / norm;
}

function tileableCellular(u: number, v: number, cells: number, seed: number): number {
  const x = u * cells;
  const y = v * cells;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let min1 = 1e9;
  let min2 = 1e9;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const px = ix + dx + hash2i(ix + dx, iy + dy, cells, seed);
      const py = iy + dy + hash2i(ix + dx, iy + dy, cells, seed + 53);
      const dist = Math.hypot(px - x, py - y);
      if (dist < min1) {
        min2 = min1;
        min1 = dist;
      } else if (dist < min2) {
        min2 = dist;
      }
    }
  }
  return Math.min(1, min2 - min1);
}

function buildNormalFromHeight(
  height: Float32Array,
  size: number,
  strength: number,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (height[y * size + xp] - height[y * size + xm]) * strength;
      const dy = (height[yp * size + x] - height[ym * size + x]) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1;
      const len = Math.hypot(nx, ny, nz) || 1;
      const i = (y * size + x) * 4;
      data[i] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function buildGrayCanvas(values: Float32Array, size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;
  for (let i = 0; i < size * size; i++) {
    const v = Math.max(0, Math.min(255, Math.round(values[i] * 255)));
    const p = i * 4;
    data[p] = v;
    data[p + 1] = v;
    data[p + 2] = v;
    data[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function configureDataTexture(
  canvas: HTMLCanvasElement,
  aniso: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  // Data maps (normal/roughness/AO/metalness) MUST stay Linear (NoColorSpace)!
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

function generateSurfaceMaps(kind: SurfaceKind, aniso: number): PbrMapSet {
  const size = 256;
  const count = size * size;
  const height = new Float32Array(count);
  const rough = new Float32Array(count);
  const ao = new Float32Array(count);
  let metal: Float32Array | null = null;
  let normalStrength = 3.2;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;

      if (kind === 'wet_asphalt') {
        const grain = tileableFbm(u, v, 16, 4, 11);
        const fine = tileableValueNoise(u, v, 64, 19);
        const puddleField = tileableFbm(u, v, 4, 3, 29);
        const crack = tileableCellular(u, v, 6, 31);
        const crackMask = crack < 0.045 ? (0.045 - crack) / 0.045 : 0;
        const puddle = puddleField > 0.56 ? Math.min(1, (puddleField - 0.56) * 4.5) : 0;
        height[idx] = grain * 0.55 + fine * 0.25 - crackMask * 0.45 - puddle * 0.14;
        // Wet puddles are glossy (low roughness); dry asphalt is rough aggregate
        rough[idx] = Math.max(0.08, (0.72 + (grain - 0.5) * 0.24) * (1 - puddle * 0.88));
        ao[idx] = Math.max(0.45, 1.0 - crackMask * 0.45 - (1 - grain) * 0.14);
        normalStrength = 2.8;
      } else if (kind === 'stone') {
        const ridge = tileableFbm(u, v, 8, 4, 41);
        const cell = tileableCellular(u, v, 5, 47);
        const crackEdge = cell < 0.07 ? 1 - cell / 0.07 : 0;
        const micro = tileableValueNoise(u, v, 48, 53);
        height[idx] = ridge * 0.62 + micro * 0.2 - crackEdge * 0.6;
        rough[idx] = 0.68 + ridge * 0.22 + crackEdge * 0.1;
        ao[idx] = Math.max(0.35, 1.0 - crackEdge * 0.55 - (1 - ridge) * 0.22);
        normalStrength = 4.2;
      } else if (kind === 'marble') {
        const warp = tileableFbm(u, v, 4, 4, 61);
        const veinRaw = Math.sin((u * 3.0 + v * 2.0 + warp * 2.6) * Math.PI * 2);
        const vein = Math.pow(1 - Math.abs(veinRaw), 7.5);
        const fine = tileableFbm(u, v, 12, 2, 71);
        const tileX = Math.min(u * 4 - Math.floor(u * 4), 1 - (u * 4 - Math.floor(u * 4)));
        const tileY = Math.min(v * 4 - Math.floor(v * 4), 1 - (v * 4 - Math.floor(v * 4)));
        const grout = tileX < 0.025 || tileY < 0.025 ? 1 : 0;
        height[idx] = 0.72 + fine * 0.08 - vein * 0.1 - grout * 0.42;
        rough[idx] = 0.18 + vein * 0.2 + fine * 0.08 + grout * 0.52;
        ao[idx] = Math.max(0.45, 1.0 - grout * 0.48 - vein * 0.1);
        normalStrength = 2.4;
      } else if (kind === 'wood') {
        const plank = Math.floor(u * 6);
        const plankEdgeU = u * 6 - plank;
        const seam = plankEdgeU < 0.04 || plankEdgeU > 0.96 ? 1 : 0;
        const grain = Math.sin((u * 28 + tileableFbm(u * 2, v * 0.5, 4, 3, 83) * 3.2) * Math.PI);
        const ring = grain * 0.5 + 0.5;
        const knot = tileableFbm(u, v, 6, 2, 97);
        const crossJoint =
          Math.abs(((v + plank * 0.37) % 1) - 0.5) < 0.012 ? 1 : 0;
        height[idx] = ring * 0.28 + knot * 0.18 - seam * 0.55 - crossJoint * 0.35;
        rough[idx] = 0.64 + (1 - ring) * 0.24 + seam * 0.14;
        ao[idx] = Math.max(0.38, 1.0 - seam * 0.5 - crossJoint * 0.3 - (1 - ring) * 0.12);
        normalStrength = 3.5;
      } else if (kind === 'sand_dirt') {
        const dune = Math.sin((u * 3 + tileableFbm(u, v, 4, 3, 107) * 1.4) * Math.PI * 2) * 0.5 + 0.5;
        const grit = tileableFbm(u, v, 24, 3, 113);
        const speckle = tileableValueNoise(u, v, 64, 127);
        height[idx] = dune * 0.48 + grit * 0.34 + speckle * 0.18;
        rough[idx] = 0.78 + grit * 0.14 + speckle * 0.08;
        ao[idx] = 0.78 + dune * 0.16 + grit * 0.06;
        normalStrength = 3.4;
      } else if (kind === 'metal') {
        if (!metal) metal = new Float32Array(count);
        const brush = tileableValueNoise(u * 0.25, v, 32, 139);
        const scratch = tileableFbm(u, v, 16, 2, 149);
        const panelX = Math.min(u * 2 - Math.floor(u * 2), 1 - (u * 2 - Math.floor(u * 2)));
        const panelY = Math.min(v * 2 - Math.floor(v * 2), 1 - (v * 2 - Math.floor(v * 2)));
        const seam = panelX < 0.02 || panelY < 0.02 ? 1 : 0;
        const wear = scratch > 0.72 ? (scratch - 0.72) * 3.0 : 0;
        height[idx] = 0.65 + brush * 0.14 - seam * 0.48 - wear * 0.12;
        rough[idx] = 0.22 + brush * 0.2 + seam * 0.45 + wear * 0.26;
        metal[idx] = Math.max(0.25, 0.92 - seam * 0.45 - wear * 0.35);
        ao[idx] = Math.max(0.42, 1.0 - seam * 0.5 - wear * 0.08);
        normalStrength = 2.8;
      } else if (kind === 'facade') {
        if (!metal) metal = new Float32Array(count);
        const gx = u * 8 - Math.floor(u * 8);
        const gy = v * 12 - Math.floor(v * 12);
        const isGlass = gx > 0.14 && gx < 0.86 && gy > 0.2 && gy < 0.86;
        const concrete = tileableFbm(u, v, 16, 3, 163);
        height[idx] = isGlass ? 0.24 : 0.76 + concrete * 0.14;
        rough[idx] = isGlass ? 0.09 + concrete * 0.05 : 0.72 + concrete * 0.18;
        metal[idx] = isGlass ? 0.82 : 0.12;
        ao[idx] = isGlass ? 0.76 : 0.92 - (1 - concrete) * 0.12;
        normalStrength = 3.8;
      } else if (kind === 'candy') {
        const swirl = tileableFbm(u, v, 6, 3, 173);
        const gloss = tileableValueNoise(u, v, 32, 179);
        height[idx] = 0.6 + swirl * 0.2 + gloss * 0.06;
        rough[idx] = 0.24 + swirl * 0.22;
        ao[idx] = 0.84 + swirl * 0.14;
        normalStrength = 1.6;
      } else if (kind === 'skin') {
        // Subtle pores & fine micro-relief with restrained oiliness/roughness variation
        const pore = tileableCellular(u, v, 18, 223);
        const micro = tileableValueNoise(u, v, 64, 227);
        const sheenVar = tileableFbm(u, v, 6, 3, 229);
        const poreDip = pore < 0.14 ? (0.14 - pore) / 0.14 : 0;
        height[idx] = 0.72 + micro * 0.12 - poreDip * 0.22;
        rough[idx] = Math.max(0.32, Math.min(0.76, 0.48 + (sheenVar - 0.5) * 0.22 + poreDip * 0.14));
        ao[idx] = Math.max(0.78, 1.0 - poreDip * 0.18);
        normalStrength = 1.45;
      } else if (kind === 'fabric_weave') {
        // Fine criss-cross twill/canvas threads with micro-seam AO
        const warp = Math.sin(u * Math.PI * 2 * 36) * 0.5 + 0.5;
        const weft = Math.sin(v * Math.PI * 2 * 36) * 0.5 + 0.5;
        const checker = ((Math.floor(u * 36) + Math.floor(v * 36)) & 1) === 0;
        const thread = checker ? warp * 0.75 + weft * 0.25 : weft * 0.75 + warp * 0.25;
        const fold = tileableFbm(u, v, 6, 3, 233);
        height[idx] = 0.45 + thread * 0.36 + fold * 0.16;
        rough[idx] = Math.min(0.95, 0.72 + (1 - thread) * 0.18 + (fold - 0.5) * 0.1);
        ao[idx] = Math.max(0.58, 0.72 + thread * 0.28);
        normalStrength = 2.6;
      } else if (kind === 'fabric_silk') {
        // Tight diagonal satin/silk weave with smooth glossy sheen response
        const weave = Math.sin((u * 42 + v * 14) * Math.PI * 2) * 0.5 + 0.5;
        const ripple = tileableFbm(u, v, 5, 2, 239);
        height[idx] = 0.62 + weave * 0.16 + ripple * 0.14;
        rough[idx] = Math.max(0.18, 0.26 + (1 - weave) * 0.14 + (ripple - 0.5) * 0.1);
        ao[idx] = 0.86 + weave * 0.14;
        normalStrength = 1.5;
      } else if (kind === 'fabric_velvet') {
        // Plush microfiber velvet with soft matte grain
        const nap = tileableValueNoise(u, v, 48, 241);
        const macro = tileableFbm(u, v, 5, 3, 251);
        height[idx] = 0.5 + nap * 0.32 + macro * 0.18;
        rough[idx] = Math.min(0.98, 0.78 + nap * 0.16);
        ao[idx] = Math.max(0.65, 0.76 + macro * 0.24);
        normalStrength = 1.9;
      } else if (kind === 'brushed_metal') {
        // Fine directional brushed streaks + micro-scratches for rims/hoverboards/armor
        if (!metal) metal = new Float32Array(count);
        const streak = tileableFbm(u * 0.18, v * 1.4, 24, 3, 257);
        const fineBrush = tileableValueNoise(u * 0.1, v, 96, 263);
        const scratch = tileableCellular(u, v, 8, 269);
        const scratchLine = scratch < 0.025 ? 1 - scratch / 0.025 : 0;
        height[idx] = 0.68 + streak * 0.16 + fineBrush * 0.1 - scratchLine * 0.28;
        rough[idx] = Math.max(0.12, Math.min(0.68, 0.18 + streak * 0.2 + scratchLine * 0.32));
        metal[idx] = Math.max(0.55, 0.94 - scratchLine * 0.28);
        ao[idx] = Math.max(0.65, 1.0 - scratchLine * 0.28);
        normalStrength = 2.0;
      } else if (kind === 'hair_strands') {
        // Longitudinal flowing strand bundles for directional Kajiya-Kay hair shading
        const warp = tileableFbm(u * 0.5, v * 0.25, 4, 2, 271) * 0.12;
        const strandA = Math.sin((u + warp) * Math.PI * 2 * 28) * 0.5 + 0.5;
        const strandB = Math.sin((u - warp * 0.5) * Math.PI * 2 * 56) * 0.5 + 0.5;
        const bundle = tileableFbm(u * 2, v * 0.35, 6, 3, 277);
        height[idx] = strandA * 0.45 + strandB * 0.25 + bundle * 0.3;
        rough[idx] = Math.max(0.18, Math.min(0.68, 0.24 + (1 - strandA) * 0.24 + (1 - bundle) * 0.12));
        ao[idx] = Math.max(0.52, 0.65 + strandA * 0.35);
        normalStrength = 3.1;
      } else {
        // obsidian: razor-faceted volcanic glass with subtle violet/metallic fracture edges
        if (!metal) metal = new Float32Array(count);
        const cell = tileableCellular(u, v, 6, 191);
        const edge = cell < 0.06 ? 1 - cell / 0.06 : 0;
        const micro = tileableFbm(u, v, 12, 3, 197);
        height[idx] = 0.68 + cell * 0.24 - edge * 0.44 + micro * 0.1;
        rough[idx] = Math.max(0.08, 0.18 + micro * 0.18 + edge * 0.42);
        metal[idx] = Math.max(0.28, 0.78 - edge * 0.3);
        ao[idx] = Math.max(0.38, 1.0 - edge * 0.52);
        normalStrength = 3.6;
      }
    }
  }

  return {
    normalMap: configureDataTexture(buildNormalFromHeight(height, size, normalStrength), aniso),
    roughnessMap: configureDataTexture(buildGrayCanvas(rough, size), aniso),
    aoMap: configureDataTexture(buildGrayCanvas(ao, size), aniso),
    metalnessMap: metal ? configureDataTexture(buildGrayCanvas(metal, size), aniso) : undefined,
  };
}

export class PbrTextureLibrary {
  private cache = new Map<SurfaceKind, PbrMapSet>();
  private aniso: number;
  private disposed = false;

  constructor(maxAniso: number, quality: GraphicsQuality) {
    this.aniso = getQualityAnisotropy(maxAniso, quality);
  }

  public get(kind: SurfaceKind): PbrMapSet {
    const existing = this.cache.get(kind);
    if (existing) return existing;
    const created = generateSurfaceMaps(kind, this.aniso);
    this.cache.set(kind, created);
    return created;
  }

  public setQuality(maxAniso: number, quality: GraphicsQuality): void {
    const nextAniso = getQualityAnisotropy(maxAniso, quality);
    if (nextAniso === this.aniso) return;
    this.aniso = nextAniso;
    for (const set of this.cache.values()) {
      set.normalMap.anisotropy = nextAniso;
      set.roughnessMap.anisotropy = nextAniso;
      set.aoMap.anisotropy = nextAniso;
      set.normalMap.needsUpdate = true;
      set.roughnessMap.needsUpdate = true;
      set.aoMap.needsUpdate = true;
      if (set.metalnessMap) {
        set.metalnessMap.anisotropy = nextAniso;
        set.metalnessMap.needsUpdate = true;
      }
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const set of this.cache.values()) {
      set.normalMap.dispose();
      set.roughnessMap.dispose();
      set.aoMap.dispose();
      set.metalnessMap?.dispose();
    }
    this.cache.clear();
  }
}

/** Soft volumetric god-ray / haze curtain texture (alpha gradient, zero hard edges). */
export function createSoftHazeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 150, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(255,255,255,0.48)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.16)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Soft diagonal volumetric light-beam texture for atmospheric horizon depth. */
export function createLightShaftTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const hGrad = ctx.createLinearGradient(0, 0, 128, 0);
  hGrad.addColorStop(0, 'rgba(255,255,255,0)');
  hGrad.addColorStop(0.35, 'rgba(255,255,255,0.28)');
  hGrad.addColorStop(0.5, 'rgba(255,255,255,0.42)');
  hGrad.addColorStop(0.65, 'rgba(255,255,255,0.28)');
  hGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 128, 256);

  ctx.globalCompositeOperation = 'destination-in';
  const vGrad = ctx.createLinearGradient(0, 0, 0, 256);
  vGrad.addColorStop(0, 'rgba(255,255,255,0.92)');
  vGrad.addColorStop(0.65, 'rgba(255,255,255,0.25)');
  vGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 128, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Tileable soft water normal texture for animated ripples. */
export function createWaterNormalTexture(): THREE.CanvasTexture {
  const size = 256;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const w1 = tileableFbm(u, v, 6, 4, 211);
      const w2 = Math.sin((u * 4 + v * 2 + w1 * 0.8) * Math.PI * 2) * 0.5 + 0.5;
      const w3 = Math.cos((u * 2 - v * 5 + w1 * 0.6) * Math.PI * 2) * 0.5 + 0.5;
      height[y * size + x] = w1 * 0.52 + w2 * 0.24 + w3 * 0.24;
    }
  }
  return configureDataTexture(buildNormalFromHeight(height, size, 2.2), 2);
}
