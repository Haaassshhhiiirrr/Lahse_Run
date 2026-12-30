import * as THREE from 'three';
import { EnvironmentConfig } from './types';

export function createRoadTexture(
  env: EnvironmentConfig,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = env.roadBase;
  ctx.fillRect(0, 0, w, h);

  // World-specific surface texture details
  if (env.ambientType === 'vintage_europe') {
    // Classic cobblestone pattern
    for (let y = 0; y < h; y += 24) {
      const offset = (Math.floor(y / 24) % 2) * 20;
      for (let x = -20; x < w + 20; x += 40) {
        ctx.fillStyle = `rgba(255,240,210,${0.04 + Math.random() * 0.06})`;
        ctx.fillRect(x + offset + 2, y + 2, 36, 20);
      }
    }
  } else if (
    env.ambientType === 'lost_in_space' ||
    env.ambientType === 'cyberpunk_tokyo' ||
    env.ambientType === 'the_dreamscape'
  ) {
    // Luminous geometric energy grid
    ctx.strokeStyle = `${env.roadStripe}44`;
    ctx.lineWidth = 2;
    for (let y = 0; y < h; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  } else if (env.ambientType === 'the_abyss') {
    // Subtle aquatic ripple bands
    for (let y = 0; y < h; y += 36) {
      ctx.fillStyle = 'rgba(45, 212, 191, 0.07)';
      ctx.fillRect(0, y, w, 6);
    }
  } else if (env.ambientType === 'forgotten_forest') {
    // Mossy stone path flecks
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = `rgba(52, 211, 153, ${0.03 + Math.random() * 0.06})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 5, 5);
    }
  } else if (env.ambientType === 'midnight_carnival') {
    // Alternating midway diamond check strips along edges
    for (let y = 0; y < h; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? 'rgba(251,191,36,0.2)' : 'rgba(244,63,94,0.2)';
      ctx.fillRect(28, y, 16, 28);
      ctx.fillRect(w - 44, y, 16, 28);
    }
  } else {
    // Fine asphalt sheen grain
    for (let i = 0; i < 900; i++) {
      const a = 0.03 + Math.random() * 0.05;
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2 + Math.random() * 6);
    }
  }

  // Outer glowing edge strips
  ctx.fillStyle = env.roadEdge;
  ctx.fillRect(10, 0, 14, h);
  ctx.fillRect(w - 24, 0, 14, h);

  // Inner lane divider dashes (3 lanes)
  const lane1X = w / 3;
  const lane2X = (w / 3) * 2;
  ctx.fillStyle = env.roadStripe;
  for (let y = 12; y < h; y += 96) {
    ctx.fillRect(lane1X - 4, y, 8, 52);
    ctx.fillRect(lane2X - 4, y, 8, 52);
  }

  // Subtle rhythm chevron marks inside lanes
  ctx.strokeStyle = 'rgba(255,255,255,0.11)';
  ctx.lineWidth = 3;
  for (const cx of [w / 6, w / 2, (w * 5) / 6]) {
    ctx.beginPath();
    ctx.moveTo(cx - 28, h * 0.54);
    ctx.lineTo(cx, h * 0.45);
    ctx.lineTo(cx + 28, h * 0.54);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createSkyGradientTexture(
  env: EnvironmentConfig,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, env.skyTop);
  grad.addColorStop(0.55, env.skyBottom);
  grad.addColorStop(1, env.fogColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBuildingWindowTexture(
  accentA: string,
  accentB: string,
  baseHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  const cols = 6;
  const rows = 14;
  const cw = w / cols;
  const rh = h / rows;

  for (let r = 1; r < rows - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = Math.random();
      if (lit > 0.5) {
        ctx.fillStyle =
          lit > 0.87 ? accentB : lit > 0.69 ? accentA : 'rgba(226,232,240,0.45)';
        ctx.fillRect(c * cw + 4, r * rh + 4, cw - 8, rh - 8);
      } else {
        ctx.fillStyle = 'rgba(15,23,42,0.58)';
        ctx.fillRect(c * cw + 4, r * rh + 4, cw - 8, rh - 8);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48,
  );
  grad.addColorStop(0, 'rgba(0,0,0,0.62)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHazardStripeTexture(
  colorA: string,
  colorB: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = colorB;
  for (let i = -size; i < size * 2; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 16, 0);
    ctx.lineTo(i - size + 16, size);
    ctx.lineTo(i - size, size);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
