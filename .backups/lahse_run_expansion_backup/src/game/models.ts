import * as THREE from 'three';
import { CharacterConfig, EnvironmentConfig, PowerUpType } from './types';
import { POWERUP_META } from './catalog';

export interface PlayerRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  shieldMesh: THREE.Mesh;
  magnetRing: THREE.Mesh;
  shadowMesh: THREE.Mesh;
  orbitGroup: THREE.Group;
  flowingParts: THREE.Object3D[];
  accentMats: THREE.MeshStandardMaterial[];
}

export function buildPlayerRig(
  char: CharacterConfig,
  shadowTex: THREE.Texture,
): PlayerRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const flowingParts: THREE.Object3D[] = [];
  const orbitGroup = new THREE.Group();
  orbitGroup.position.y = 1.15;
  root.add(orbitGroup);

  const primaryMat = new THREE.MeshStandardMaterial({
    color: char.primaryColor,
    roughness: char.outfitStyle === 'shadow_cloak' ? 0.88 : 0.42,
    metalness: char.outfitStyle === 'star_armor' ? 0.55 : 0.14,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: char.secondaryColor,
    roughness: 0.72,
    metalness: 0.1,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: char.accentColor,
    emissive: char.accentColor,
    emissiveIntensity: char.isSuperLegendary ? 1.1 : 0.58,
    roughness: 0.24,
    metalness: 0.68,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: char.skinColor,
    roughness: 0.65,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: char.hairColor,
    roughness: char.id === 'stardust' ? 0.32 : 0.78,
    metalness: char.id === 'stardust' ? 0.28 : 0.05,
    emissive: char.id === 'stardust' ? '#94a3b8' : '#000000',
    emissiveIntensity: char.id === 'stardust' ? 0.22 : 0,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: char.shoeColor,
    emissive: char.shoeColor,
    emissiveIntensity: char.isSuperLegendary ? 0.65 : 0.32,
    roughness: 0.3,
    metalness: 0.35,
  });

  // Base torso scaled slightly by silhouette archetype
  const isSlim = char.gender === 'female';
  const torsoW = isSlim ? 0.58 : 0.7;
  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(torsoW, 0.76, 0.36),
    primaryMat,
  );
  torso.position.y = 1.18;
  torso.castShadow = true;
  body.add(torso);

  // Chest detail trim
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(torsoW * 0.34, 0.74, 0.39),
    secondaryMat,
  );
  stripe.position.y = 1.18;
  body.add(stripe);

  // Collar / Shoulder mantle variation per outfit
  if (
    char.outfitStyle === 'shadow_cloak' ||
    char.outfitStyle === 'gothic_mantle' ||
    char.outfitStyle === 'moon_cape'
  ) {
    const mantle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.62, 0.34, 8),
      secondaryMat,
    );
    mantle.position.y = 1.5;
    mantle.castShadow = true;
    body.add(mantle);
  } else if (char.outfitStyle === 'star_armor') {
    for (const sx of [-0.46, 0.46]) {
      const pauldron = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 10, 10),
        accentMat,
      );
      pauldron.position.set(sx, 1.52, 0);
      body.add(pauldron);
    }
  } else {
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.06, 8, 16),
      accentMat,
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.56;
    body.add(collar);
  }

  // Distinct flowing coat tails / celestial skirt / shadow cloak / explorer pack
  if (char.outfitStyle === 'celestial_gown') {
    const skirt = new THREE.Mesh(
      new THREE.ConeGeometry(0.62, 0.92, 10, 1, true),
      new THREE.MeshStandardMaterial({
        color: '#6366f1',
        emissive: '#a78bfa',
        emissiveIntensity: 0.32,
        roughness: 0.32,
        metalness: 0.38,
        side: THREE.DoubleSide,
      }),
    );
    skirt.position.set(0, 0.56, 0.04);
    body.add(skirt);
    flowingParts.push(skirt);

    // Shimmering champagne waist sash
    const sash = new THREE.Mesh(
      new THREE.TorusGeometry(0.33, 0.05, 8, 18),
      accentMat,
    );
    sash.rotation.x = Math.PI / 2;
    sash.position.y = 0.86;
    body.add(sash);

    // Trailing ribbon wings behind Stardust
    for (const sx of [-0.22, 0.22]) {
      const ribbon = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 1.15, 0.05),
        new THREE.MeshStandardMaterial({
          color: '#f5d0fe',
          emissive: '#e9d5ff',
          emissiveIntensity: 0.55,
          transparent: true,
          opacity: 0.88,
        }),
      );
      ribbon.position.set(sx, 0.78, 0.32);
      ribbon.rotation.x = 0.28;
      body.add(ribbon);
      flowingParts.push(ribbon);
    }
  } else if (
    char.outfitStyle === 'shadow_cloak' ||
    char.outfitStyle === 'long_coat' ||
    char.outfitStyle === 'vintage_trench' ||
    char.outfitStyle === 'moon_cape' ||
    char.outfitStyle === 'gothic_mantle'
  ) {
    const coat = new THREE.Mesh(
      new THREE.BoxGeometry(torsoW + 0.14, 0.96, 0.1),
      char.outfitStyle === 'shadow_cloak' ? primaryMat : primaryMat,
    );
    coat.position.set(0, 0.82, 0.25);
    coat.rotation.x = 0.22;
    coat.castShadow = true;
    body.add(coat);
    flowingParts.push(coat);

    if (char.outfitStyle === 'shadow_cloak') {
      // Torn layered smoky lower panels for Shadow
      for (const sx of [-0.26, 0, 0.26]) {
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.82, 0.07),
          secondaryMat,
        );
        panel.position.set(sx, 0.45, 0.34);
        panel.rotation.x = 0.3;
        body.add(panel);
        flowingParts.push(panel);
      }
    }
  } else if (char.outfitStyle === 'explorer_pack') {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.3), secondaryMat);
    pack.position.set(0, 1.24, 0.29);
    pack.castShadow = true;
    body.add(pack);
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.56, 10), accentMat);
    roll.rotation.z = Math.PI / 2;
    roll.position.set(0, 1.58, 0.32);
    body.add(roll);
  } else if (char.outfitStyle === 'stage_rig' || char.outfitStyle === 'cyber_suit') {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.48, 0.2), secondaryMat);
    pack.position.set(0, 1.24, 0.24);
    body.add(pack);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.06), accentMat);
    bar.position.set(0, 1.32, 0.36);
    body.add(bar);
  }

  // Belt
  const belt = new THREE.Mesh(
    new THREE.BoxGeometry(torsoW + 0.02, 0.12, 0.38),
    char.outfitStyle === 'shadow_cloak' ? accentMat : secondaryMat,
  );
  belt.position.y = 0.78;
  body.add(belt);

  // Head group
  const head = new THREE.Group();
  head.position.set(0, 1.82, 0);
  body.add(head);

  const skull = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 16, 14),
    char.id === 'shadow'
      ? new THREE.MeshStandardMaterial({ color: '#09090b', roughness: 0.9 })
      : skinMat,
  );
  skull.castShadow = true;
  head.add(skull);

  // Long flowing hair for Stardust / Elara / Seraphine / Nyra / Solene
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
    hairMat,
  );
  hair.position.set(0, 0.04, 0.02);
  head.add(hair);

  if (char.id === 'stardust' || char.id === 'elara' || char.id === 'seraphine') {
    const longHair = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, char.id === 'stardust' ? 0.95 : 0.68, 0.14),
      hairMat,
    );
    longHair.position.set(0, char.id === 'stardust' ? -0.36 : -0.22, 0.2);
    longHair.rotation.x = 0.18;
    head.add(longHair);
    flowingParts.push(longHair);
  }

  // Shadow's glowing silver eyes
  if (char.id === 'shadow') {
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#e2e8f0' });
    for (const sx of [-0.085, 0.085]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.024, 0.05), eyeMat);
      eye.position.set(sx, 0.02, -0.23);
      head.add(eye);
    }
  }

  // Distinct Headwear
  if (char.headwear === 'visor') {
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.22), accentMat);
    visor.position.set(0, 0.02, -0.17);
    head.add(visor);
  } else if (char.headwear === 'headset') {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.29, 0.035, 8, 18, Math.PI),
      accentMat,
    );
    band.position.y = 0.05;
    head.add(band);
    for (const sx of [-0.28, 0.28]) {
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12),
        secondaryMat,
      );
      cup.rotation.z = Math.PI / 2;
      cup.position.set(sx, 0.02, 0);
      head.add(cup);
    }
  } else if (char.headwear === 'shades') {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.08), secondaryMat);
    lens.position.set(0, 0.02, -0.24);
    head.add(lens);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.09), accentMat);
    rim.position.set(0, 0.07, -0.24);
    head.add(rim);
  } else if (char.headwear === 'halo') {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.03, 10, 24), accentMat);
    halo.rotation.x = Math.PI / 2 - 0.15;
    halo.position.set(0, 0.36, 0);
    head.add(halo);
  } else if (char.headwear === 'star_crown') {
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.028, 8, 24), accentMat);
    crown.rotation.x = Math.PI / 2 - 0.12;
    crown.position.set(0, 0.28, 0);
    head.add(crown);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), accentMat);
    star.position.set(0, 0.4, -0.22);
    head.add(star);
  } else if (char.headwear === 'crescent') {
    const moon = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.028, 8, 18, Math.PI * 1.35),
      accentMat,
    );
    moon.position.set(0, 0.38, -0.05);
    moon.rotation.z = 0.5;
    head.add(moon);
  } else if (char.headwear === 'hood') {
    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 14, 12),
      primaryMat,
    );
    hood.position.set(0, 0.05, 0.06);
    head.add(hood);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.26, 0.035, 8, 18),
      new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.8 }),
    );
    rim.position.set(0, 0.02, -0.14);
    head.add(rim);
  } else if (char.headwear === 'beret') {
    const hat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.24, 0.1, 14),
      secondaryMat,
    );
    hat.position.set(0.04, 0.28, 0);
    hat.rotation.z = -0.18;
    head.add(hat);
  } else if (char.headwear === 'horns') {
    for (const sx of [-0.19, 0.19]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.28, 6), accentMat);
      horn.position.set(sx, 0.32, -0.04);
      horn.rotation.z = sx > 0 ? -0.35 : 0.35;
      head.add(horn);
    }
  }

  // Super Legendary orbiting celestial stars (Stardust) or obsidian shards (Shadow)
  if (char.id === 'stardust') {
    const starMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
    const lavMat = new THREE.MeshBasicMaterial({ color: '#e9d5ff' });
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.095, 0),
        i % 2 === 0 ? starMat : lavMat,
      );
      orb.position.set(
        Math.cos(angle) * 0.95,
        Math.sin(angle * 2) * 0.32,
        Math.sin(angle) * 0.95,
      );
      orbitGroup.add(orb);
    }
  } else if (char.id === 'shadow') {
    const shardMat = new THREE.MeshStandardMaterial({
      color: '#18181b',
      emissive: '#94a3b8',
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.8,
    });
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 4), shardMat);
      shard.position.set(
        Math.cos(angle) * 0.92,
        Math.cos(angle * 2) * 0.28,
        Math.sin(angle) * 0.92,
      );
      shard.rotation.z = Math.PI;
      orbitGroup.add(shard);
    }
  }

  // Arms
  const makeArm = (side: number) => {
    const g = new THREE.Group();
    g.position.set(side * (torsoW / 2 + 0.12), 1.48, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.48, 0.2), primaryMat);
    upper.position.y = -0.24;
    upper.castShadow = true;
    g.add(upper);
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.22), accentMat);
    cuff.position.y = -0.46;
    g.add(cuff);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), skinMat);
    hand.position.y = -0.56;
    g.add(hand);
    return g;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  body.add(leftArm, rightArm);

  // Legs
  const makeLeg = (side: number) => {
    const g = new THREE.Group();
    g.position.set(side * (isSlim ? 0.16 : 0.19), 0.74, 0);
    const pant = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.56, 0.26), secondaryMat);
    pant.position.y = -0.28;
    pant.castShadow = true;
    g.add(pant);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.18, 0.4), shoeMat);
    shoe.position.set(0, -0.64, -0.06);
    shoe.castShadow = true;
    g.add(shoe);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.42), accentMat);
    sole.position.set(0, -0.71, -0.06);
    g.add(sole);
    return g;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  body.add(leftLeg, rightLeg);

  // Active Shield Pulse dome
  const shieldMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.18, 1),
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#38bdf8',
      emissiveIntensity: 0.48,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    }),
  );
  shieldMesh.position.y = 1.1;
  shieldMesh.visible = false;
  root.add(shieldMesh);

  // Active Magnet / Stardust ring
  const magnetRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.045, 8, 28),
    new THREE.MeshStandardMaterial({
      color: '#f43f5e',
      emissive: '#f43f5e',
      emissiveIntensity: 0.9,
      roughness: 0.2,
    }),
  );
  magnetRing.rotation.x = Math.PI / 2;
  magnetRing.position.y = 0.22;
  magnetRing.visible = false;
  root.add(magnetRing);

  // Ground contact shadow
  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.65, 1.65),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.03;
  root.add(shadowMesh);

  return {
    root,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    shieldMesh,
    magnetRing,
    shadowMesh,
    orbitGroup,
    flowingParts,
    accentMats: [accentMat, shoeMat],
  };
}

