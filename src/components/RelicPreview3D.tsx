import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { CosmeticItem, RelicItem } from '../game/types';

function buildRelicGroup(relic: RelicItem): THREE.Group {
  const g = new THREE.Group();
  const isVoid = relic.setId === 'void';
  const primaryMat = new THREE.MeshStandardMaterial({
    color: relic.primaryColor,
    emissive: isVoid ? '#4c1d95' : '#e2e8f0',
    emissiveIntensity: isVoid ? 0.35 : 0.25,
    roughness: isVoid ? 0.28 : 0.16,
    metalness: 0.88,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: relic.accentColor,
    emissive: relic.accentColor,
    emissiveIntensity: isVoid ? 0.85 : 0.65,
    roughness: 0.18,
    metalness: 0.82,
  });

  switch (relic.modelKind) {
    case 'pendant': {
      // Teardrop silver & champagne-gold Starfall Pendant
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), accentMat);
      gem.scale.set(0.85, 1.35, 0.55);
      gem.position.y = -0.1;
      g.add(gem);
      const frame = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 8, 22), primaryMat);
      frame.scale.set(0.95, 1.32, 1);
      frame.position.y = -0.1;
      g.add(frame);
      const bail = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 8, 16), primaryMat);
      bail.position.y = 0.62;
      g.add(bail);
      break;
    }
    case 'lunar_crown': {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 8, 26), primaryMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = -0.18;
      g.add(band);
      const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.065, 8, 22, Math.PI * 1.45), accentMat);
      crescent.position.y = 0.26;
      crescent.rotation.z = Math.PI * 0.78;
      g.add(crescent);
      for (let i = -2; i <= 2; i++) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34 - Math.abs(i) * 0.06, 6), primaryMat);
        sp.position.set(i * 0.22, -0.02, 0.5);
        g.add(sp);
      }
      break;
    }
    case 'crystal': {
      for (const [ox, oy, rz, sc] of [
        [0, 0.05, 0, 1.0],
        [-0.3, -0.14, 0.36, 0.68],
        [0.32, -0.12, -0.34, 0.74],
      ] as const) {
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.36 * sc, 0), ox === 0 ? accentMat : primaryMat);
        shard.scale.set(0.68, 1.8, 0.68);
        shard.position.set(ox, oy, 0);
        shard.rotation.z = rz;
        g.add(shard);
      }
      break;
    }
    case 'feather': {
      const quill = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.015, 1.45, 8), primaryMat);
      quill.rotation.z = -0.38;
      g.add(quill);
      const plume = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), accentMat);
      plume.scale.set(0.45, 1.75, 0.14);
      plume.position.set(-0.08, 0.14, 0);
      plume.rotation.z = -0.38;
      g.add(plume);
      break;
    }
    case 'starlight': {
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), accentMat);
      g.add(core);
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62 - i * 0.06, 0.032, 8, 28), i === 0 ? primaryMat : accentMat);
        ring.rotation.x = i * 1.1;
        ring.rotation.y = i * 0.7;
        g.add(ring);
      }
      break;
    }
    case 'void_shard': {
      const blade = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), primaryMat);
      blade.scale.set(0.55, 1.85, 0.38);
      g.add(blade);
      const edge = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.028, 6, 4), accentMat);
      edge.scale.set(0.75, 1.38, 1);
      g.add(edge);
      break;
    }
    case 'shadow_crown': {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.075, 8, 20), primaryMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = -0.18;
      g.add(band);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, i % 2 === 0 ? 0.52 : 0.34, 4), i % 2 === 0 ? accentMat : primaryMat);
        spike.position.set(Math.sin(a) * 0.52, 0.06, Math.cos(a) * 0.52);
        g.add(spike);
      }
      break;
    }
    case 'eclipse_heart': {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.44, 18, 16), primaryMat);
      g.add(orb);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.06, 10, 30), accentMat);
      halo.rotation.x = 0.28;
      g.add(halo);
      break;
    }
    case 'phantom_sigil': {
      const outer = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.048, 6, 6), primaryMat);
      g.add(outer);
      const inner = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.04, 6, 3), accentMat);
      g.add(inner);
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), accentMat);
      g.add(core);
      break;
    }
    case 'eternal_darkness': {
      const blackHole = new THREE.Mesh(
        new THREE.SphereGeometry(0.38, 18, 16),
        new THREE.MeshBasicMaterial({ color: '#020617' }),
      );
      g.add(blackHole);
      const accretion = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.075, 8, 32), accentMat);
      accretion.rotation.x = Math.PI / 2.6;
      g.add(accretion);
      const innerGlow = new THREE.Mesh(
        new THREE.TorusGeometry(0.48, 0.032, 8, 28),
        new THREE.MeshBasicMaterial({ color: '#ef4444' }),
      );
      innerGlow.rotation.x = Math.PI / 2.6;
      g.add(innerGlow);
      break;
    }
  }

  // Orbiting ambient particles
  const pMat = new THREE.MeshBasicMaterial({ color: relic.accentColor });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const speck = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), pMat);
    speck.position.set(Math.cos(a) * 0.82, Math.sin(a * 2) * 0.34, Math.sin(a) * 0.82);
    g.add(speck);
  }
  return g;
}

