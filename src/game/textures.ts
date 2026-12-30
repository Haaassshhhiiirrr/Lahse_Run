import * as THREE from 'three';
import { CharacterConfig, EnvironmentConfig } from './types';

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

  if (env.ambientType === 'royal_nocturne') {
    // Elegant marble tiles with subtle gold veins
    for (let y = 0; y < h; y += 64) {
      for (let x = 0; x < w; x += 64) {
        ctx.fillStyle = (x / 64 + y / 64) % 2 === 0 ? 'rgba(255,248,220,0.06)' : 'rgba(20,16,14,0.16)';
        ctx.fillRect(x + 2, y + 2, 60, 60);
      }
    }
    ctx.strokeStyle = 'rgba(251,191,36,0.22)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 16; i++) {
      ctx.beginPath();
      ctx.moveTo(Math.random() * w, Math.random() * h);
      ctx.lineTo(Math.random() * w, Math.random() * h);
      ctx.stroke();
    }
  } else if (env.ambientType === 'candy_dreamland') {
    // Pastel sprinkle-dusted candy lane
    const colors = ['#f472b6', '#38bdf8', '#fde047', '#a78bfa', '#34d399'];
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.save();
      ctx.translate(Math.random() * w, Math.random() * h);
      ctx.rotate(Math.random() * Math.PI);
      ctx.fillRect(-5, -2, 10, 4);
      ctx.restore();
    }
  } else if (env.ambientType === 'enchanted_forest') {
    // Rich wooden fantasy bridge planks
    ctx.strokeStyle = 'rgba(25,12,5,0.45)';
    ctx.lineWidth = 3;
    for (let y = 0; y < h; y += 28) {
      ctx.fillStyle = `rgba(120, 75, 35, ${0.08 + Math.random() * 0.12})`;
      ctx.fillRect(0, y, w, 26);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  } else if (env.ambientType === 'abandoned_world') {
    // Cracked post-apocalyptic asphalt with dry dust drifts and creeping moss
    ctx.strokeStyle = 'rgba(15,12,10,0.68)';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 22; i++) {
      const sx = Math.random() * w;
      const sy = Math.random() * h;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (Math.random() - 0.5) * 95, sy + (Math.random() - 0.5) * 95);
      ctx.stroke();
    }
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = 'rgba(214,164,108,0.12)';
      ctx.beginPath();
      ctx.ellipse(
        Math.random() * w,
        Math.random() * h,
        24 + Math.random() * 28,
        8 + Math.random() * 10,
        (Math.random() - 0.5) * 0.4,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = 'rgba(132,204,22,0.14)';
      ctx.beginPath();
      ctx.arc(Math.random() * w, Math.random() * h, 8 + Math.random() * 14, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (env.ambientType === 'cosmic_frontier') {
    // Deep orbital alloy runway with glowing circuit lanes & starlight speckles
    ctx.strokeStyle = 'rgba(96,165,250,0.22)';
    ctx.lineWidth = 2;
    for (let y = 0; y < h; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    for (let x = 32; x < w; x += 64) {
      ctx.strokeStyle = 'rgba(192,132,252,0.12)';
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let i = 0; i < 110; i++) {
      ctx.fillStyle =
        i % 3 === 0
          ? `rgba(192,132,252,${0.25 + Math.random() * 0.45})`
          : `rgba(255,255,255,${0.2 + Math.random() * 0.4})`;
      ctx.beginPath();
      ctx.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (env.ambientType === 'celestial_gardens') {
    // Soft moonlit lavender marble with delicate petal & silver inlays
    for (let y = 0; y < h; y += 85) {
      for (let x = 0; x < w; x += 85) {
        ctx.fillStyle =
          (Math.floor(x / 85) + Math.floor(y / 85)) % 2 === 0
            ? 'rgba(245,208,254,0.08)'
            : 'rgba(186,230,253,0.04)';
        ctx.fillRect(x + 2, y + 2, 81, 81);
      }
    }
    ctx.strokeStyle = 'rgba(253,230,138,0.22)';
    ctx.lineWidth = 1.6;
    for (let y = 42; y < h; y += 128) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(w * 0.5, y + 18, w, y);
      ctx.stroke();
    }
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(253,230,138,0.34)' : 'rgba(245,208,254,0.35)';
      ctx.beginPath();
      ctx.arc(Math.random() * w, Math.random() * h, 1.5 + Math.random() * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (env.ambientType === 'ocean_depths') {
    // Abyssal slate floor with turquoise caustic shimmer ribbons
    for (let y = 0; y < h; y += 36) {
      ctx.fillStyle = 'rgba(45,212,191,0.11)';
      ctx.fillRect(0, y, w, 6);
    }
    ctx.strokeStyle = 'rgba(56,189,248,0.16)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const sy = i * 44;
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.bezierCurveTo(w * 0.3, sy + 18, w * 0.7, sy - 18, w, sy);
      ctx.stroke();
    }
  } else if (env.ambientType === 'stardust_eternity') {
    // Pearlescent ivory-lavender glass bridge with champagne-gold marble veins & soft stardust shimmer
    const bridgeGrad = ctx.createLinearGradient(0, 0, w, 0);
    bridgeGrad.addColorStop(0, '#cfc2ea');
    bridgeGrad.addColorStop(0.5, '#f4f0ff');
    bridgeGrad.addColorStop(1, '#cfc2ea');
    ctx.fillStyle = bridgeGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle glass tile seams
    ctx.strokeStyle = 'rgba(139,124,184,0.22)';
    ctx.lineWidth = 2;
    for (let y = 0; y < h; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    // Delicate champagne-gold & rose-silver veins
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 14; i++) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(253,230,138,0.42)' : 'rgba(249,168,212,0.3)';
      ctx.beginPath();
      const sy = Math.random() * h;
      ctx.moveTo(0, sy);
      ctx.bezierCurveTo(w * 0.35, sy + (Math.random() - 0.5) * 44, w * 0.65, sy + (Math.random() - 0.5) * 44, w, sy + (Math.random() - 0.5) * 28);
      ctx.stroke();
    }
    // Luminous scattered stardust motes
    for (let i = 0; i < 95; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(253,230,138,0.55)' : 'rgba(255,255,255,0.68)';
      ctx.beginPath();
      ctx.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (env.ambientType === 'shadows_realm') {
    // Reflective black-glass obsidian pathway with glowing violet & crimson energy cracks
    const obsGrad = ctx.createLinearGradient(0, 0, w, 0);
    obsGrad.addColorStop(0, '#090714');
    obsGrad.addColorStop(0.5, '#131024');
    obsGrad.addColorStop(1, '#090714');
    ctx.fillStyle = obsGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle dark mirror tile grid
    for (let y = 0; y < h; y += 64) {
      ctx.fillStyle = (y / 64) % 2 === 0 ? 'rgba(147,51,234,0.035)' : 'rgba(255,255,255,0.02)';
      ctx.fillRect(0, y, w, 62);
      ctx.strokeStyle = 'rgba(148,163,184,0.14)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    // Glowing obsidian fissures (restrained violet & crimson energy)
    for (let i = 0; i < 16; i++) {
      const sx = Math.random() * w;
      const sy = Math.random() * h;
      const isCrimson = i % 4 === 0;
      ctx.strokeStyle = isCrimson ? 'rgba(220,38,38,0.34)' : 'rgba(168,85,247,0.36)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      const mx = sx + (Math.random() - 0.5) * 65;
      const my = sy + (Math.random() - 0.5) * 55;
      ctx.lineTo(mx, my);
      ctx.lineTo(mx + (Math.random() - 0.5) * 48, my + (Math.random() - 0.5) * 48);
      ctx.stroke();
    }
    // Silver specular dust reflecting the eclipsed sun
    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = `rgba(226,232,240,${0.03 + Math.random() * 0.05})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2 + Math.random() * 6);
    }
  } else if (env.ambientType === 'haunted_district') {
    // Damp Victorian cobblestone street with soft eerie fog wisps
    for (let row = 0; row < 16; row++) {
      const y = row * 32;
      const offset = row % 2 === 0 ? 0 : 24;
      for (let x = -24; x < w; x += 48) {
        const shade = 28 + Math.floor(Math.random() * 14);
        ctx.fillStyle = `rgba(${shade + 6},${shade},${shade + 12},0.55)`;
        ctx.fillRect(x + offset + 2, y + 2, 44, 28);
      }
    }
    // Mist patches drifting near edges
    for (let i = 0; i < 8; i++) {
      const mx = i % 2 === 0 ? Math.random() * 130 : w - Math.random() * 130;
      const my = Math.random() * h;
      const mg = ctx.createRadialGradient(mx, my, 4, mx, my, 70);
      mg.addColorStop(0, 'rgba(167,139,250,0.12)');
      mg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = mg;
      ctx.fillRect(mx - 70, my - 70, 140, 140);
    }
  } else if (env.ambientType === 'shadow_realm') {
    // Monolithic dark basalt plates with silver edge etchings
    for (let y = 0; y < h; y += 64) {
      ctx.fillStyle = (y / 64) % 2 === 0 ? 'rgba(226,232,240,0.03)' : 'rgba(0,0,0,0.16)';
      ctx.fillRect(0, y, w, 62);
      ctx.strokeStyle = 'rgba(203,213,225,0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    // Faint silver geometric rune diamond along centerline
    ctx.strokeStyle = 'rgba(226,232,240,0.12)';
    ctx.lineWidth = 2;
    for (let y = 64; y < h; y += 128) {
      ctx.beginPath();
      ctx.moveTo(w / 2, y - 24);
      ctx.lineTo(w / 2 + 24, y);
      ctx.lineTo(w / 2, y + 24);
      ctx.lineTo(w / 2 - 24, y);
      ctx.closePath();
      ctx.stroke();
    }
  } else {
    // Neon Metropolis: wet futuristic asphalt, micro-aggregate grain, subtle crosswalk bars & neon reflections
    for (let i = 0; i < 1600; i++) {
      const bright = Math.random() > 0.5;
      ctx.fillStyle = bright
        ? `rgba(255,255,255,${0.024 + Math.random() * 0.044})`
        : `rgba(0,0,0,${0.05 + Math.random() * 0.08})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2 + Math.random() * 5);
    }
    ctx.strokeStyle = 'rgba(15,23,42,0.42)';
    ctx.lineWidth = 2;
    for (let y = 0; y < h; y += 128) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(56,189,248,0.12)';
      ctx.beginPath();
      ctx.moveTo(0, y + 2);
      ctx.lineTo(w, y + 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(15,23,42,0.42)';
    }
    // Subtle urban crosswalk dashes at top band
    ctx.fillStyle = 'rgba(226,232,240,0.08)';
    for (let x = 44; x < w - 44; x += 36) {
      ctx.fillRect(x, 18, 18, 28);
    }
    const leftReflect = ctx.createLinearGradient(0, 0, w * 0.28, 0);
    leftReflect.addColorStop(0, `${env.accentPrimary}32`);
    leftReflect.addColorStop(0.55, `${env.accentSecondary}16`);
    leftReflect.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = leftReflect;
    ctx.fillRect(0, 0, w * 0.28, h);

    const rightReflect = ctx.createLinearGradient(w, 0, w * 0.72, 0);
    rightReflect.addColorStop(0, `${env.accentSecondary}32`);
    rightReflect.addColorStop(0.55, `${env.accentPrimary}16`);
    rightReflect.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rightReflect;
    ctx.fillRect(w * 0.72, 0, w * 0.28, h);

    for (let i = 0; i < 24; i++) {
      const sx = Math.random() < 0.5 ? 26 + Math.random() * 90 : w - 116 + Math.random() * 90;
      const sy = Math.random() * h;
      const sh = 42 + Math.random() * 96;
      const sg = ctx.createLinearGradient(sx, sy, sx, sy + sh);
      const col = i % 3 === 0 ? '244,114,182' : i % 2 === 0 ? '56,189,248' : '167,139,250';
      sg.addColorStop(0, `rgba(${col},0)`);
      sg.addColorStop(0.5, `rgba(${col},0.10)`);
      sg.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = sg;
      ctx.fillRect(sx, sy, 3 + Math.random() * 4, sh);
    }
  }

  // Outer edge glow shoulders + crisp solid strips
  const leftEdgeGlow = ctx.createLinearGradient(0, 0, 48, 0);
  leftEdgeGlow.addColorStop(0, `${env.roadEdge}66`);
  leftEdgeGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = leftEdgeGlow;
  ctx.fillRect(0, 0, 48, h);

  const rightEdgeGlow = ctx.createLinearGradient(w, 0, w - 48, 0);
  rightEdgeGlow.addColorStop(0, `${env.roadEdge}66`);
  rightEdgeGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rightEdgeGlow;
  ctx.fillRect(w - 48, 0, 48, h);

  ctx.fillStyle = env.roadEdge;
  ctx.fillRect(10, 0, 12, h);
  ctx.fillRect(w - 22, 0, 12, h);
  // Crisp thin inner white pinstripe
  ctx.fillStyle = 'rgba(255,255,255,0.48)';
  ctx.fillRect(30, 0, 3, h);
  ctx.fillRect(w - 33, 0, 3, h);

  // Inner 3-lane dividers with subtle soft halo
  const lane1X = w / 3;
  const lane2X = (w / 3) * 2;
  for (let y = 12; y < h; y += 96) {
    ctx.fillStyle = `${env.roadStripe}30`;
    ctx.fillRect(lane1X - 8, y - 3, 16, 62);
    ctx.fillRect(lane2X - 8, y - 3, 16, 62);
    ctx.fillStyle = env.roadStripe;
    ctx.fillRect(lane1X - 3.5, y, 7, 56);
    ctx.fillRect(lane2X - 3.5, y, 7, 56);
  }

  // Subtle rhythm chevrons
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const cx of [w / 6, w / 2, (w * 5) / 6]) {
    ctx.beginPath();
    ctx.moveTo(cx - 26, h * 0.54);
    ctx.lineTo(cx, h * 0.45);
    ctx.lineTo(cx + 26, h * 0.54);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates a painted, expressive stylized 3D face texture for each character.
 * Eliminates flat/mannequin faces with luminous eyes, irises, highlights,
 * brows, soft nose shading, blush, and sculpted lips.
 */
export function createCharacterFaceTexture(char: CharacterConfig): THREE.CanvasTexture {
  const s = 512;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;

  // Smooth skin base
  ctx.fillStyle = char.skinColor;
  ctx.fillRect(0, 0, s, s);

  const cx = s * 0.5;
  const eyeY = s * 0.47;
  const eyeOff = 72;
  const isFemale = char.gender === 'female';

  // Restrained facial color zones (warmer mid-face, subtle cooler jaw/brow shadow)
  const jawShade = ctx.createLinearGradient(0, s * 0.58, 0, s * 0.96);
  jawShade.addColorStop(0, 'rgba(38, 28, 36, 0)');
  jawShade.addColorStop(1, isFemale ? 'rgba(38, 28, 36, 0.14)' : 'rgba(32, 24, 30, 0.24)');
  ctx.fillStyle = jawShade;
  ctx.fillRect(0, s * 0.58, s, s * 0.38);

  // Subtle cheekbone blush & warm nose/ear translucency tint
  const blushAlpha = isFemale ? 0.2 : 0.07;
  for (const side of [-1, 1]) {
    const grad = ctx.createRadialGradient(
      cx + side * 92,
      eyeY + 52,
      4,
      cx + side * 92,
      eyeY + 52,
      54,
    );
    grad.addColorStop(0, `rgba(220, 108, 122, ${blushAlpha})`);
    grad.addColorStop(1, 'rgba(220, 108, 122, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx + side * 92 - 58, eyeY, 116, 116);

    // Subtle temple/brow contour shadow (stronger on masculine faces)
    const temple = ctx.createRadialGradient(
      cx + side * 124,
      eyeY - 26,
      8,
      cx + side * 124,
      eyeY - 26,
      56,
    );
    temple.addColorStop(0, isFemale ? 'rgba(40,30,36,0.06)' : 'rgba(40,30,36,0.14)');
    temple.addColorStop(1, 'rgba(40,30,36,0)');
    ctx.fillStyle = temple;
    ctx.fillRect(cx + side * 124 - 60, eyeY - 84, 120, 120);
  }

  // Controlled natural oiliness highlight across forehead, nose bridge & chin
  for (const [hx, hy, rx, ry, a] of [
    [cx, eyeY - 84, 54, 24, 0.1],
    [cx, eyeY + 34, 9, 44, 0.18],
    [cx, eyeY + 132, 20, 10, 0.08],
  ] as const) {
    const hg = ctx.createRadialGradient(hx, hy, 2, hx, hy, Math.max(rx, ry));
    hg.addColorStop(0, `rgba(255,248,242,${a})`);
    hg.addColorStop(1, 'rgba(255,248,242,0)');
    ctx.save();
    ctx.translate(hx, hy);
    ctx.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(rx, ry), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Very subtle micro-pore speckle kept restrained so skin never looks noisy
  ctx.fillStyle = 'rgba(72, 42, 34, 0.045)';
  let seed = char.id.charCodeAt(0) * 131 + char.id.length * 37;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 420; i++) {
    const px = cx + (rand() - 0.5) * 260;
    const py = eyeY - 90 + rand() * 230;
    ctx.fillRect(px, py, 1.5, 1.5);
  }

  // Subtle sculpted nose shadow, nostrils & bridge
  ctx.fillStyle = 'rgba(42, 22, 18, 0.16)';
  ctx.beginPath();
  ctx.ellipse(cx, eyeY + 68, isFemale ? 11 : 14, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(30, 14, 12, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cx - 7, eyeY + 69, 3.2, 1.8, -0.25, 0, Math.PI * 2);
  ctx.ellipse(cx + 7, eyeY + 69, 3.2, 1.8, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,248,242,0.22)';
  ctx.beginPath();
  ctx.ellipse(cx, eyeY + 48, isFemale ? 4.2 : 5.2, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Masculine subtle jaw shadow lines
  if (!isFemale) {
    ctx.strokeStyle = 'rgba(30, 22, 26, 0.12)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 98, eyeY + 76);
    ctx.quadraticCurveTo(cx - 72, eyeY + 132, cx - 22, eyeY + 148);
    ctx.moveTo(cx + 98, eyeY + 76);
    ctx.quadraticCurveTo(cx + 72, eyeY + 132, cx + 22, eyeY + 148);
    ctx.stroke();
  }

  // Expressive Eyes with Layered Iris Fibers, Limbal Ring & Dual Corneal Catchlights
  for (const side of [-1, 1]) {
    const ex = cx + side * eyeOff;

    // Eyebrow with subtle hair stroke layering
    ctx.strokeStyle = char.id === 'stardust' ? '#94a3b8' : char.hairColor;
    ctx.lineWidth = isFemale ? 5.5 : 8.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - 32, eyeY - (isFemale ? 42 : 40));
    ctx.quadraticCurveTo(ex + side * 4, eyeY - (isFemale ? 56 : 46), ex + 32, eyeY - 39);
    ctx.stroke();
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.6;
    for (let b = -24; b <= 24; b += 6) {
      ctx.beginPath();
      ctx.moveTo(ex + b, eyeY - (isFemale ? 46 : 43));
      ctx.lineTo(ex + b + side * 4, eyeY - (isFemale ? 52 : 50));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Subtle eyelid crease
    ctx.strokeStyle = 'rgba(46, 26, 22, 0.24)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(ex, eyeY + 4, isFemale ? 31 : 27, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();

    // Sclera with soft upper shadow under lashes
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, isFemale ? 30 : 26, isFemale ? 23 : 18.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = char.id === 'shadow' ? '#111827' : '#f4f6f9';
    ctx.fill();
    ctx.clip();

    // Iris preserving exact character eyeColor
    const irisR = isFemale ? 17.5 : 14.5;
    const irisGrad = ctx.createRadialGradient(ex, eyeY + 1, 3, ex, eyeY + 1, irisR);
    irisGrad.addColorStop(0, '#09090b');
    irisGrad.addColorStop(0.32, char.eyeColor);
    irisGrad.addColorStop(0.84, char.eyeColor);
    irisGrad.addColorStop(1, 'rgba(9, 10, 18, 0.85)');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(ex, eyeY + 1, irisR, 0, Math.PI * 2);
    ctx.fill();

    // Radial iris striations for luminous depth
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.2;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(ex + Math.cos(a) * 5, eyeY + 1 + Math.sin(a) * 5);
      ctx.lineTo(ex + Math.cos(a) * (irisR - 2), eyeY + 1 + Math.sin(a) * (irisR - 2));
      ctx.stroke();
    }

    // Crisp pupil
    if (char.id !== 'shadow') {
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(ex, eyeY + 1, isFemale ? 8.2 : 6.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Upper eyelid ambient occlusion shadow across sclera & iris
    const lidShadow = ctx.createLinearGradient(ex, eyeY - 22, ex, eyeY + 2);
    lidShadow.addColorStop(0, 'rgba(15, 18, 28, 0.42)');
    lidShadow.addColorStop(1, 'rgba(15, 18, 28, 0)');
    ctx.fillStyle = lidShadow;
    ctx.fillRect(ex - 32, eyeY - 24, 64, 28);

    // Dual corneal wetness catchlights
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.arc(ex - 6.2, eyeY - 5.2, isFemale ? 5.6 : 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.beginPath();
    ctx.arc(ex + 6.4, eyeY + 7.2, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Sculpted upper & subtle lower lash line
    ctx.strokeStyle = char.id === 'shadow' ? '#e2e8f0' : '#0f172a';
    ctx.lineWidth = isFemale ? 7.8 : 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(ex, eyeY + 4, isFemale ? 31 : 27, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.strokeStyle = isFemale ? 'rgba(15,23,42,0.34)' : 'rgba(15,23,42,0.16)';
    ctx.lineWidth = isFemale ? 2.4 : 1.5;
    ctx.beginPath();
    ctx.arc(ex, eyeY - 4, isFemale ? 28 : 24, Math.PI * 0.22, Math.PI * 0.78);
    ctx.stroke();
  }

  // Sculpted lips preserving character lipColor
  ctx.fillStyle = char.lipColor;
  if (isFemale) {
    // Defined Cupid's bow upper lip + softly shaded lower lip
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(cx - 24, eyeY + 110);
    ctx.quadraticCurveTo(cx - 10, eyeY + 101, cx, eyeY + 106);
    ctx.quadraticCurveTo(cx + 10, eyeY + 101, cx + 24, eyeY + 110);
    ctx.quadraticCurveTo(cx, eyeY + 123, cx - 24, eyeY + 110);
    ctx.fill();
    ctx.globalAlpha = 1;
    // Soft lip gloss specular
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, eyeY + 116, 10, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = char.lipColor;
  ctx.lineWidth = isFemale ? 4.8 : 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (char.id === 'shadow' || char.id === 'ashen') {
    ctx.moveTo(cx - 24, eyeY + 112);
    ctx.quadraticCurveTo(cx, eyeY + 110, cx + 24, eyeY + 112);
  } else {
    ctx.moveTo(cx - 25, eyeY + 109);
    ctx.quadraticCurveTo(cx, eyeY + (isFemale ? 118 : 115), cx + 25, eyeY + 109);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSkyGradientTexture(
  env: EnvironmentConfig,
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, env.skyTop);
  grad.addColorStop(0.46, env.skyBottom);
  grad.addColorStop(0.76, env.fogColor);
  grad.addColorStop(1, env.fogColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle atmospheric upper glow bands / nebula haze
  const haze = ctx.createRadialGradient(w * 0.5, h * 0.58, 24, w * 0.5, h * 0.58, w * 0.62);
  haze.addColorStop(0, `${env.accentPrimary}26`);
  haze.addColorStop(0.45, `${env.accentSecondary}14`);
  haze.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, w, h);

  // Delicate starfield on night / futuristic / celestial / cosmic worlds
  const starry =
    env.ambientType === 'neon_metropolis' ||
    env.ambientType === 'cosmic_frontier' ||
    env.ambientType === 'celestial_gardens' ||
    env.ambientType === 'stardust_eternity' ||
    env.ambientType === 'shadow_realm' ||
    env.ambientType === 'shadows_realm' ||
    env.ambientType === 'haunted_district' ||
    env.ambientType === 'royal_nocturne';
  if (starry) {
    const count = env.ambientType === 'stardust_eternity' ? 190 : 120;
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i < count; i++) {
      const sx = Math.random() * w;
      const sy = Math.random() * h * 0.56;
      const fade = 1 - sy / (h * 0.58);
      const r =
        env.ambientType === 'stardust_eternity' && Math.random() < 0.2
          ? 2.0
          : Math.random() < 0.14
            ? 1.55
            : 0.85;
      ctx.fillStyle =
        env.ambientType === 'stardust_eternity' && i % 5 === 0
          ? `rgba(253,230,138,${(0.32 + Math.random() * 0.6) * fade})`
          : `rgba(241,245,249,${(0.18 + Math.random() * 0.58) * fade})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
      if (env.ambientType === 'stardust_eternity' && pts.length < 18 && sy < h * 0.36) {
        pts.push({ x: sx, y: sy });
      }
    }
    // Delicate constellation threads across Stardust's Eternity sky
    if (env.ambientType === 'stardust_eternity' && pts.length >= 6) {
      ctx.strokeStyle = 'rgba(245,208,254,0.22)';
      ctx.lineWidth = 1;
      for (let i = 0; i < pts.length - 1; i++) {
        const d = Math.hypot(pts[i].x - pts[i + 1].x, pts[i].y - pts[i + 1].y);
        if (d < 130) {
          ctx.beginPath();
          ctx.moveTo(pts[i].x, pts[i].y);
          ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
          ctx.stroke();
        }
      }
    }
  }

  // Sweeping galaxy ribbon for Stardust's Eternity
  if (env.ambientType === 'stardust_eternity') {
    ctx.save();
    ctx.translate(w * 0.5, h * 0.3);
    ctx.rotate(-0.22);
    const gal = ctx.createRadialGradient(0, 0, 12, 0, 0, w * 0.55);
    gal.addColorStop(0, 'rgba(253,230,138,0.24)');
    gal.addColorStop(0.35, 'rgba(245,208,254,0.2)');
    gal.addColorStop(0.7, 'rgba(167,139,250,0.09)');
    gal.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.scale(1, 0.24);
    ctx.fillStyle = gal;
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Subtle distant storm glow for Shadow's Realm
  if (env.ambientType === 'shadows_realm') {
    const storm = ctx.createRadialGradient(w * 0.5, h * 0.48, 22, w * 0.5, h * 0.48, w * 0.48);
    storm.addColorStop(0, 'rgba(147,51,234,0.26)');
    storm.addColorStop(0.55, 'rgba(220,38,38,0.09)');
    storm.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = storm;
    ctx.fillRect(0, 0, w, h);
  }

  // Soft wispy atmospheric horizon clouds
  for (let i = 0; i < 18; i++) {
    const cx = Math.random() * w;
    const cy = h * (0.42 + Math.random() * 0.24);
    const rx = 55 + Math.random() * 110;
    const ry = 10 + Math.random() * 18;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const cg = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
    const cloudCol =
      env.ambientType === 'candy_dreamland' ||
      env.ambientType === 'celestial_gardens' ||
      env.ambientType === 'stardust_eternity'
        ? 'rgba(255,241,248,0.24)'
        : env.ambientType === 'shadows_realm'
          ? i % 3 === 0
            ? 'rgba(124,58,237,0.16)'
            : 'rgba(15,10,30,0.28)'
          : i % 2 === 0
            ? `${env.accentSecondary}1c`
            : 'rgba(226,232,240,0.09)';
    cg.addColorStop(0, cloudCol);
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSunHaloTexture(colorHex: string): THREE.CanvasTexture {
  const size = 256;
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
    size * 0.5,
  );
  grad.addColorStop(0, `${colorHex}cc`);
  grad.addColorStop(0.28, `${colorHex}66`);
  grad.addColorStop(0.6, `${colorHex}1e`);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBillboardTexture(
  accentA: string,
  accentB: string,
  variant: number,
): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#090b1a');
  bg.addColorStop(1, '#16132b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Outer sleek glowing frame
  ctx.strokeStyle = variant % 2 === 0 ? accentA : accentB;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  if (variant % 3 === 0) {
    // Sleek audio equalizer bars motif
    const bars = 14;
    const bw = (w - 48) / bars;
    for (let i = 0; i < bars; i++) {
      const bh = 18 + Math.abs(Math.sin(i * 0.65 + 0.4)) * 68;
      const g = ctx.createLinearGradient(0, h - 18, 0, h - 18 - bh);
      g.addColorStop(0, accentA);
      g.addColorStop(1, accentB);
      ctx.fillStyle = g;
      ctx.fillRect(26 + i * bw, h - 18 - bh, bw - 5, bh);
    }
  } else if (variant % 3 === 1) {
    // Futuristic cyber horizon circle & perspective lines
    ctx.fillStyle = `${accentB}33`;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.52, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accentA;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.52, 38, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const y = h * 0.54 + i * 9;
      ctx.strokeStyle = `${accentA}${Math.max(20, 99 - i * 12).toString(16)}`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(14, y);
      ctx.lineTo(w - 14, y);
      ctx.stroke();
    }
  } else {
    // Dual flowing neon soundwave ribbons
    for (const [col, shift] of [
      [accentA, 0],
      [accentB, 1.3],
    ] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let x = 16; x <= w - 16; x += 6) {
        const y = h * 0.5 + Math.sin(x * 0.045 + shift) * 24;
        if (x === 16) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  // Subtle horizontal scanlines for authentic hologram feel
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  for (let y = 0; y < h; y += 6) {
    ctx.fillRect(0, y, w, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBuildingWindowTexture(
  accentA: string,
  accentB: string,
  baseHex: string,
  maxAnisotropy: number,
  isNeonCity = false,
): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Rich shaded base wall
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  // Vertical glass sheen gradient across facade
  const sheen = ctx.createLinearGradient(0, 0, w, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0.08)');
  sheen.addColorStop(0.35, 'rgba(255,255,255,0.01)');
  sheen.addColorStop(0.65, 'rgba(255,255,255,0.06)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  const cols = 6;
  const rows = 18;
  const cw = w / cols;
  const rh = h / rows;

  const neonPalette = ['#38bdf8', '#c084fc', '#fef3c7', '#f472b6', '#e2e8f0'];

  for (let r = 1; r < rows - 1; r++) {
    // Architectural recessed floor spandrel line
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, r * rh, w, 5);

    // Occasional lit horizontal mechanical / sky-lobby floor band
    const isBandFloor = r === 6 || r === 12;
    if (isBandFloor) {
      ctx.fillStyle = isNeonCity ? 'rgba(56,189,248,0.2)' : `${accentA}33`;
      ctx.fillRect(8, r * rh + 9, w - 16, rh - 14);
      continue;
    }

    for (let c = 0; c < cols; c++) {
      const lit = Math.random();
      const wx = c * cw + 6;
      const wy = r * rh + 8;
      const ww = cw - 12;
      const wh = rh - 14;
      if (lit > 0.48) {
        if (isNeonCity) {
          const pick = neonPalette[Math.floor(Math.random() * neonPalette.length)];
          ctx.fillStyle = pick;
          ctx.globalAlpha = lit > 0.82 ? 0.92 : lit > 0.62 ? 0.65 : 0.4;
          ctx.fillRect(wx, wy, ww, wh);
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle =
            lit > 0.86 ? accentB : lit > 0.68 ? accentA : 'rgba(241,245,249,0.52)';
          ctx.fillRect(wx, wy, ww, wh);
        }
        // Subtle window mullion divider
        ctx.fillStyle = 'rgba(15,23,42,0.34)';
        ctx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
      } else {
        ctx.fillStyle = 'rgba(9,13,26,0.68)';
        ctx.fillRect(wx, wy, ww, wh);
        // Faint diagonal dark glass reflection
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ctx.fillRect(wx + 2, wy + 2, ww * 0.35, wh - 4);
      }
    }
  }

  // Lit lobby entrance strip at base
  ctx.fillStyle = isNeonCity ? 'rgba(56,189,248,0.36)' : `${accentA}44`;
  ctx.fillRect(10, h - rh + 6, w - 20, rh - 12);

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
    size * 0.06,
    size / 2,
    size / 2,
    size * 0.49,
  );
  grad.addColorStop(0, 'rgba(0,0,0,0.8)');
  grad.addColorStop(0.45, 'rgba(0,0,0,0.42)');
  grad.addColorStop(0.75, 'rgba(0,0,0,0.14)');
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

const _texCache = new Map<string, THREE.CanvasTexture>();

export function getHexGridTexture(colorHex = '#38bdf8'): THREE.CanvasTexture {
  const key = `hex:${colorHex}`;
  const cached = _texCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Subtle translucent icy tint
  ctx.fillStyle = 'rgba(186, 230, 253, 0.1)';
  ctx.fillRect(0, 0, size, size);

  const r = 24;
  const h = r * Math.sqrt(3);
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 2.6;
  ctx.globalAlpha = 0.86;

  for (let row = -1; row < size / h + 2; row++) {
    for (let col = -1; col < size / (r * 1.5) + 2; col++) {
      const cx = col * r * 1.5;
      const cy = row * h + (col % 2 === 0 ? 0 : h / 2);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI / 3) * i;
        const px = cx + r * Math.cos(ang);
        const py = cy + r * Math.sin(ang);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  _texCache.set(key, tex);
  return tex;
}

export function getMagnetPoleTexture(letter: 'N' | 'S', accentHex: string): THREE.CanvasTexture {
  const key = `pole:${letter}:${accentHex}`;
  const cached = _texCache.get(key);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, size - 12, size - 12);
  ctx.fillStyle = letter === 'N' ? '#38bdf8' : '#f87171';
  ctx.font = '900 76px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, size / 2, size / 2 + 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _texCache.set(key, tex);
  return tex;
}

export function getSymbolBadgeTexture(
  symbol: string,
  primaryHex: string,
  secondaryHex: string,
): THREE.CanvasTexture {
  const key = `sym:${symbol}:${primaryHex}:${secondaryHex}`;
  const cached = _texCache.get(key);
  if (cached) return cached;

  const size = 160;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const glow = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48,
  );
  glow.addColorStop(0, `${primaryHex}dd`);
  glow.addColorStop(0.5, `${secondaryHex}66`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  ctx.font = '900 92px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(15,23,42,0.75)';
  ctx.strokeText(symbol, size / 2, size / 2 + 6);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(symbol, size / 2, size / 2 + 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _texCache.set(key, tex);
  return tex;
}

export function getNoteGradientTexture(): THREE.CanvasTexture {
  const key = 'note:gradient';
  const cached = _texCache.get(key);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, size, size, 0);
  grad.addColorStop(0, '#22d3ee');
  grad.addColorStop(0.52, '#a855f7');
  grad.addColorStop(1, '#ec4899');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _texCache.set(key, tex);
  return tex;
}