export function buildObstacleMesh(
  kind: 'low' | 'high' | 'full' | 'moving',
  env: EnvironmentConfig,
  hazardTex: THREE.Texture,
): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: env.obstacleTint,
    roughness: 0.58,
    metalness: 0.35,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    map: hazardTex,
    roughness: 0.45,
    metalness: 0.15,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: env.accentSecondary,
    emissive: env.accentSecondary,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    metalness: 0.5,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    roughness: 0.28,
    metalness: 0.82,
  });

  if (kind === 'low') {
    for (const sx of [-0.92, 0.92]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.0, 0.35), metalMat);
      leg.position.set(sx, 0.5, 0);
      leg.castShadow = true;
      g.add(leg);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.65), baseMat);
      foot.position.set(sx, 0.05, 0);
      g.add(foot);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), glowMat);
      beacon.position.set(sx, 1.06, 0);
      g.add(beacon);
    }
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.56, 0.24), stripeMat);
    board.position.set(0, 0.72, 0);
    board.castShadow = true;
    g.add(board);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 0.28), glowMat);
    bar.position.set(0, 1.0, 0);
    g.add(bar);
  } else if (kind === 'high') {
    for (const sx of [-1.18, 1.18]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.1, 0.36), baseMat);
      pylon.position.set(sx, 1.55, 0);
      pylon.castShadow = true;
      g.add(pylon);
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.42), glowMat);
      collar.position.set(sx, 2.7, 0);
      g.add(collar);
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.92, 0.38), stripeMat);
    header.position.set(0, 2.28, 0);
    header.castShadow = true;
    g.add(header);
    const laser = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8),
      glowMat,
    );
    laser.rotation.z = Math.PI / 2;
    laser.position.set(0, 1.55, 0);
    g.add(laser);
    const arrow = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 0.42), metalMat);
    arrow.position.set(0, 2.78, 0);
    g.add(arrow);
  } else if (kind === 'moving') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.05, 0.9), baseMat);
    hull.position.set(0, 1.05, 0);
    hull.castShadow = true;
    g.add(hull);
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.28, 0.96), stripeMat);
    bumper.position.set(0, 0.65, 0);
    g.add(bumper);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.95, 12), glowMat);
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 1.15, 0);
    g.add(core);
  } else {
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.1, 4.2),
      new THREE.MeshStandardMaterial({
        color: env.propPalette[0] ?? '#1e293b',
        roughness: 0.32,
        metalness: 0.6,
      }),
    );
    chassis.position.set(0, 0.85, 0);
    chassis.castShadow = true;
    g.add(chassis);
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.96, 1.05, 2.7),
      new THREE.MeshStandardMaterial({
        color: env.accentPrimary,
        roughness: 0.28,
        metalness: 0.45,
      }),
    );
    cabin.position.set(0, 1.85, 0.25);
    cabin.castShadow = true;
    g.add(cabin);
    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(1.86, 0.72, 2.76),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.08, metalness: 0.92 }),
    );
    windshield.position.set(0, 1.85, 0.25);
    g.add(windshield);
    const headMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#fef08a',
      emissiveIntensity: 1.4,
    });
    for (const sx of [-0.72, 0.72]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.1), headMat);
      lamp.position.set(sx, 0.95, 2.11);
      g.add(lamp);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.1), glowMat);
      tail.position.set(sx, 0.95, -2.11);
      g.add(tail);
    }
    const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.24, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: '#09090b', roughness: 0.85 });
    for (const sx of [-1.06, 1.06]) {
      for (const sz of [-1.35, 1.35]) {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.position.set(sx, 0.38, sz);
        g.add(w);
      }
    }
  }
  return g;
}