function buildCoinRevealGroup(): THREE.Group {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#fbbf24',
    emissive: '#d97706',
    emissiveIntensity: 0.42,
    roughness: 0.16,
    metalness: 0.94,
  });
  for (let i = 0; i < 5; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 20), goldMat);
    c.position.set((i - 2) * 0.28, (i % 2) * 0.18 - 0.15, (i % 3 - 1) * 0.22);
    c.rotation.set(Math.PI / 2.4, i * 0.5, 0.2);
    g.add(c);
  }
  return g;
}

function buildCosmeticRevealGroup(item: CosmeticItem): THREE.Group {
  const g = new THREE.Group();
  const primaryMat = new THREE.MeshStandardMaterial({
    color: item.primaryColor,
    emissive: item.primaryColor,
    emissiveIntensity: 0.3,
    roughness: 0.24,
    metalness: 0.72,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: item.accentColor,
    emissive: item.accentColor,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });

  if (item.category === 'aura' || item.category === 'trail') {
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.06, 10, 28), primaryMat);
    r1.rotation.x = Math.PI / 2.6;
    g.add(r1);
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.04, 8, 22), accentMat);
    r2.rotation.y = Math.PI / 3;
    g.add(r2);
  } else if (item.category === 'head' || item.category === 'hair') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.08, 10, 22, Math.PI), primaryMat);
    band.position.y = 0.05;
    g.add(band);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), accentMat);
    gem.position.y = 0.42;
    g.add(gem);
  } else if (item.category === 'footwear') {
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.85), accentMat);
    sole.position.y = -0.22;
    g.add(sole);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.52), primaryMat);
    boot.position.set(0, 0.04, -0.14);
    g.add(boot);
  } else {
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.9, 10), primaryMat);
    g.add(torso);
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.05, 8, 20), accentMat);
    sash.rotation.x = Math.PI / 2.8;
    g.add(sash);
  }
  return g;
}

export function RelicPreview3D({
  relic,
  coinMode = false,
  cosmetic,
  compact = false,
}: {
  relic?: RelicItem;
  coinMode?: boolean;
  cosmetic?: CosmeticItem;
  compact?: boolean;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const width = el.clientWidth || (compact ? 140 : 220);
    const height = el.clientHeight || (compact ? 110 : 175);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 30);
    camera.position.set(0, 0.35, 3.1);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.HemisphereLight('#f8fafc', '#1e1b4b', 1.25));
    const key = new THREE.DirectionalLight('#ffffff', 2.2);
    key.position.set(2.5, 4, 3);
    scene.add(key);
    const rim = new THREE.DirectionalLight(
      relic?.accentColor ?? cosmetic?.accentColor ?? '#fde047',
      1.6,
    );
    rim.position.set(-2.5, 1.5, -2.5);
    scene.add(rim);

    const model = relic
      ? buildRelicGroup(relic)
      : cosmetic
        ? buildCosmeticRevealGroup(cosmetic)
        : coinMode
          ? buildCoinRevealGroup()
          : new THREE.Group();
    scene.add(model);

    let raf = 0;
    let last = performance.now();
    let t = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      model.rotation.y += dt * 1.15;
      model.position.y = Math.sin(t * 2.2) * 0.09;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      renderer.dispose();
    };
  }, [relic?.id, cosmetic?.id, coinMode, compact]);

  return (
    <div
      ref={hostRef}
      className={`w-full rounded-xl overflow-hidden bg-gradient-to-b from-white/[0.04] to-black/35 border border-white/10 ${
        compact ? 'h-[110px]' : 'h-[175px]'
      }`}
    />
  );
}