export function buildCoinMesh(): THREE.Group {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#fbbf24',
    emissive: '#d97706',
    emissiveIntensity: 0.38,
    roughness: 0.22,
    metalness: 0.92,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#f59e0b',
    emissiveIntensity: 0.25,
    roughness: 0.16,
    metalness: 0.96,
  });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16), goldMat);
  disc.rotation.x = Math.PI / 2;
  g.add(disc);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 8, 18), rimMat);
  g.add(ring);
  const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), rimMat);
  g.add(emblem);
  return g;
}

export function buildNoteMesh(colorHex: string): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.85,
    roughness: 0.18,
    metalness: 0.65,
  });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), mat);
  head.scale.set(1.25, 0.88, 0.72);
  head.position.set(-0.08, -0.2, 0);
  head.rotation.z = 0.25;
  g.add(head);
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.78, 0.1), mat);
  stem.position.set(0.14, 0.16, 0);
  g.add(stem);
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.1), mat);
  flag.position.set(0.28, 0.46, 0);
  flag.rotation.z = -0.35;
  g.add(flag);
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.54, 0.03, 6, 18),
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.65 }),
  );
  g.add(halo);
  return g;
}

export function buildPowerUpMesh(type: PowerUpType): THREE.Group {
  const meta = POWERUP_META[type];
  const g = new THREE.Group();
  const coreMat = new THREE.MeshStandardMaterial({
    color: meta.color,
    emissive: meta.color,
    emissiveIntensity: 0.95,
    roughness: 0.18,
    metalness: 0.65,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    emissive: meta.color,
    emissiveIntensity: 0.4,
    roughness: 0.25,
    metalness: 0.8,
  });
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), coreMat);
  g.add(core);
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.045, 8, 22), frameMat);
  g.add(ring1);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.045, 8, 22), coreMat);
  ring2.rotation.x = Math.PI / 2;
  g.add(ring2);
  return g;
}

export function buildMysteryBoxMesh(): THREE.Group {
  const g = new THREE.Group();
  const boxMat = new THREE.MeshStandardMaterial({
    color: '#7c3aed',
    emissive: '#9333ea',
    emissiveIntensity: 0.78,
    roughness: 0.24,
    metalness: 0.58,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#fde047',
    emissive: '#f59e0b',
    emissiveIntensity: 0.95,
    roughness: 0.16,
    metalness: 0.94,
  });
  const cube = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.92), boxMat);
  cube.castShadow = true;
  g.add(cube);
  const ribbonX = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.98, 0.18), goldMat);
  const ribbonZ = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.98, 0.98), goldMat);
  g.add(ribbonX, ribbonZ);
  const bow = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), goldMat);
  bow.position.y = 0.68;
  g.add(bow);
  // Extra halo beacon so the rare single mystery box feels unmistakable!
  const aura = new THREE.Mesh(
    new THREE.TorusGeometry(1.05, 0.055, 8, 28),
    new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.85 }),
  );
  aura.rotation.x = Math.PI / 2;
  g.add(aura);
  return g;
}

export function buildSideProp(
  env: EnvironmentConfig,
  winTex: THREE.Texture,
  side: number,
  index: number,
): {
  group: THREE.Group;
  reactiveMats: THREE.MeshStandardMaterial[];
  dance: boolean;
  shakeKind: 'building' | 'tree' | 'float' | 'lamp' | 'wheel' | 'spire';
} {
  const g = new THREE.Group();
  const reactiveMats: THREE.MeshStandardMaterial[] = [];
  let dance = true;
  let shakeKind: 'building' | 'tree' | 'float' | 'lamp' | 'wheel' | 'spire' = 'building';

  const glowColor = index % 2 === 0 ? env.accentPrimary : env.accentSecondary;

  if (env.ambientType === 'neon_district' || env.ambientType === 'cyberpunk_tokyo') {
    const h = 9 + ((index * 7) % 16);
    const w = 4.2 + ((index * 3) % 3);
    const bMat = new THREE.MeshStandardMaterial({
      map: winTex,
      roughness: 0.42,
      metalness: 0.42,
      emissive: new THREE.Color(glowColor),
      emissiveMap: winTex,
      emissiveIntensity: env.ambientType === 'cyberpunk_tokyo' ? 0.72 : 0.55,
    });
    const bldg = new THREE.Mesh(new THREE.BoxGeometry(w, h, 4.4), bMat);
    bldg.position.y = h / 2;
    g.add(bldg);
    reactiveMats.push(bMat);

    const trimMat = new THREE.MeshStandardMaterial({
      color: glowColor,
      emissive: glowColor,
      emissiveIntensity: 1.05,
    });
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.32, 4.7), trimMat);
    roofTrim.position.y = h + 0.16;
    g.add(roofTrim);
    reactiveMats.push(trimMat);

    if (env.ambientType === 'cyberpunk_tokyo') {
      // Towering vertical holographic sign blade
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.26, 4.8, 1.5), trimMat);
      sign.position.set(-side * (w / 2 + 0.65), h * 0.55, 1.2);
      g.add(sign);
    }
    shakeKind = 'building';
  } else if (env.ambientType === 'forgotten_forest') {
    // Dark twisted pine/dead tree + eerie glowing eyes in the distance
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.52, 6.2, 6),
      new THREE.MeshStandardMaterial({ color: '#1c1917', roughness: 0.92 }),
    );
    trunk.position.y = 3.1;
    trunk.rotation.z = side * 0.08;
    g.add(trunk);
    const foliageMat = new THREE.MeshStandardMaterial({
      color: '#102924',
      roughness: 0.9,
    });
    for (let t = 0; t < 3; t++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(2.2 - t * 0.45, 2.8, 6),
        foliageMat,
      );
      cone.position.y = 4.6 + t * 1.4;
      g.add(cone);
    }
    if (index % 2 === 0) {
      const eyeMat = new THREE.MeshStandardMaterial({
        color: '#6ee7b7',
        emissive: '#34d399',
        emissiveIntensity: 1.4,
      });
      for (const ex of [-0.22, 0.22]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), eyeMat);
        eye.position.set(-side * 1.6 + ex, 1.6, 0.8);
        g.add(eye);
      }
      reactiveMats.push(eyeMat);
    }
    shakeKind = 'tree';
  } else if (env.ambientType === 'midnight_carnival') {
    if (index % 3 === 0) {
      // Giant haunted Ferris Wheel silhouette
      const wheelMat = new THREE.MeshStandardMaterial({
        color: glowColor,
        emissive: glowColor,
        emissiveIntensity: 0.85,
      });
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.22, 8, 24), wheelMat);
      wheel.position.set(-side * 1.2, 6.2, 0);
      wheel.rotation.y = Math.PI / 2;
      g.add(wheel);
      const stand = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 6.5, 1.6),
        new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.7 }),
      );
      stand.position.set(-side * 1.2, 3.25, 0);
      g.add(stand);
      reactiveMats.push(wheelMat);
      shakeKind = 'wheel';
    } else {
      // Striped carnival tent booth
      const tent = new THREE.Mesh(
        new THREE.ConeGeometry(2.6, 3.6, 8),
        new THREE.MeshStandardMaterial({
          color: index % 2 === 0 ? '#9f1239' : '#78350f',
          roughness: 0.65,
        }),
      );
      tent.position.y = 4.2;
      g.add(tent);
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(2.2, 2.3, 2.6, 8),
        new THREE.MeshStandardMaterial({ color: '#1f1224', roughness: 0.7 }),
      );
      base.position.y = 1.3;
      g.add(base);
      const bulbMat = new THREE.MeshStandardMaterial({
        color: '#fde047',
        emissive: '#fbbf24',
        emissiveIntensity: 1.2,
      });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), bulbMat);
      bulb.position.set(-side * 2.0, 2.8, 0);
      g.add(bulb);
      reactiveMats.push(bulbMat);
      shakeKind = 'lamp';
    }
  } else if (env.ambientType === 'celestial_garden') {
    // Floating crystal island + luminous flower blossom
    const island = new THREE.Mesh(
      new THREE.ConeGeometry(2.4, 2.2, 7),
      new THREE.MeshStandardMaterial({ color: '#312e81', roughness: 0.6 }),
    );
    island.rotation.x = Math.PI;
    island.position.y = 3.2;
    g.add(island);
    const petalMat = new THREE.MeshStandardMaterial({
      color: glowColor,
      emissive: glowColor,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });
    const blossom = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 0), petalMat);
    blossom.position.y = 5.1;
    g.add(blossom);
    reactiveMats.push(petalMat);
    shakeKind = 'float';
  } else if (env.ambientType === 'the_abyss') {
    // Deep ocean ruins pillar + swaying bioluminescent kelp orb
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.9, 7.2, 7),
      new THREE.MeshStandardMaterial({ color: '#0f2f3f', roughness: 0.82 }),
    );
    pillar.position.y = 3.6;
    g.add(pillar);
    const orbMat = new THREE.MeshStandardMaterial({
      color: glowColor,
      emissive: glowColor,
      emissiveIntensity: 1.15,
      transparent: true,
      opacity: 0.85,
    });
    const jelly = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 10), orbMat);
    jelly.position.set(-side * 1.4, 5.4, 0.8);
    g.add(jelly);
    reactiveMats.push(orbMat);
    shakeKind = 'float';
  } else if (env.ambientType === 'vintage_europe') {
    // Classic mansard facade + warm golden street lamp
    const facade = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 10.2, 4.2),
      new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.72 }),
    );
    facade.position.y = 5.1;
    g.add(facade);
    const lampPost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.14, 4.8, 8),
      new THREE.MeshStandardMaterial({ color: '#1c1917', metalness: 0.7, roughness: 0.35 }),
    );
    lampPost.position.set(-side * 2.8, 2.4, 0);
    g.add(lampPost);
    const globeMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#f59e0b',
      emissiveIntensity: 1.25,
    });
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), globeMat);
    globe.position.set(-side * 2.8, 4.95, 0);
    g.add(globe);
    reactiveMats.push(globeMat);
    shakeKind = 'lamp';
  } else if (env.ambientType === 'lost_in_space') {
    // Floating ringed planet or asteroid crystal
    const bodyMat = new THREE.MeshStandardMaterial({
      color: glowColor,
      emissive: glowColor,
      emissiveIntensity: 0.45,
      roughness: 0.38,
      metalness: 0.35,
    });
    const planet = new THREE.Mesh(new THREE.SphereGeometry(1.8 + (index % 3) * 0.5, 16, 14), bodyMat);
    planet.position.set(0, 6.2 + (index % 2) * 2.2, 0);
    g.add(planet);
    if (index % 2 === 0) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.9, 0.14, 6, 28),
        new THREE.MeshStandardMaterial({
          color: env.accentSecondary,
          emissive: env.accentSecondary,
          emissiveIntensity: 0.75,
        }),
      );
      ring.position.copy(planet.position);
      ring.rotation.x = Math.PI / 2.4;
      g.add(ring);
    }
    reactiveMats.push(bodyMat);
    shakeKind = 'float';
  } else if (env.ambientType === 'the_dreamscape') {
    // Surreal floating geometric prism & inverted monolith
    const prismMat = new THREE.MeshStandardMaterial({
      color: glowColor,
      emissive: glowColor,
      emissiveIntensity: 0.72,
      roughness: 0.18,
      metalness: 0.65,
    });
    const oct = new THREE.Mesh(new THREE.OctahedronGeometry(1.9, 0), prismMat);
    oct.position.y = 5.4;
    g.add(oct);
    const torus = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.16, 8, 6), prismMat);
    torus.position.y = 5.4;
    g.add(torus);
    reactiveMats.push(prismMat);
    shakeKind = 'float';
  } else {
    // Eternal Night — Gothic cathedral spire + crimson ember brazier
    const stone = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.78 });
    const tower = new THREE.Mesh(new THREE.BoxGeometry(3.2, 11.5, 3.2), stone);
    tower.position.y = 5.75;
    g.add(tower);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(2.1, 6.2, 4), stone);
    spire.position.y = 14.5;
    spire.rotation.y = Math.PI / 4;
    g.add(spire);
    const emberMat = new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#ef4444',
      emissiveIntensity: 1.35,
    });
    const rose = new THREE.Mesh(new THREE.CircleGeometry(0.95, 16), emberMat);
    rose.position.set(-side * 1.63, 7.8, 0);
    rose.rotation.y = -side * (Math.PI / 2);
    g.add(rose);
    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), emberMat);
    flame.position.set(-side * 2.5, 2.2, 0.5);
    g.add(flame);
    reactiveMats.push(emberMat);
    shakeKind = 'spire';
  }

  return { group: g, reactiveMats, dance, shakeKind };
}
