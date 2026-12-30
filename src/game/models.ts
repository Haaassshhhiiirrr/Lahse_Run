import * as THREE from 'three';
import { CharacterConfig, CharacterOutfit, EnvironmentConfig, PowerUpType } from './types';
import { POWERUP_META } from './catalog';
import {
  createCharacterFaceTexture,
  getHexGridTexture,
  getMagnetPoleTexture,
  getNoteGradientTexture,
  getSymbolBadgeTexture,
} from './textures';
import {
  applyAnisotropicHairShader,
  applyClothWindSway,
  applyFresnelRim,
  applyHeightGrimeBlend,
  applyInteriorParallaxWindows,
  applySubsurfaceScattering,
} from './materialShaders';
import { PbrMapSet, PbrTextureLibrary, ensureUv2 } from './pbrTextures';

interface CharacterAnatomy {
  heightScale: number;
  shoulderW: number;
  chestW: number;
  chestDepth: number;
  waistW: number;
  hipW: number;
  neckRadius: number;
  armRadius: number;
  armOffset: number;
  legOffset: number;
  thighRadius: number;
  calfRadius: number;
  headScaleX: number;
  headScaleY: number;
  jawScaleZ: number;
}

/**
 * Distinct individual anatomy & silhouettes across all 7 female and 8 male characters.
 * Guarantees unmistakably feminine vs. masculine proportions while giving each hero
 * their own recognisable height, build, waist-to-hip ratio, and stance.
 */
const CHARACTER_ANATOMY: Record<string, CharacterAnatomy> = {
  // --- FEMALE ROSTER (distinct hourglass/athletic/petite/poised silhouettes) ---
  stardust:  { heightScale: 1.03, shoulderW: 0.215, chestW: 0.245, chestDepth: 0.80, waistW: 0.155, hipW: 0.268, neckRadius: 0.072, armRadius: 0.058, armOffset: 0.295, legOffset: 0.142, thighRadius: 0.094, calfRadius: 0.068, headScaleX: 0.89, headScaleY: 1.05, jawScaleZ: 0.94 },
  seraphine: { heightScale: 1.05, shoulderW: 0.222, chestW: 0.248, chestDepth: 0.81, waistW: 0.162, hipW: 0.264, neckRadius: 0.074, armRadius: 0.060, armOffset: 0.305, legOffset: 0.144, thighRadius: 0.092, calfRadius: 0.067, headScaleX: 0.90, headScaleY: 1.06, jawScaleZ: 0.94 },
  nyra:      { heightScale: 1.00, shoulderW: 0.228, chestW: 0.246, chestDepth: 0.82, waistW: 0.160, hipW: 0.272, neckRadius: 0.074, armRadius: 0.064, armOffset: 0.308, legOffset: 0.146, thighRadius: 0.098, calfRadius: 0.071, headScaleX: 0.90, headScaleY: 1.04, jawScaleZ: 0.95 },
  elara:     { heightScale: 0.96, shoulderW: 0.206, chestW: 0.232, chestDepth: 0.78, waistW: 0.152, hipW: 0.256, neckRadius: 0.069, armRadius: 0.056, armOffset: 0.285, legOffset: 0.136, thighRadius: 0.088, calfRadius: 0.064, headScaleX: 0.89, headScaleY: 1.04, jawScaleZ: 0.93 },
  vesper:    { heightScale: 1.02, shoulderW: 0.224, chestW: 0.242, chestDepth: 0.80, waistW: 0.164, hipW: 0.266, neckRadius: 0.073, armRadius: 0.062, armOffset: 0.302, legOffset: 0.143, thighRadius: 0.094, calfRadius: 0.069, headScaleX: 0.90, headScaleY: 1.05, jawScaleZ: 0.95 },
  aria:      { heightScale: 0.97, shoulderW: 0.214, chestW: 0.236, chestDepth: 0.79, waistW: 0.158, hipW: 0.262, neckRadius: 0.071, armRadius: 0.061, armOffset: 0.292, legOffset: 0.140, thighRadius: 0.095, calfRadius: 0.070, headScaleX: 0.91, headScaleY: 1.03, jawScaleZ: 0.94 },
  solene:    { heightScale: 0.99, shoulderW: 0.218, chestW: 0.242, chestDepth: 0.80, waistW: 0.162, hipW: 0.268, neckRadius: 0.072, armRadius: 0.059, armOffset: 0.298, legOffset: 0.142, thighRadius: 0.093, calfRadius: 0.067, headScaleX: 0.90, headScaleY: 1.04, jawScaleZ: 0.94 },

  // --- MALE ROSTER (distinct broad/athletic/lean/heroic/rugged V-taper silhouettes) ---
  shadow:    { heightScale: 1.08, shoulderW: 0.315, chestW: 0.302, chestDepth: 0.84, waistW: 0.222, hipW: 0.236, neckRadius: 0.098, armRadius: 0.086, armOffset: 0.388, legOffset: 0.172, thighRadius: 0.106, calfRadius: 0.079, headScaleX: 0.94, headScaleY: 1.07, jawScaleZ: 1.00 },
  orion:     { heightScale: 1.07, shoulderW: 0.318, chestW: 0.306, chestDepth: 0.86, waistW: 0.228, hipW: 0.238, neckRadius: 0.099, armRadius: 0.088, armOffset: 0.392, legOffset: 0.174, thighRadius: 0.108, calfRadius: 0.081, headScaleX: 0.95, headScaleY: 1.06, jawScaleZ: 1.00 },
  lucien:    { heightScale: 1.05, shoulderW: 0.288, chestW: 0.278, chestDepth: 0.80, waistW: 0.210, hipW: 0.226, neckRadius: 0.090, armRadius: 0.076, armOffset: 0.362, legOffset: 0.162, thighRadius: 0.098, calfRadius: 0.074, headScaleX: 0.93, headScaleY: 1.08, jawScaleZ: 0.98 },
  ashen:     { heightScale: 1.07, shoulderW: 0.328, chestW: 0.316, chestDepth: 0.88, waistW: 0.236, hipW: 0.244, neckRadius: 0.104, armRadius: 0.092, armOffset: 0.402, legOffset: 0.178, thighRadius: 0.112, calfRadius: 0.084, headScaleX: 0.96, headScaleY: 1.06, jawScaleZ: 1.02 },
  zayn:      { heightScale: 1.01, shoulderW: 0.278, chestW: 0.268, chestDepth: 0.78, waistW: 0.208, hipW: 0.222, neckRadius: 0.088, armRadius: 0.074, armOffset: 0.352, legOffset: 0.158, thighRadius: 0.096, calfRadius: 0.072, headScaleX: 0.93, headScaleY: 1.05, jawScaleZ: 0.98 },
  kael:      { heightScale: 1.02, shoulderW: 0.292, chestW: 0.282, chestDepth: 0.82, waistW: 0.214, hipW: 0.228, neckRadius: 0.092, armRadius: 0.080, armOffset: 0.366, legOffset: 0.165, thighRadius: 0.102, calfRadius: 0.076, headScaleX: 0.94, headScaleY: 1.06, jawScaleZ: 0.99 },
  kairo:     { heightScale: 0.99, shoulderW: 0.284, chestW: 0.276, chestDepth: 0.81, waistW: 0.206, hipW: 0.224, neckRadius: 0.091, armRadius: 0.079, armOffset: 0.358, legOffset: 0.162, thighRadius: 0.104, calfRadius: 0.078, headScaleX: 0.94, headScaleY: 1.05, jawScaleZ: 0.98 },
  atlas:     { heightScale: 1.05, shoulderW: 0.312, chestW: 0.304, chestDepth: 0.88, waistW: 0.244, hipW: 0.248, neckRadius: 0.102, armRadius: 0.088, armOffset: 0.388, legOffset: 0.175, thighRadius: 0.110, calfRadius: 0.082, headScaleX: 0.96, headScaleY: 1.06, jawScaleZ: 1.01 },
};

function getCharacterAnatomy(char: CharacterConfig): CharacterAnatomy {
  return (
    CHARACTER_ANATOMY[char.id] ??
    (char.gender === 'female' ? CHARACTER_ANATOMY.solene : CHARACTER_ANATOMY.kael)
  );
}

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
  faceTex: THREE.Texture;
}

/**
 * Builds an organic, naturally proportioned stylized 3D character rig using
 * LatheGeometry silhouettes, CapsuleGeometry limbs, sculpted layered hair,
 * and a painted expressive face texture — zero boxy/Roblox geometry.
 */
export function buildPlayerRig(
  char: CharacterConfig,
  shadowTex: THREE.Texture,
  outfit?: CharacterOutfit | null,
  pbrLib?: PbrTextureLibrary,
): PlayerRig {
  const activeOutfit = outfit && outfit.characterId === char.id ? outfit : null;
  const anatomy = getCharacterAnatomy(char);
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(anatomy.heightScale);
  root.add(body);

  const flowingParts: THREE.Object3D[] = [];
  const orbitGroup = new THREE.Group();
  orbitGroup.position.y = 1.18;
  root.add(orbitGroup);

  const isFemale = char.gender === 'female';
  const effPrimary = activeOutfit ? activeOutfit.primaryColor : char.primaryColor;
  const effSecondary = activeOutfit ? activeOutfit.secondaryColor : char.secondaryColor;
  const effAccent = activeOutfit ? activeOutfit.accentColor : char.accentColor;
  const effShoe = activeOutfit ? activeOutfit.shoeColor : char.shoeColor;
  const effHair = activeOutfit?.hairColorOverride ?? char.hairColor;
  const effHeadwear = activeOutfit?.headwearOverride ?? char.headwear;
  const effSilhouette = activeOutfit?.silhouette ?? null;
  const effMatStyle = activeOutfit?.materialStyle ?? null;

  const isPearlescent = effMatStyle === 'pearlescent';
  const isMetallic = effMatStyle === 'metallic' || (!activeOutfit && char.outfitStyle === 'star_armor');
  const isObsidian = effMatStyle === 'obsidian';
  const isVelvet = effMatStyle === 'velvet';
  const isSilk = effMatStyle === 'silk';

  const skinMaps = pbrLib?.get('skin');
  const hairMaps = pbrLib?.get('hair_strands');
  const metalMaps = pbrLib?.get('brushed_metal');
  const clothMaps = pbrLib?.get(
    isSilk || isPearlescent || char.outfitStyle === 'celestial_gown'
      ? 'fabric_silk'
      : isVelvet || char.outfitStyle === 'shadow_cloak'
        ? 'fabric_velvet'
        : isMetallic || isObsidian
          ? 'brushed_metal'
          : 'fabric_weave',
  );
  const secondaryClothMaps = pbrLib?.get(
    isMetallic || isObsidian ? 'brushed_metal' : 'fabric_weave',
  );

  const primaryMat = new THREE.MeshPhysicalMaterial({
    color: effPrimary,
    roughness: isObsidian
      ? 0.22
      : isPearlescent
        ? 0.2
        : isMetallic
          ? 0.24
          : isSilk
            ? 0.32
            : isVelvet
              ? 0.84
              : char.outfitStyle === 'shadow_cloak'
                ? 0.8
                : 0.56,
    metalness: isMetallic
      ? 0.82
      : isObsidian
        ? 0.76
        : isPearlescent
          ? 0.38
          : 0.08,
    sheen:
      isSilk || isVelvet || isPearlescent || char.outfitStyle === 'celestial_gown' || char.outfitStyle === 'long_coat'
        ? 0.92
        : 0.38,
    sheenRoughness: isVelvet ? 0.68 : isSilk ? 0.28 : 0.48,
    sheenColor: new THREE.Color(isVelvet || isSilk ? effAccent : effPrimary).lerp(
      new THREE.Color('#ffffff'),
      0.28,
    ),
    clearcoat: isPearlescent || isObsidian ? 0.65 : isMetallic ? 0.35 : 0,
    clearcoatRoughness: 0.2,
    anisotropy: isSilk || isMetallic ? 0.55 : 0,
    normalMap: clothMaps?.normalMap,
    normalScale: clothMaps ? new THREE.Vector2(isMetallic ? 0.25 : 0.38, isMetallic ? 0.25 : 0.38) : undefined,
    roughnessMap: clothMaps?.roughnessMap,
    aoMap: clothMaps?.aoMap,
    aoMapIntensity: 0.45,
  });
  const isStardustChar = char.id === 'stardust';
  const isShadowChar = char.id === 'shadow';
  const rimCol = isStardustChar
    ? '#f5d0fe'
    : isShadowChar
      ? '#c084fc'
      : activeOutfit?.lightingTint ?? effAccent;
  const rimStr = isStardustChar
    ? 0.52
    : isShadowChar
      ? 0.48
      : activeOutfit?.isExclusive || char.isSuperLegendary
        ? 0.42
        : 0.24;
  applyFresnelRim(primaryMat, rimCol, rimStr, 2.8);

  const secondaryMat = new THREE.MeshPhysicalMaterial({
    color: effSecondary,
    roughness: isObsidian ? 0.3 : isMetallic ? 0.32 : 0.68,
    metalness: isMetallic ? 0.65 : isObsidian ? 0.55 : 0.08,
    sheen: isMetallic || isObsidian ? 0 : 0.28,
    sheenRoughness: 0.58,
    normalMap: secondaryClothMaps?.normalMap,
    normalScale: secondaryClothMaps ? new THREE.Vector2(0.32, 0.32) : undefined,
    roughnessMap: secondaryClothMaps?.roughnessMap,
    aoMap: secondaryClothMaps?.aoMap,
    aoMapIntensity: 0.4,
  });
  applyFresnelRim(secondaryMat, rimCol, rimStr * 0.55, 3.4);

  const accentMat = new THREE.MeshPhysicalMaterial({
    color: effAccent,
    emissive: effAccent,
    emissiveIntensity:
      activeOutfit?.hasGlowingTrim || activeOutfit?.isExclusive
        ? 1.25
        : char.isSuperLegendary
          ? 1.15
          : 0.56,
    roughness: 0.18,
    metalness: 0.88,
    anisotropy: 0.65,
    normalMap: metalMaps?.normalMap,
    normalScale: metalMaps ? new THREE.Vector2(0.18, 0.18) : undefined,
  });
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: char.skinColor,
    roughness: 0.5,
    metalness: 0.0,
    sheen: 0.18,
    sheenRoughness: 0.62,
    sheenColor: new THREE.Color('#ffd6cc'),
    normalMap: skinMaps?.normalMap,
    normalScale: skinMaps ? new THREE.Vector2(0.14, 0.14) : undefined,
    roughnessMap: skinMaps?.roughnessMap,
  });
  // Restrained warm backlit subsurface scatter on skin (ears, fingers, edge silhouette)
  applySubsurfaceScattering(skinMat, '#f87171', 0.16);

  const hairMat = new THREE.MeshPhysicalMaterial({
    color: effHair,
    roughness: isStardustChar || isPearlescent ? 0.22 : 0.48,
    metalness: isStardustChar || isPearlescent ? 0.28 : 0.08,
    sheen: 0.45,
    sheenRoughness: 0.35,
    sheenColor: new THREE.Color(isStardustChar ? '#f5d0fe' : effHair).lerp(
      new THREE.Color('#ffffff'),
      0.35,
    ),
    emissive: isStardustChar ? effAccent : '#000000',
    emissiveIntensity: isStardustChar ? (activeOutfit?.isExclusive ? 0.34 : 0.22) : 0,
    normalMap: hairMaps?.normalMap,
    normalScale: hairMaps ? new THREE.Vector2(0.45, 0.45) : undefined,
    roughnessMap: hairMaps?.roughnessMap,
  });
  // Kajiya-Kay dual-lobe directional anisotropic hair highlights
  applyAnisotropicHairShader(
    hairMat,
    isStardustChar ? '#f5d0fe' : isShadowChar ? '#a5b4fc' : '#ffffff',
    isStardustChar ? 0.58 : isShadowChar ? 0.36 : 0.38,
  );

  const shoeMat = new THREE.MeshPhysicalMaterial({
    color: effShoe,
    emissive: effShoe,
    emissiveIntensity: activeOutfit?.isExclusive || char.isSuperLegendary ? 0.58 : 0.24,
    roughness: activeOutfit?.isExclusive || char.isSuperLegendary ? 0.2 : 0.34,
    metalness: isMetallic ? 0.72 : 0.42,
    clearcoat: 0.45,
    clearcoatRoughness: 0.24,
    normalMap: metalMaps?.normalMap,
    normalScale: metalMaps ? new THREE.Vector2(0.16, 0.16) : undefined,
  });
  applyFresnelRim(shoeMat, effAccent, 0.24, 3.4);

  // Distinct per-character sculpted torso (feminine hourglass vs. masculine V-taper)
  const torsoProfile = isFemale
    ? [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(anatomy.hipW * 0.88, 0.05),
        new THREE.Vector2(anatomy.hipW, 0.16),      // natural feminine hip fullness
        new THREE.Vector2(anatomy.hipW * 0.86, 0.27),
        new THREE.Vector2(anatomy.waistW, 0.39),    // defined slender waist
        new THREE.Vector2(anatomy.chestW, 0.57),    // proportioned bust / chest
        new THREE.Vector2(anatomy.shoulderW, 0.70), // graceful sloping shoulders
        new THREE.Vector2(anatomy.neckRadius * 1.15, 0.78),
      ]
    : [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(anatomy.hipW * 0.9, 0.04),
        new THREE.Vector2(anatomy.hipW, 0.17),      // leaner straight masculine hips
        new THREE.Vector2(anatomy.waistW, 0.35),    // athletic waist
        new THREE.Vector2(anatomy.chestW, 0.58),    // broad chest/pectoral contour
        new THREE.Vector2(anatomy.shoulderW, 0.72), // wide masculine shoulders
        new THREE.Vector2(anatomy.neckRadius * 1.18, 0.80),
      ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 22);
  torsoGeo.scale(1.0, 1.0, anatomy.chestDepth);
  ensureUv2(torsoGeo);
  const torso = new THREE.Mesh(torsoGeo, primaryMat);
  torso.position.y = 0.82;
  torso.castShadow = true;
  body.add(torso);

  // Subtle sculpted feminine chest/bust contour matching each hero's proportions
  if (isFemale) {
    const bustGeo = new THREE.SphereGeometry(anatomy.chestW * 0.44, 14, 12);
    for (const sx of [-1, 1]) {
      const bust = new THREE.Mesh(bustGeo, primaryMat);
      bust.scale.set(0.95, 0.82, 0.9);
      bust.position.set(sx * anatomy.chestW * 0.34, 1.38, -anatomy.chestW * 0.56);
      body.add(bust);
    }
  } else {
    // Subtle masculine pectoral plane fullness
    const pecGeo = new THREE.SphereGeometry(anatomy.chestW * 0.42, 12, 10);
    for (const sx of [-1, 1]) {
      const pec = new THREE.Mesh(pecGeo, primaryMat);
      pec.scale.set(1.12, 0.62, 0.52);
      pec.position.set(sx * anatomy.chestW * 0.36, 1.4, -anatomy.chestW * 0.58);
      body.add(pec);
    }
  }

  // Graceful tapered neck scaled to character anatomy
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(anatomy.neckRadius * 0.88, anatomy.neckRadius * 1.08, 0.19, 14),
    skinMat,
  );
  neck.position.y = 1.66;
  body.add(neck);

  // Sculpted belt / waist sash tailored to character waist width
  const belt = new THREE.Mesh(
    new THREE.TorusGeometry(anatomy.waistW * 1.04, isFemale ? 0.036 : 0.044, 10, 22),
    accentMat,
  );
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.02, anatomy.chestDepth * 1.03, 1);
  belt.position.y = isFemale ? 1.18 : 1.08;
  body.add(belt);

  // Tailored chest lapel / metallic clasp
  const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), accentMat);
  clasp.position.set(0, 1.44, -0.2);
  body.add(clasp);

  // Sculpted shoulder collar / armor / cape / flowing attire
  const showShoulderArmor =
    activeOutfit?.hasShoulderArmor || (!activeOutfit && char.outfitStyle === 'star_armor');
  if (showShoulderArmor) {
    for (const sx of [-0.31, 0.31]) {
      const pauldron = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 14, 12),
        accentMat,
      );
      pauldron.scale.set(1.22, 0.7, 1.05);
      pauldron.position.set(sx, 1.5, 0);
      body.add(pauldron);
      if (activeOutfit?.silhouette === 'armor' || activeOutfit?.isExclusive) {
        const fin = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.26, 4), secondaryMat);
        fin.position.set(sx * 1.18, 1.62, 0.02);
        fin.rotation.z = sx > 0 ? -0.48 : 0.48;
        body.add(fin);
      }
    }
    // Sculpted chest plate crest for armor/tactical/exclusive outfits
    const chestPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.19, 0.34, 8),
      secondaryMat,
    );
    chestPlate.scale.set(1.06, 1.0, 0.78);
    chestPlate.position.set(0, 1.36, -0.02);
    body.add(chestPlate);
  } else if (
    effSilhouette === 'trench' ||
    effSilhouette === 'imperial_cloak' ||
    effSilhouette === 'ceremonial_robe' ||
    effSilhouette === 'streetwear' ||
    (!activeOutfit &&
      (char.outfitStyle === 'shadow_cloak' ||
        char.outfitStyle === 'gothic_mantle' ||
        char.outfitStyle === 'moon_cape'))
  ) {
    if (effSilhouette === 'streetwear' || effSilhouette === 'cyber_jacket') {
      // Structured streetwear collar + diagonal techwear cross-strap
      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(0.18, 0.055, 8, 18),
        secondaryMat,
      );
      collar.rotation.x = Math.PI / 2 - 0.1;
      collar.position.y = 1.57;
      body.add(collar);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.39), accentMat);
      strap.position.set(0, 1.29, 0);
      strap.rotation.z = 0.52;
      body.add(strap);
    } else {
      const mantleGeo = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.15, 0.25),
          new THREE.Vector2(0.34, 0.19),
          new THREE.Vector2(0.45, 0.01),
        ],
        16,
      );
      mantleGeo.scale(1.02, 1.0, 0.86);
      const mantle = new THREE.Mesh(mantleGeo, secondaryMat);
      mantle.position.y = 1.38;
      mantle.castShadow = true;
      body.add(mantle);
    }
  } else {
    const scarf = new THREE.Mesh(
      new THREE.TorusGeometry(0.165, 0.048, 10, 18),
      accentMat,
    );
    scarf.rotation.x = Math.PI / 2 - 0.18;
    scarf.position.y = 1.58;
    body.add(scarf);
  }

  // Distinct flowing lower silhouettes (outfit-driven + base character fallbacks)
  const useGownOrSkirt =
    activeOutfit?.hasSkirtFlare ||
    effSilhouette === 'royal_gown' ||
    effSilhouette === 'floral_dress' ||
    (!activeOutfit && char.outfitStyle === 'celestial_gown');

  const useCoatOrCloak =
    !useGownOrSkirt &&
    (effSilhouette === 'trench' ||
      effSilhouette === 'imperial_cloak' ||
      effSilhouette === 'ceremonial_robe' ||
      effSilhouette === 'stage_coat' ||
      effSilhouette === 'tactical' ||
      (!activeOutfit &&
        (char.outfitStyle === 'shadow_cloak' ||
          char.outfitStyle === 'long_coat' ||
          char.outfitStyle === 'vintage_trench' ||
          char.outfitStyle === 'moon_cape' ||
          char.outfitStyle === 'gothic_mantle')));

  if (useGownOrSkirt) {
    const flareW = effSilhouette === 'royal_gown' ? 0.56 : 0.48;
    const gownGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(flareW, 0.0),
        new THREE.Vector2(flareW * 0.86, 0.2),
        new THREE.Vector2(0.32, 0.45),
        new THREE.Vector2(0.22, 0.68),
      ],
      22,
    );
    const gownMat = new THREE.MeshPhysicalMaterial({
      color: effPrimary,
      emissive: effAccent,
      emissiveIntensity: activeOutfit?.isExclusive ? 0.34 : 0.22,
      roughness: isPearlescent ? 0.22 : 0.32,
      metalness: isPearlescent ? 0.32 : 0.16,
      sheen: 0.94,
      sheenRoughness: 0.3,
      sheenColor: new THREE.Color(effAccent),
      anisotropy: 0.48,
      normalMap: clothMaps?.normalMap,
      normalScale: clothMaps ? new THREE.Vector2(0.28, 0.28) : undefined,
      side: THREE.DoubleSide,
    });
    applyClothWindSway(gownMat, 0.045);
    const gown = new THREE.Mesh(gownGeo, gownMat);
    gown.position.set(0, 0.36, 0.02);
    gown.scale.set(1.02, 1.0, 0.9);
    body.add(gown);
    flowingParts.push(gown);

    // Gilded / luminous hem ring around the gown flare
    const hem = new THREE.Mesh(new THREE.TorusGeometry(flareW * 0.94, 0.025, 8, 26), accentMat);
    hem.rotation.x = Math.PI / 2;
    hem.scale.set(1.0, 0.88, 1.0);
    hem.position.set(0, 0.39, 0.02);
    body.add(hem);
    flowingParts.push(hem);

    // Translucent silk train ribbons
    for (const sx of [-0.19, 0.19]) {
      const ribbon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.15, 1.08, 8),
        new THREE.MeshStandardMaterial({
          color: effSecondary,
          emissive: effAccent,
          emissiveIntensity: activeOutfit?.isExclusive ? 0.58 : 0.42,
          transparent: true,
          opacity: 0.78,
        }),
      );
      ribbon.scale.set(1.0, 1.0, 0.24);
      ribbon.position.set(sx, 0.82, 0.28);
      ribbon.rotation.x = 0.28;
      body.add(ribbon);
      flowingParts.push(ribbon);
    }

    // Floating sculpted blossom petals for Eternal Bloom & floral outfits
    if (activeOutfit?.hasFloralAccents) {
      const petalMat = new THREE.MeshStandardMaterial({
        color: effAccent,
        emissive: effPrimary,
        emissiveIntensity: 0.92,
      });
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        const blossom = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), petalMat);
        blossom.scale.set(1.1, 0.55, 1.1);
        blossom.position.set(Math.cos(ang) * 0.46, 0.72 + (k % 2) * 0.16, Math.sin(ang) * 0.4);
        body.add(blossom);
      }
    }
  } else if (useCoatOrCloak) {
    const isLongCloak =
      effSilhouette === 'imperial_cloak' ||
      effSilhouette === 'ceremonial_robe' ||
      (!activeOutfit && char.outfitStyle === 'shadow_cloak');
    const coatGeo = new THREE.CylinderGeometry(
      0.24,
      isLongCloak ? 0.52 : 0.45,
      isLongCloak ? 1.08 : 0.88,
      14,
      1,
      true,
      Math.PI * 0.54,
      Math.PI * 0.92,
    );
    const coat = new THREE.Mesh(coatGeo, primaryMat);
    coat.material.side = THREE.DoubleSide;
    coat.position.set(0, isLongCloak ? 0.84 : 0.88, 0.02);
    coat.rotation.y = Math.PI;
    coat.rotation.x = 0.16;
    body.add(coat);
    flowingParts.push(coat);

    if (isLongCloak || effSilhouette === 'tactical' || (!activeOutfit && char.outfitStyle === 'shadow_cloak')) {
      for (const sx of [-0.24, 0, 0.24]) {
        const plume = new THREE.Mesh(
          new THREE.ConeGeometry(0.115, 0.78, 6),
          new THREE.MeshStandardMaterial({
            color: effSecondary,
            emissive: effAccent,
            emissiveIntensity: activeOutfit?.isExclusive ? 0.48 : 0.28,
            transparent: true,
            opacity: 0.86,
          }),
        );
        plume.position.set(sx, 0.42, 0.34);
        plume.rotation.x = Math.PI - 0.38;
        body.add(plume);
        flowingParts.push(plume);
      }
    }
  } else if (!activeOutfit && char.outfitStyle === 'explorer_pack') {
    const pack = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.18, 0.26, 6, 12),
      secondaryMat,
    );
    pack.position.set(0, 1.24, 0.24);
    body.add(pack);
    const roll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.44, 12),
      accentMat,
    );
    roll.rotation.z = Math.PI / 2;
    roll.position.set(0, 1.5, 0.24);
    body.add(roll);
  } else if (activeOutfit?.silhouette === 'cyber_jacket' || activeOutfit?.silhouette === 'streetwear') {
    // Sleek cyber/streetwear waist flap & side pockets for clear silhouette change
    for (const sx of [-0.22, 0.22]) {
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.22, 0.12), secondaryMat);
      pocket.position.set(sx, 0.88, 0.16);
      body.add(pocket);
    }
  }

  // Exclusive & rare draped wing-fins / royal cape plumes
  if (activeOutfit?.hasWingsOrCape) {
    const wingMat = new THREE.MeshPhysicalMaterial({
      color: activeOutfit.characterId === 'shadow' ? effSecondary : effPrimary,
      emissive: effAccent,
      emissiveIntensity: activeOutfit.isExclusive ? 0.62 : 0.34,
      transparent: true,
      opacity: activeOutfit.characterId === 'shadow' ? 0.85 : 0.72,
      roughness: 0.2,
      metalness: 0.45,
      side: THREE.DoubleSide,
    });
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.15, 4), wingMat);
      wing.scale.set(0.28, 1.0, 0.82);
      wing.position.set(sx * 0.42, 1.38, 0.24);
      wing.rotation.z = -sx * 0.58;
      wing.rotation.x = 0.34;
      body.add(wing);
      flowingParts.push(wing);
    }
  }

  // Sculpted Oval Head with Painted Expressive Face Texture!
  const head = new THREE.Group();
  head.position.set(0, 1.9, 0);
  body.add(head);

  const faceTex = createCharacterFaceTexture(char);
  const faceMat = new THREE.MeshPhysicalMaterial({
    map: faceTex,
    roughness: 0.48,
    metalness: 0.0,
    sheen: 0.14,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color('#ffe0d6'),
    clearcoat: 0.12,
    clearcoatRoughness: 0.52,
    normalMap: skinMaps?.normalMap,
    normalScale: skinMaps ? new THREE.Vector2(0.09, 0.09) : undefined,
    roughnessMap: skinMaps?.roughnessMap,
  });
  applySubsurfaceScattering(faceMat, '#fda4af', 0.12);

  // Distinct feminine (softer oval) vs. masculine (stronger jawline) cranial shape
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.245, 24, 20), faceMat);
  skull.scale.set(anatomy.headScaleX, anatomy.headScaleY, anatomy.jawScaleZ);
  skull.rotation.y = Math.PI / 2; // Map texture center directly onto the -Z face
  skull.castShadow = true;
  head.add(skull);

  // Subtle sculpted ears catching backlit skin subsurface scattering
  const earGeo = new THREE.SphereGeometry(isFemale ? 0.042 : 0.048, 8, 8);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(0.45, 1.08, 0.75);
    ear.position.set(sx * anatomy.headScaleX * 0.242, -0.015, 0.015);
    head.add(ear);
  }

  // Glossy clearcoat corneal lens overlays catching studio reflections over painted irises
  const corneaMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.22,
    roughness: 0.04,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    depthWrite: false,
  });
  for (const sx of [-1, 1]) {
    const cornea = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), corneaMat);
    cornea.scale.set(1.0, isFemale ? 0.85 : 0.72, 0.42);
    cornea.position.set(sx * 0.072, 0.016, -0.228 * anatomy.jawScaleZ);
    head.add(cornea);
  }

  // Sculpted layered hair cap + side framing locks + long flowing hair
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.262, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat,
  );
  hairCap.scale.set(0.98, 1.04, 1.02);
  hairCap.position.set(0, 0.04, 0.03);
  head.add(hairCap);

  // Side face-framing hair locks (capsule strands)
  for (const sx of [-0.19, 0.19]) {
    const lock = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.055, isFemale ? 0.34 : 0.14, 6, 10),
      hairMat,
    );
    lock.position.set(sx, isFemale ? -0.1 : -0.02, -0.06);
    lock.rotation.z = sx > 0 ? -0.12 : 0.12;
    head.add(lock);
  }

  if (isFemale) {
    // Graceful layered back hair cascading down shoulders
    const backLen = char.id === 'stardust' ? 0.78 : char.id === 'elara' ? 0.56 : 0.42;
    const backHair = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.18, backLen, 8, 14),
      hairMat,
    );
    backHair.scale.set(1.1, 1.0, 0.55);
    backHair.position.set(0, -backLen * 0.48, 0.18);
    backHair.rotation.x = 0.22;
    head.add(backHair);
    flowingParts.push(backHair);
  }

  // Distinctive Headwear
  if (effHeadwear === 'visor') {
    const visor = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.038, 8, 20, Math.PI * 0.8),
      accentMat,
    );
    visor.rotation.x = Math.PI / 2;
    visor.rotation.z = -Math.PI * 0.9;
    visor.position.set(0, 0.02, -0.05);
    head.add(visor);
  } else if (effHeadwear === 'headset') {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.27, 0.028, 8, 20, Math.PI),
      accentMat,
    );
    band.position.y = 0.04;
    head.add(band);
    for (const sx of [-0.26, 0.26]) {
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.095, 0.095, 0.065, 14),
        secondaryMat,
      );
      cup.rotation.z = Math.PI / 2;
      cup.position.set(sx, 0.01, 0);
      head.add(cup);
    }
  } else if (effHeadwear === 'shades') {
    const lens = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.045, 0.24, 4, 10),
      new THREE.MeshStandardMaterial({ color: '#09090b', metalness: 0.9, roughness: 0.08 }),
    );
    lens.rotation.z = Math.PI / 2;
    lens.position.set(0, 0.02, -0.23);
    head.add(lens);
  } else if (effHeadwear === 'halo') {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.3, 0.024, 10, 28),
      accentMat,
    );
    halo.rotation.x = Math.PI / 2 - 0.14;
    halo.position.set(0, 0.36, 0);
    head.add(halo);
  } else if (effHeadwear === 'star_crown') {
    const tiara = new THREE.Mesh(
      new THREE.TorusGeometry(0.25, 0.02, 8, 28),
      accentMat,
    );
    tiara.rotation.x = Math.PI / 2 - 0.12;
    tiara.position.set(0, 0.26, 0);
    head.add(tiara);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), accentMat);
    gem.position.set(0, 0.38, -0.21);
    head.add(gem);
    for (const sx of [-0.15, 0.15]) {
      const sideStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), accentMat);
      sideStar.position.set(sx, 0.32, -0.18);
      head.add(sideStar);
    }
  } else if (effHeadwear === 'crescent') {
    const moon = new THREE.Mesh(
      new THREE.TorusGeometry(0.13, 0.024, 8, 18, Math.PI * 1.35),
      accentMat,
    );
    moon.position.set(0, 0.38, -0.05);
    moon.rotation.z = 0.5;
    head.add(moon);
  } else if (effHeadwear === 'hood') {
    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.31, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.72),
      primaryMat,
    );
    hood.position.set(0, 0.06, 0.06);
    hood.rotation.x = -0.35;
    head.add(hood);
    const trim = new THREE.Mesh(
      new THREE.TorusGeometry(0.25, 0.024, 8, 20),
      accentMat,
    );
    trim.position.set(0, 0.02, -0.1);
    head.add(trim);
  } else if (effHeadwear === 'beret') {
    const hat = new THREE.Mesh(
      new THREE.SphereGeometry(0.27, 16, 10),
      secondaryMat,
    );
    hat.scale.set(1.05, 0.32, 1.05);
    hat.position.set(0.04, 0.25, 0);
    hat.rotation.z = -0.18;
    head.add(hat);
  } else if (effHeadwear === 'horns') {
    for (const sx of [-0.18, 0.18]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 10), accentMat);
      horn.position.set(sx, 0.31, -0.04);
      horn.rotation.z = sx > 0 ? -0.38 : 0.38;
      head.add(horn);
    }
  }

  // Optional lower-face tactical mask / sleek visor accent for Shadow & cyber outfits
  if (activeOutfit?.hasMaskOrVisor) {
    const mask = new THREE.Mesh(
      new THREE.CylinderGeometry(0.225, 0.19, 0.12, 12, 1, false, Math.PI * 0.6, Math.PI * 0.8),
      secondaryMat,
    );
    mask.position.set(0, -0.08, -0.02);
    head.add(mask);
  }

  // Floating radiant double-halo crown on exclusive/royal outfits
  if (activeOutfit?.hasFloatingHalo) {
    const backHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.022, 8, 32),
      accentMat,
    );
    backHalo.position.set(0, 0.18, 0.26);
    head.add(backHalo);
  }

  // Super Legendary & Outfit-Specific Orbiting VFX (stardust / floral / royal / eclipse / void_smoke)
  const vfxMode = activeOutfit?.specialVfx ?? (char.id === 'stardust' ? 'stardust' : char.id === 'shadow' ? 'shadow' : 'none');
  if (vfxMode === 'stardust' || vfxMode === 'royal' || vfxMode === 'floral') {
    const count = activeOutfit?.isExclusive ? 8 : 6;
    const matA = new THREE.MeshBasicMaterial({ color: effAccent });
    const matB = new THREE.MeshBasicMaterial({ color: vfxMode === 'floral' ? '#fbcfe8' : '#e9d5ff' });
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(activeOutfit?.isExclusive ? 0.095 : 0.08, 0),
        i % 2 === 0 ? matA : matB,
      );
      if (vfxMode === 'floral') orb.scale.set(1.2, 0.55, 1.2);
      orb.position.set(Math.cos(a) * 0.94, Math.sin(a * 2) * 0.34, Math.sin(a) * 0.94);
      orbitGroup.add(orb);
    }
  } else if (vfxMode === 'shadow' || vfxMode === 'eclipse' || vfxMode === 'void_smoke') {
    const shardMat = new THREE.MeshStandardMaterial({
      color: '#09090f',
      emissive: effAccent,
      emissiveIntensity: activeOutfit?.isExclusive ? 0.92 : 0.5,
      roughness: 0.2,
      metalness: 0.88,
    });
    const count = activeOutfit?.isExclusive ? 7 : 5;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), shardMat);
      shard.scale.set(0.55, 1.95, 0.55);
      shard.position.set(Math.cos(a) * 0.92, Math.cos(a * 2) * 0.3, Math.sin(a) * 0.92);
      orbitGroup.add(shard);
    }
  } else if (vfxMode === 'spark') {
    const sparkMat = new THREE.MeshBasicMaterial({ color: effAccent });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), sparkMat);
      s.position.set(Math.cos(a) * 0.84, Math.sin(a * 2) * 0.22, Math.sin(a) * 0.84);
      orbitGroup.add(s);
    }
  }

  // Sculpted Articulated Arms (shoulder cap + upper arm + elbow joint + tapered forearm + hand)
  const makeArm = (side: number) => {
    const g = new THREE.Group();
    g.position.set(side * anatomy.armOffset, 1.48, 0);
    // Shoulder cap prevents pinching at high swing angles
    const shoulder = new THREE.Mesh(
      new THREE.SphereGeometry(anatomy.armRadius * 1.18, 12, 10),
      primaryMat,
    );
    shoulder.castShadow = true;
    g.add(shoulder);

    const upperArm = new THREE.Mesh(
      new THREE.CapsuleGeometry(anatomy.armRadius * 1.02, 0.21, 6, 12),
      primaryMat,
    );
    upperArm.position.y = -0.14;
    upperArm.castShadow = true;
    g.add(upperArm);

    const elbow = new THREE.Mesh(
      new THREE.SphereGeometry(anatomy.armRadius * 0.9, 10, 8),
      primaryMat,
    );
    elbow.position.y = -0.28;
    g.add(elbow);

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(
        anatomy.armRadius * 0.92,
        anatomy.armRadius * 0.74,
        0.22,
        12,
      ),
      primaryMat,
    );
    forearm.position.y = -0.39;
    forearm.castShadow = true;
    g.add(forearm);

    const cuff = new THREE.Mesh(
      new THREE.TorusGeometry(anatomy.armRadius * 0.82, 0.018, 8, 14),
      accentMat,
    );
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.49;
    g.add(cuff);

    // Tapered hand + thumb silhouette
    const hand = new THREE.Mesh(
      new THREE.SphereGeometry(anatomy.armRadius * 0.88, 12, 10),
      skinMat,
    );
    hand.scale.set(0.84, 1.15, 0.68);
    hand.position.y = -0.56;
    g.add(hand);

    const thumb = new THREE.Mesh(
      new THREE.CapsuleGeometry(anatomy.armRadius * 0.24, 0.04, 4, 6),
      skinMat,
    );
    thumb.position.set(-side * anatomy.armRadius * 0.62, -0.54, -0.02);
    thumb.rotation.z = side * 0.52;
    g.add(thumb);
    return g;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  body.add(leftArm, rightArm);

  // Sculpted Anatomical Legs (LatheGeometry thigh -> knee -> tapered calf + sculpted boot)
  const legProfile = [
    new THREE.Vector2(anatomy.calfRadius * 0.76, 0.0),  // ankle
    new THREE.Vector2(anatomy.calfRadius * 1.04, 0.16), // defined calf muscle
    new THREE.Vector2(anatomy.calfRadius * 0.88, 0.30), // knee taper
    new THREE.Vector2(anatomy.thighRadius * 0.84, 0.40),
    new THREE.Vector2(anatomy.thighRadius, 0.58),       // natural thigh curve
    new THREE.Vector2(anatomy.thighRadius * 0.92, 0.70), // hip socket
  ];
  const legGeo = new THREE.LatheGeometry(legProfile, 16);
  ensureUv2(legGeo);

  const makeLeg = (side: number) => {
    const g = new THREE.Group();
    g.position.set(side * anatomy.legOffset, 0.84, 0);
    // Hip socket sphere prevents separation during deep stride/jump
    const hipCap = new THREE.Mesh(
      new THREE.SphereGeometry(anatomy.thighRadius * 0.92, 10, 8),
      secondaryMat,
    );
    hipCap.position.y = -0.04;
    g.add(hipCap);

    const leg = new THREE.Mesh(legGeo, secondaryMat);
    leg.position.y = -0.68;
    leg.castShadow = true;
    g.add(leg);

    // Rounded sculpted boot with restrained sole contrast
    const bootScale = isFemale ? 0.92 : 1.04;
    const bootUpper = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.088 * bootScale, 0.18 * bootScale, 6, 12),
      shoeMat,
    );
    bootUpper.rotation.x = Math.PI / 2;
    bootUpper.position.set(0, -0.73, -0.055);
    bootUpper.castShadow = true;
    g.add(bootUpper);

    const sole = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.086 * bootScale, 0.19 * bootScale, 4, 10),
      accentMat,
    );
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(1.05, 1.0, 0.32);
    sole.position.set(0, -0.8, -0.055);
    g.add(sole);
    return g;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  body.add(leftLeg, rightLeg);

  // Shield Pulse Dome
  const shieldMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.22, 1),
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#38bdf8',
      emissiveIntensity: 0.48,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    }),
  );
  shieldMesh.position.y = 1.15;
  shieldMesh.visible = false;
  root.add(shieldMesh);

  // Magnet / Stardust ring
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
    faceTex,
  };
}

export interface ObstacleColliderBounds {
  halfWidth: number;
  halfDepth: number;
  bottomY: number;
  height: number;
}

export function buildObstacleMesh(
  kind: 'low' | 'high' | 'full' | 'moving',
  env: EnvironmentConfig,
  hazardTex: THREE.Texture,
  variant = 0,
  pbrMaps?: { obstacle?: PbrMapSet; metal?: PbrMapSet },
): THREE.Group {
  const g = new THREE.Group();
  const w = env.ambientType;
  const isNature = w === 'enchanted_forest';
  const isAbandoned = w === 'abandoned_world';
  const isHaunted = w === 'haunted_district';
  const isCandy = w === 'candy_dreamland';
  const isOcean = w === 'ocean_depths';
  const isCelestial = w === 'celestial_gardens';
  const isRoyal = w === 'royal_nocturne';
  const isCosmic = w === 'cosmic_frontier';
  const isShadow = w === 'shadow_realm';
  const isStardust = w === 'stardust_eternity';
  const isShadows = w === 'shadows_realm';

  const obsSet = pbrMaps?.obstacle;
  const metSet = pbrMaps?.metal ?? obsSet;

  const baseMat = new THREE.MeshStandardMaterial({
    color: env.obstacleTint,
    normalMap: obsSet?.normalMap ?? null,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: obsSet?.roughnessMap ?? null,
    aoMap: obsSet?.aoMap ?? null,
    aoMapIntensity: 0.58,
    roughness: obsSet
      ? 1.0
      : isNature || isAbandoned
        ? 0.82
        : isStardust
          ? 0.25
          : 0.52,
    metalness: isNature || isCandy ? 0.08 : isStardust || isRoyal || isCosmic ? 0.68 : 0.38,
  });
  // Restrained Fresnel edge separation so obstacles always pop cleanly in dark/foggy worlds
  applyFresnelRim(baseMat, env.accentPrimary, isShadows || isHaunted || isShadow ? 0.34 : 0.22, 3.0);

  const propColor = env.propPalette[variant % env.propPalette.length] ?? env.obstacleTint;
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: propColor,
    normalMap: obsSet?.normalMap ?? null,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughnessMap: obsSet?.roughnessMap ?? null,
    aoMap: obsSet?.aoMap ?? null,
    aoMapIntensity: 0.5,
    roughness: obsSet ? 1.0 : isNature || isAbandoned ? 0.85 : 0.42,
    metalness: isNature || isCandy ? 0.06 : 0.44,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    map: hazardTex,
    normalMap: metSet?.normalMap ?? null,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.38,
    metalness: 0.22,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: env.accentSecondary,
    emissive: env.accentSecondary,
    emissiveIntensity: 1.05,
    roughness: 0.18,
    metalness: 0.52,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: env.accentPrimary,
    emissive: env.accentPrimary,
    emissiveIntensity: 0.58,
    roughness: 0.24,
    metalness: 0.52,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: isStardust
      ? '#fde68a'
      : isRoyal
        ? '#f59e0b'
        : isShadows
          ? '#4c1d95'
          : isHaunted || isShadow
            ? '#334155'
            : isAbandoned
              ? '#78350f'
              : isCandy
                ? '#f472b6'
                : '#94a3b8',
    normalMap: metSet?.normalMap ?? null,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: metSet?.roughnessMap ?? null,
    metalnessMap: metSet?.metalnessMap ?? null,
    roughness: metSet ? (isAbandoned ? 1.0 : 0.85) : isAbandoned ? 0.72 : 0.24,
    metalness: metSet?.metalnessMap ? 1.0 : isAbandoned ? 0.54 : 0.84,
  });
  applyFresnelRim(metalMat, env.rimLightColor, 0.36, 2.8);
  g.userData.glowMat = glowMat;

  if (kind === 'low') {
    if (isNature) {
      // Fallen mossy log with glowing forest mushrooms
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 2.25, 10), new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.92 }));
      log.rotation.z = Math.PI / 2;
      log.position.set(0, 0.46, 0);
      log.castShadow = true;
      g.add(log);
      for (const sx of [-0.75, 0, 0.75]) {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), glowMat);
        cap.position.set(sx, 0.82, 0.12 * (sx === 0 ? 1 : -1));
        g.add(cap);
      }
      const moss = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 0.46), new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.9 }));
      moss.position.set(0, 0.82, 0);
      g.add(moss);
    } else if (isAbandoned) {
      // Rusted hazard barricade + concrete rubble blocks
      for (const sx of [-0.85, 0.85]) {
        const block = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.82, 0.5), secondaryMat);
        block.position.set(sx, 0.41, 0);
        block.rotation.y = sx * 0.25;
        block.castShadow = true;
        g.add(block);
      }
      const plank = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.44, 0.2), stripeMat);
      plank.position.set(0, 0.74, 0);
      plank.rotation.z = (variant % 2 === 0 ? 1 : -1) * 0.04;
      plank.castShadow = true;
      g.add(plank);
      const warning = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.48, 8), glowMat);
      warning.position.set(variant % 2 === 0 ? -0.9 : 0.9, 0.95, 0.15);
      g.add(warning);
    } else if (isHaunted) {
      // Broken wrought-iron cemetery fence with dim lantern tips
      const rail = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.14), metalMat);
      rail.position.set(0, 0.55, 0);
      g.add(rail);
      for (let k = -3; k <= 3; k++) {
        const spike = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 0.92, 6), metalMat);
        spike.position.set(k * 0.34, 0.46, 0);
        spike.rotation.z = (k % 2 === 0 ? 1 : -1) * 0.05;
        g.add(spike);
      }
      for (const sx of [-0.95, 0.95]) {
        const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), glowMat);
        lantern.position.set(sx, 1.0, 0);
        g.add(lantern);
      }
    } else if (isCandy) {
      // Peppermint candy barrier rail
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 2.15, 14), stripeMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 0.62, 0);
      bar.castShadow = true;
      g.add(bar);
      for (const sx of [-0.95, 0.95]) {
        const pop = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), glowMat);
        pop.position.set(sx, 0.85, 0);
        g.add(pop);
      }
    } else if (isOcean) {
      // Glowing coral reef ridge
      for (let k = -2; k <= 2; k++) {
        const h = 0.72 + (Math.abs(k) % 2) * 0.24;
        const coral = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.26, h, 8),
          k % 2 === 0 ? accentMat : glowMat,
        );
        coral.position.set(k * 0.42, h * 0.5, (k % 2) * 0.08);
        coral.rotation.z = k * 0.09;
        coral.castShadow = true;
        g.add(coral);
      }
    } else if (isStardust || isCelestial) {
      // Pearlescent marble & starlight crystal balustrade
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(2.15, 0.34, 0.24),
        new THREE.MeshStandardMaterial({ color: isStardust ? '#f8fafc' : '#ddd6fe', roughness: 0.2, metalness: 0.35 }),
      );
      beam.position.set(0, 0.68, 0);
      beam.castShadow = true;
      g.add(beam);
      for (const sx of [-0.95, 0, 0.95]) {
        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), sx === 0 ? glowMat : metalMat);
        crystal.position.set(sx, sx === 0 ? 0.98 : 0.46, 0);
        g.add(crystal);
      }
    } else if (isShadows || isShadow) {
      // Obsidian jagged spikes with glowing void rim
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.32, 0.42), baseMat);
      base.position.set(0, 0.16, 0);
      g.add(base);
      for (let k = -2; k <= 2; k++) {
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.85 + (k === 0 ? 0.15 : 0), 4), k % 2 === 0 ? baseMat : metalMat);
        spire.position.set(k * 0.44, 0.56, 0);
        spire.castShadow = true;
        g.add(spire);
      }
      const edge = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.07, 0.12), glowMat);
      edge.position.set(0, 0.38, 0.22);
      g.add(edge);
    } else if (isRoyal) {
      // Gilded stanchions & velvet barrier rope
      for (const sx of [-0.96, 0.96]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 0.96, 10), metalMat);
        post.position.set(sx, 0.48, 0);
        g.add(post);
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), metalMat);
        orb.position.set(sx, 1.0, 0);
        g.add(orb);
      }
      const rope = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.42, 0.22), new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.7 }));
      rope.position.set(0, 0.65, 0);
      g.add(rope);
    } else {
      // Neon Metropolis & Cosmic Frontier sleek energy barricade
      for (const sx of [-0.92, 0.92]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.0, 10), metalMat);
        leg.position.set(sx, 0.5, 0);
        leg.castShadow = true;
        g.add(leg);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), glowMat);
        beacon.position.set(sx, 1.06, 0);
        g.add(beacon);
      }
      const board = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.56, 0.24), variant % 2 === 0 ? stripeMat : accentMat);
      board.position.set(0, 0.72, 0);
      board.castShadow = true;
      g.add(board);
    }
  } else if (kind === 'high') {
    // High overhead beam obstacles (bottom clearance remains identical: bottomY = 1.38)
    for (const sx of [-1.18, 1.18]) {
      const pylonGeo = isNature || isHaunted
        ? new THREE.CylinderGeometry(0.16, 0.24, 3.1, 8)
        : isShadows || isShadow
          ? new THREE.ConeGeometry(0.24, 3.2, 4)
          : new THREE.CylinderGeometry(0.14, 0.18, 3.1, 10);
      const pylon = new THREE.Mesh(pylonGeo, isNature ? new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.92 }) : baseMat);
      pylon.position.set(sx, 1.55, 0);
      pylon.castShadow = true;
      g.add(pylon);
    }
    if (isCandy) {
      const swirl = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.88, 0.42), stripeMat);
      swirl.position.set(0, 2.26, 0);
      g.add(swirl);
      for (const sx of [-1.15, 1.15]) {
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 16), glowMat);
        disc.rotation.x = Math.PI / 2;
        disc.position.set(sx, 2.85, 0);
        g.add(disc);
      }
    } else if (isStardust || isCelestial || isRoyal) {
      const arch = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.86, 0.38), isStardust ? new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.2, metalness: 0.4 }) : secondaryMat);
      arch.position.set(0, 2.26, 0);
      arch.castShadow = true;
      g.add(arch);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.06, 8, 20), metalMat);
      halo.position.set(0, 2.26, 0.24);
      g.add(halo);
    } else if (isShadows || isShadow || isHaunted) {
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.88, 0.4), baseMat);
      lintel.position.set(0, 2.28, 0);
      lintel.castShadow = true;
      g.add(lintel);
      for (const sx of [-0.8, 0, 0.8]) {
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.45, 4), glowMat);
        tooth.rotation.x = Math.PI;
        tooth.position.set(sx, 1.72, 0);
        g.add(tooth);
      }
    } else {
      const header = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.92, 0.36), isNature ? new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.88 }) : stripeMat);
      header.position.set(0, 2.28, 0);
      header.castShadow = true;
      g.add(header);
    }
    const lowerStrip = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 2.25, 8), glowMat);
    lowerStrip.rotation.z = Math.PI / 2;
    lowerStrip.position.set(0, 1.54, 0);
    g.add(lowerStrip);
  } else if (kind === 'moving') {
    if (isOcean) {
      // Bioluminescent jellyfish drone
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.65), accentMat);
      bell.position.set(0, 1.2, 0);
      g.add(bell);
      for (const sx of [-0.35, 0, 0.35]) {
        const tent = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.02, 0.85, 6), glowMat);
        tent.position.set(sx, 0.72, 0);
        g.add(tent);
      }
    } else if (isStardust || isCelestial) {
      // Floating halo core orb
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 1), glowMat);
      core.position.set(0, 1.15, 0);
      g.add(core);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.06, 8, 22), metalMat);
      ring.position.set(0, 1.15, 0);
      ring.rotation.x = Math.PI / 3;
      g.add(ring);
    } else if (isShadows || isShadow) {
      // Void lightning rift orb
      const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 0), baseMat);
      orb.position.set(0, 1.15, 0);
      g.add(orb);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.07, 6, 18), glowMat);
      ring.position.set(0, 1.15, 0);
      ring.rotation.z = Math.PI / 4;
      g.add(ring);
    } else {
      const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 1.1, 6, 12), baseMat);
      hull.rotation.z = Math.PI / 2;
      hull.position.set(0, 1.05, 0);
      hull.castShadow = true;
      g.add(hull);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.08, 14), glowMat);
      core.rotation.x = Math.PI / 2;
      core.position.set(0, 1.08, 0);
      g.add(core);
    }
  } else {
    // FULL-LANE obstacles (preserving exact hw=1.05, hd=2.0, h=2.3 footprint!)
    if (isNature) {
      // Dense glowing boulder & foliage cluster
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.18, 0), new THREE.MeshStandardMaterial({ color: '#44403c', roughness: 0.92 }));
      rock.scale.set(0.92, 0.92, 1.65);
      rock.position.set(0, 1.05, 0);
      rock.castShadow = true;
      g.add(rock);
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.82, 0), new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.9 }));
      bush.scale.set(1.1, 0.85, 1.4);
      bush.position.set(0, 1.9, 0.1);
      g.add(bush);
      const spore = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), glowMat);
      spore.position.set(0.45, 2.05, 0.95);
      g.add(spore);
    } else if (isStardust || isShadows || isShadow) {
      // Ornate crystal monolith (Stardust) or shattered obsidian spire (Shadow)
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 2.15, 3.6),
        isStardust
          ? new THREE.MeshStandardMaterial({ color: '#ede9fe', roughness: 0.2, metalness: 0.35 })
          : baseMat,
      );
      pillar.position.set(0, 1.08, 0);
      pillar.castShadow = true;
      g.add(pillar);
      const crest = new THREE.Mesh(
        isStardust ? new THREE.OctahedronGeometry(0.7, 0) : new THREE.ConeGeometry(0.75, 1.1, 4),
        isStardust ? metalMat : glowMat,
      );
      crest.position.set(0, 2.28, 0);
      g.add(crest);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.16, 3.7), glowMat);
      trim.position.set(0, 1.0, 0);
      g.add(trim);
    } else {
      // World-themed vehicles / candy carts / royal carriages / abandoned wrecks
      const bodyColor = isAbandoned
        ? '#57534e'
        : isHaunted
          ? '#18181b'
          : isCandy
            ? '#f472b6'
            : isOcean
              ? '#0e7490'
              : isRoyal
                ? '#292524'
                : propColor;
      const chassis = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 1.1, 4.2),
        new THREE.MeshPhysicalMaterial({
          color: bodyColor,
          roughness: isAbandoned || isHaunted ? 0.72 : 0.24,
          metalness: isCandy ? 0.12 : isAbandoned ? 0.32 : 0.72,
          clearcoat: isAbandoned || isHaunted ? 0.08 : 0.92,
          clearcoatRoughness: isAbandoned ? 0.65 : 0.12,
          normalMap: metSet?.normalMap,
          normalScale: metSet ? new THREE.Vector2(0.16, 0.16) : undefined,
        }),
      );
      chassis.position.set(0, 0.85, 0);
      chassis.castShadow = true;
      g.add(chassis);
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.96, 1.05, 2.7),
        new THREE.MeshPhysicalMaterial({
          color: isAbandoned ? '#78716c' : isRoyal ? '#7f1d1d' : env.accentPrimary,
          roughness: isAbandoned ? 0.76 : 0.22,
          metalness: isCandy ? 0.1 : 0.56,
          clearcoat: isAbandoned ? 0.05 : 0.88,
          clearcoatRoughness: 0.14,
        }),
      );
      cabin.position.set(0, 1.85, 0.25);
      cabin.castShadow = true;
      g.add(cabin);
      const windshield = new THREE.Mesh(
        new THREE.BoxGeometry(1.86, 0.72, 2.76),
        new THREE.MeshPhysicalMaterial({
          color: '#0b1220',
          roughness: 0.05,
          metalness: 0.92,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
        }),
      );
      windshield.position.set(0, 1.85, 0.25);
      g.add(windshield);
      const headMat = new THREE.MeshStandardMaterial({
        color: isHaunted ? '#fb923c' : '#fef08a',
        emissive: isHaunted ? '#fb923c' : '#fef08a',
        emissiveIntensity: isAbandoned ? 0.35 : 1.3,
      });
      for (const sx of [-0.72, 0.72]) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.1), headMat);
        lamp.position.set(sx, 0.95, 2.11);
        g.add(lamp);
        const tail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.1), glowMat);
        tail.position.set(sx, 0.95, -2.11);
        g.add(tail);
      }
      const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.24, 16);
      wheelGeo.rotateZ(Math.PI / 2);
      const wheelMat = new THREE.MeshStandardMaterial({ color: '#09090b', roughness: 0.88 });
      const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.26, 12);
      rimGeo.rotateZ(Math.PI / 2);
      const rimMat = new THREE.MeshPhysicalMaterial({
        color: '#cbd5e1',
        roughness: 0.22,
        metalness: 0.92,
        anisotropy: 0.7,
      });
      for (const sx of [-1.06, 1.06]) {
        for (const sz of [-1.35, 1.35]) {
          const wMesh = new THREE.Mesh(wheelGeo, wheelMat);
          wMesh.position.set(sx, 0.38, sz);
          g.add(wMesh);
          const rim = new THREE.Mesh(rimGeo, rimMat);
          rim.position.set(sx, 0.38, sz);
          g.add(rim);
        }
      }
      // Ground contact shadow eliminating floating silhouette beneath chassis
      const carShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(2.75, 4.9),
        new THREE.MeshBasicMaterial({
          color: '#000000',
          transparent: true,
          opacity: 0.38,
          depthWrite: false,
        }),
      );
      carShadow.rotation.x = -Math.PI / 2;
      carShadow.position.y = 0.025;
      g.add(carShadow);
    }
  }

  // Compute exact collider volume matching the visible 3D mesh for this world & obstacle type
  const bounds: ObstacleColliderBounds =
    kind === 'low'
      ? isNature
        ? { halfWidth: 1.12, halfDepth: 0.46, bottomY: 0, height: 1.06 }
        : isAbandoned
          ? { halfWidth: 1.08, halfDepth: 0.25, bottomY: 0, height: 1.18 }
          : isHaunted
            ? { halfWidth: 1.1, halfDepth: 0.16, bottomY: 0, height: 1.14 }
            : isCandy
              ? { halfWidth: 1.16, halfDepth: 0.28, bottomY: 0, height: 1.1 }
              : isOcean
                ? { halfWidth: 1.08, halfDepth: 0.3, bottomY: 0, height: 0.96 }
                : isStardust || isCelestial
                  ? { halfWidth: 1.12, halfDepth: 0.22, bottomY: 0, height: 1.16 }
                  : isShadows || isShadow
                    ? { halfWidth: 1.08, halfDepth: 0.28, bottomY: 0, height: 1.06 }
                    : isRoyal
                      ? { halfWidth: 1.1, halfDepth: 0.18, bottomY: 0, height: 1.12 }
                      : { halfWidth: 1.06, halfDepth: 0.18, bottomY: 0, height: 1.16 }
      : kind === 'high'
        ? {
            // Clearance strictly matches the visible lower strip at y=1.475
            halfWidth: 1.24,
            halfDepth: 0.24,
            bottomY: 1.46,
            height: 3.1,
          }
        : kind === 'moving'
          ? isOcean
            ? { halfWidth: 0.68, halfDepth: 0.68, bottomY: 0.3, height: 1.88 }
            : isStardust || isCelestial
              ? { halfWidth: 0.94, halfDepth: 0.62, bottomY: 0.3, height: 2.02 }
              : isShadows || isShadow
                ? { halfWidth: 0.93, halfDepth: 0.62, bottomY: 0.3, height: 2.02 }
                : { halfWidth: 1.08, halfDepth: 0.55, bottomY: 0.5, height: 1.62 }
          : isNature
            ? { halfWidth: 1.09, halfDepth: 1.95, bottomY: 0, height: 2.58 }
            : isStardust || isShadows || isShadow
              ? { halfWidth: 1.01, halfDepth: 1.85, bottomY: 0, height: 2.82 }
              : { halfWidth: 1.16, halfDepth: 2.14, bottomY: 0, height: 2.38 };

  // Ensure uv2 exists for AO maps on all obstacle meshes
  if (obsSet || metSet) {
    g.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        ensureUv2((obj as THREE.Mesh).geometry);
      }
    });
  }

  g.userData.bounds = bounds;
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

/**
 * Signature sculpted 3D Rhythm Note (♪) with cyan→purple→pink gradient luster,
 * dual sound-wave rings, and soft vertical spotlight beacon.
 */
export function buildNoteMesh(_colorHex?: string): THREE.Group {
  const g = new THREE.Group();
  const noteGrad = getNoteGradientTexture();
  const bodyMat = new THREE.MeshStandardMaterial({
    map: noteGrad,
    color: '#ffffff',
    emissive: '#a855f7',
    emissiveMap: noteGrad,
    emissiveIntensity: 0.72,
    roughness: 0.16,
    metalness: 0.68,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: '#f5d0fe',
    emissive: '#ec4899',
    emissiveIntensity: 0.5,
    roughness: 0.2,
    metalness: 0.88,
  });

  // Plump tilted 3D note head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), bodyMat);
  head.scale.set(1.28, 0.88, 0.72);
  head.position.set(-0.14, -0.24, 0);
  head.rotation.z = 0.28;
  g.add(head);

  // Glossy metallic ring collar around note head for crisp silhouette
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 8, 20), rimMat);
  collar.scale.set(1.24, 0.86, 1);
  collar.position.set(-0.14, -0.24, 0);
  collar.rotation.z = 0.28;
  g.add(collar);

  // Tall tapered stem
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 1.06, 10), bodyMat);
  stem.position.set(0.18, 0.22, 0);
  g.add(stem);

  // Sculpted curved eighth-note flag using ExtrudeGeometry
  const flagShape = new THREE.Shape();
  flagShape.moveTo(0, 0);
  flagShape.quadraticCurveTo(0.42, -0.1, 0.5, -0.44);
  flagShape.quadraticCurveTo(0.38, -0.28, 0.02, -0.22);
  flagShape.closePath();
  const flagGeo = new THREE.ExtrudeGeometry(flagShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  flagGeo.translate(0, 0, -0.06);
  const flag = new THREE.Mesh(flagGeo, bodyMat);
  flag.position.set(0.18, 0.72, 0);
  g.add(flag);

  // Small secondary floating accent dot / musical particle
  const dot = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), rimMat);
  dot.position.set(-0.56, 0.36, 0.12);
  g.add(dot);

  // Dual expanding sound-wave rings
  const waves: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const wave = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.036, 8, 28),
      new THREE.MeshBasicMaterial({
        color: i === 0 ? '#22d3ee' : '#ec4899',
        transparent: true,
        opacity: i === 0 ? 0.78 : 0.55,
      }),
    );
    wave.rotation.x = i === 0 ? 0 : Math.PI / 2;
    g.add(wave);
    waves.push(wave);
  }

  // Soft vertical spotlight beacon so rare Rhythm Notes read from far down the road
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.42, 6.2, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#c084fc',
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  beam.position.y = 2.6;
  g.add(beam);

  g.userData = { kind: 'note', waves, dot };
  return g;
}

function makeBadgeSprite(
  symbol: string,
  primaryHex: string,
  secondaryHex: string,
  scale: number,
): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({
    map: getSymbolBadgeTexture(symbol, primaryHex, secondaryHex),
    transparent: true,
    depthWrite: false,
  });
  const s = new THREE.Sprite(mat);
  s.scale.set(scale, scale, 1);
  return s;
}

export function buildPowerUpMesh(type: PowerUpType): THREE.Group {
  const meta = POWERUP_META[type];
  const g = new THREE.Group();

  if (type === 'magnet') {
    // A. COIN MAGNET — large metallic gold horseshoe electromagnet with N/S poles, cyan coils & energy waves
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#b45309',
      emissiveIntensity: 0.28,
      roughness: 0.2,
      metalness: 0.9,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.22,
      metalness: 0.92,
    });
    const coilMat = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#06b6d4',
      emissiveIntensity: 1.05,
      roughness: 0.2,
      metalness: 0.55,
    });

    // Curved U-arch rotated so the open poles point down-forward cleanly
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.155, 12, 24, Math.PI),
      goldMat,
    );
    arch.position.y = 0.08;
    g.add(arch);

    // Twin vertical legs + coils + brushed silver pole tips + bold N/S markings
    for (const [side, letter] of [
      [-1, 'N'],
      [1, 'S'],
    ] as const) {
      const lx = side * 0.46;
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.155, 0.155, 0.48, 12),
        goldMat,
      );
      leg.position.set(lx, -0.16, 0);
      g.add(leg);

      // Silver tip block
      const tip = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.24, 0.32),
        steelMat,
      );
      tip.position.set(lx, -0.46, 0);
      g.add(tip);

      // Front & back N/S plates so readable from any rotation angle
      const plateMat = new THREE.MeshBasicMaterial({
        map: getMagnetPoleTexture(letter, letter === 'N' ? '#22d3ee' : '#f87171'),
      });
      for (const zSign of [-1, 1]) {
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.2), plateMat);
        plate.position.set(lx, -0.46, zSign * 0.165);
        if (zSign < 0) plate.rotation.y = Math.PI;
        g.add(plate);
      }

      // Twin glowing electric cyan electromagnetic coil rings around each arm
      for (const cy of [-0.04, -0.22]) {
        const coil = new THREE.Mesh(
          new THREE.TorusGeometry(0.175, 0.036, 8, 18),
          coilMat,
        );
        coil.rotation.x = Math.PI / 2;
        coil.position.set(lx, cy, 0);
        g.add(coil);
      }
    }

    // Subtle pulsing magnetic energy wave rings emerging from the poles
    const waves: THREE.Mesh[] = [];
    for (let i = 0; i < 2; i++) {
      const wave = new THREE.Mesh(
        new THREE.TorusGeometry(0.56, 0.028, 8, 26),
        new THREE.MeshBasicMaterial({
          color: '#22d3ee',
          transparent: true,
          opacity: 0.72,
        }),
      );
      wave.rotation.x = Math.PI / 2;
      wave.position.y = -0.56;
      g.add(wave);
      waves.push(wave);
    }

    g.scale.setScalar(1.08);
    g.userData = { kind: 'magnet', waves };
    return g;
  }

  if (type === 'shield') {
    // B. SHIELD PULSE — transparent icy-blue hexagonal energy sphere with rotating core & pulsing wave rings
    const hexTex = getHexGridTexture('#38bdf8');
    const shellMat = new THREE.MeshBasicMaterial({
      map: hexTex,
      color: '#bae6fd',
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.64, 22, 18), shellMat);
    g.add(shell);

    const glassMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0ea5e9',
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.22,
      roughness: 0.1,
      metalness: 0.4,
      depthWrite: false,
    });
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.61, 18, 14), glassMat));

    // Inner bright protective faceted core
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({
        color: '#e0f2fe',
        emissive: '#38bdf8',
        emissiveIntensity: 1.05,
        roughness: 0.12,
        metalness: 0.7,
      }),
    );
    g.add(core);

    // Expanding equatorial energy pulse rings
    const waves: THREE.Mesh[] = [];
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.76, 0.032, 8, 28),
        new THREE.MeshBasicMaterial({
          color: i === 0 ? '#7dd3fc' : '#e0f2fe',
          transparent: true,
          opacity: 0.76,
        }),
      );
      ring.rotation.x = i === 0 ? Math.PI / 2.2 : -Math.PI / 3;
      g.add(ring);
      waves.push(ring);
    }

    g.scale.setScalar(1.06);
    g.userData = { kind: 'shield', shell, hexTex, core, waves };
    return g;
  }

  if (type === 'headstart') {
    // C. HEADSTART — futuristic orange/amber/gold rocket propulsion capsule with thrusters & exhaust cone
    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#ea580c',
      emissiveIntensity: 0.25,
      roughness: 0.22,
      metalness: 0.82,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#fde047',
      emissive: '#f59e0b',
      emissiveIntensity: 0.35,
      roughness: 0.18,
      metalness: 0.9,
    });
    const chamberMat = new THREE.MeshStandardMaterial({
      color: '#fff7ed',
      emissive: '#f97316',
      emissiveIntensity: 1.1,
      roughness: 0.15,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.35,
      metalness: 0.8,
    });

    const rocketGroup = new THREE.Group();
    // Sleek forward-tilted launch stance
    rocketGroup.rotation.x = -0.35;

    const hull = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.34, 0.78, 16),
      bodyMat,
    );
    hull.position.y = 0.08;
    rocketGroup.add(hull);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.56, 16), goldMat);
    nose.position.y = 0.75;
    rocketGroup.add(nose);

    // Illuminated energy chamber ring
    const chamber = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.18, 16),
      chamberMat,
    );
    chamber.position.y = 0.22;
    rocketGroup.add(chamber);

    // 3 swept aerodynamic stabilizer fins
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.3), goldMat);
      fin.position.set(Math.sin(ang) * 0.34, -0.18, Math.cos(ang) * 0.34);
      fin.rotation.y = ang;
      fin.rotation.x = 0.28;
      rocketGroup.add(fin);
    }

    // Flared thruster bell
    const nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.28, 0.24, 14),
      darkMat,
    );
    nozzle.position.y = -0.4;
    rocketGroup.add(nozzle);

    // Glowing exhaust plume cone
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.2, 0.68, 12),
      new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.88,
      }),
    );
    flame.rotation.x = Math.PI;
    flame.position.y = -0.82;
    rocketGroup.add(flame);

    g.add(rocketGroup);
    g.scale.setScalar(1.06);
    g.userData = { kind: 'headstart', flame, rocketGroup };
    return g;
  }

  if (type === 'multiplier') {
    // D. SCORE MULTIPLIER — rich violet & magenta faceted crystal diamond with glowing core & floating 2× badge
    const shellMat = new THREE.MeshStandardMaterial({
      color: '#a855f7',
      emissive: '#7e22ce',
      emissiveIntensity: 0.48,
      roughness: 0.14,
      metalness: 0.65,
      transparent: true,
      opacity: 0.78,
    });
    const coreMat = new THREE.MeshStandardMaterial({
      color: '#fdf2f8',
      emissive: '#ec4899',
      emissiveIntensity: 1.25,
      roughness: 0.12,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#ec4899',
      emissive: '#c026d3',
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.88,
    });

    // Tall faceted diamond crystal
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), shellMat);
    crystal.scale.set(0.84, 1.38, 0.84);
    g.add(crystal);

    // Bright pulsing inner core
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), coreMat);
    core.scale.set(0.82, 1.25, 0.82);
    g.add(core);

    // Sleek angled metallic orbit ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.036, 8, 26), trimMat);
    ring.rotation.x = Math.PI / 2.6;
    ring.rotation.y = 0.4;
    g.add(ring);

    // Floating holographic "2×" multiplier badge readable from afar
    const badge = makeBadgeSprite('2×', '#ec4899', '#8b5cf6', 0.82);
    badge.position.set(0, 0.92, 0);
    g.add(badge);

    g.scale.setScalar(1.06);
    g.userData = { kind: 'multiplier', crystal, core, ring, badge };
    return g;
  }

  if (type === 'speed_boost') {
    // E. SPEED BOOST — sleek horizontal aerodynamic orange/red capsule with sharp swept wing fins & speed trails
    const hullMat = new THREE.MeshStandardMaterial({
      color: '#f97316',
      emissive: '#dc2626',
      emissiveIntensity: 0.35,
      roughness: 0.18,
      metalness: 0.78,
    });
    const wingMat = new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#f97316',
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.82,
    });
    const tipMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });

    const pod = new THREE.Group();
    // Point aerodynamic nose toward the player (+Z) or forward (-Z) cleanly angled
    pod.rotation.x = 0.18;

    const capsule = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.24, 0.76, 8, 16),
      hullMat,
    );
    capsule.rotation.x = Math.PI / 2;
    pod.add(capsule);

    const noseStripe = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.34, 12),
      tipMat,
    );
    noseStripe.rotation.x = Math.PI / 2;
    noseStripe.position.z = 0.56;
    pod.add(noseStripe);

    // Sharp swept delta wings
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.42), wingMat);
      wing.position.set(side * 0.46, 0.02, -0.14);
      wing.rotation.y = -side * 0.52;
      wing.rotation.z = side * 0.14;
      pod.add(wing);
    }
    // Vertical dorsal fin
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.38), wingMat);
    fin.position.set(0, 0.24, -0.24);
    fin.rotation.x = -0.38;
    pod.add(fin);

    // Directional glowing speed trail streaks
    const streaks: THREE.Mesh[] = [];
    for (const [sx, sy, len] of [
      [-0.45, 0.1, 0.85],
      [0.45, -0.08, 0.85],
      [0, 0.02, 1.15],
    ] as const) {
      const streak = new THREE.Mesh(
        new THREE.PlaneGeometry(0.08, len),
        new THREE.MeshBasicMaterial({
          color: len > 1 ? '#fef08a' : '#f97316',
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
        }),
      );
      streak.rotation.x = Math.PI / 2;
      streak.position.set(sx, sy, -0.85 - len * 0.3);
      pod.add(streak);
      streaks.push(streak);
    }

    g.add(pod);
    g.scale.setScalar(1.06);
    g.userData = { kind: 'speed_boost', pod, streaks };
    return g;
  }

  if (type === 'double_coins') {
    // Distinct twin interlocked oversized golden star-coins + 2× badge
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#d97706',
      emissiveIntensity: 0.42,
      roughness: 0.18,
      metalness: 0.94,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#f59e0b',
      emissiveIntensity: 0.3,
      roughness: 0.15,
      metalness: 0.96,
    });
    for (const [ox, oy, rz] of [
      [-0.22, -0.06, 0.18],
      [0.22, 0.1, -0.18],
    ] as const) {
      const coin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.1, 20),
        goldMat,
      );
      coin.rotation.x = Math.PI / 2;
      coin.rotation.y = rz;
      coin.position.set(ox, oy, ox < 0 ? 0.08 : -0.08);
      g.add(coin);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 8, 22), rimMat);
      ring.rotation.y = rz;
      ring.position.set(ox, oy, ox < 0 ? 0.08 : -0.08);
      g.add(ring);
    }
    const badge = makeBadgeSprite('2×', '#fbbf24', '#f59e0b', 0.72);
    badge.position.set(0, 0.76, 0);
    g.add(badge);
    g.userData = { kind: 'double_coins', badge };
    return g;
  }

  if (type === 'rhythm_boost') {
    // Sleek circular equalizer crest with 5 animated bouncing cyan/purple bars
    const discMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.25,
      metalness: 0.85,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#06b6d4',
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.65,
    });
    const disc = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.065, 10, 28), rimMat);
    g.add(disc);
    const backing = new THREE.Mesh(new THREE.CircleGeometry(0.56, 22), discMat);
    backing.material.side = THREE.DoubleSide;
    g.add(backing);

    const eqBars: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      const col = i % 2 === 0 ? '#22d3ee' : '#c084fc';
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.42, 0.14),
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 1.0,
          roughness: 0.18,
        }),
      );
      bar.position.set((i - 2) * 0.17, 0, 0);
      g.add(bar);
      eqBars.push(bar);
    }
    g.userData = { kind: 'rhythm_boost', eqBars };
    return g;
  }

  if (type === 'slow_motion') {
    // Futuristic emerald 3D hourglass with suspended glowing sand core
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#a7f3d0',
      emissive: '#10b981',
      emissiveIntensity: 0.42,
      roughness: 0.12,
      metalness: 0.4,
      transparent: true,
      opacity: 0.8,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.22,
      metalness: 0.9,
    });
    const topCone = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.5, 16), glassMat);
    topCone.rotation.x = Math.PI;
    topCone.position.y = 0.26;
    g.add(topCone);
    const botCone = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.5, 16), glassMat);
    botCone.position.y = -0.26;
    g.add(botCone);
    for (const y of [-0.52, 0.52]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.09, 18), capMat);
      cap.position.y = y;
      g.add(cap);
    }
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 10),
      new THREE.MeshBasicMaterial({ color: '#34d399' }),
    );
    g.add(core);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.7, 0.032, 8, 28),
      new THREE.MeshBasicMaterial({ color: '#34d399', transparent: true, opacity: 0.72 }),
    );
    ring.rotation.x = Math.PI / 2.2;
    g.add(ring);
    g.userData = { kind: 'slow_motion', ring, core };
    return g;
  }

  if (type === 'stardust_trail') {
    // Legendary sculpted 5-pointed celestial star prism with lilac-silver orbit ring
    const starShape = new THREE.Shape();
    const spikes = 5;
    const outerR = 0.62;
    const innerR = 0.27;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const ang = (i * Math.PI) / spikes - Math.PI / 2;
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (i === 0) starShape.moveTo(x, y);
      else starShape.lineTo(x, y);
    }
    starShape.closePath();
    const starGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.2,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.05,
      bevelSegments: 2,
    });
    starGeo.translate(0, 0, -0.1);
    const starMat = new THREE.MeshStandardMaterial({
      color: '#f5d0fe',
      emissive: '#c084fc',
      emissiveIntensity: 0.78,
      roughness: 0.14,
      metalness: 0.85,
    });
    const star = new THREE.Mesh(starGeo, starMat);
    g.add(star);

    const orbit = new THREE.Mesh(
      new THREE.TorusGeometry(0.78, 0.032, 8, 28),
      new THREE.MeshBasicMaterial({ color: '#f8fafc', transparent: true, opacity: 0.72 }),
    );
    orbit.rotation.x = Math.PI / 2.5;
    g.add(orbit);
    g.scale.setScalar(1.05);
    g.userData = { kind: 'stardust_trail', orbit, star };
    return g;
  }

  if (type === 'zipline') {
    const frameMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.22,
      metalness: 0.88,
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: meta.color,
      emissive: meta.color,
      emissiveIntensity: 1.05,
      roughness: 0.16,
      metalness: 0.45,
    });
    for (const sx of [-0.46, 0.46]) {
      const pylon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.1, 0.92, 10),
        frameMat,
      );
      pylon.position.set(sx, 0, 0);
      pylon.rotation.z = sx < 0 ? -0.22 : 0.22;
      g.add(pylon);
    }
    const cable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 1.38, 12),
      glowMat,
    );
    cable.rotation.z = Math.PI / 2;
    cable.position.y = 0.42;
    g.add(cable);
    const pulley = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.06, 10, 20),
      glowMat,
    );
    pulley.position.y = 0.22;
    g.add(pulley);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), frameMat);
    core.position.y = -0.14;
    g.add(core);
    const aura = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.032, 8, 26),
      new THREE.MeshBasicMaterial({ color: meta.color, transparent: true, opacity: 0.65 }),
    );
    aura.rotation.x = Math.PI / 2;
    aura.position.y = -0.28;
    g.add(aura);
    g.userData = { kind: 'zipline' };
    return g;
  }

  // Kinetic Spring — stacked glowing energy coils & launch chevron
  const baseMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.35,
    metalness: 0.82,
  });
  const coilMat = new THREE.MeshStandardMaterial({
    color: meta.color,
    emissive: meta.color,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    metalness: 0.65,
  });
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.68, 0.14, 20),
    baseMat,
  );
  base.position.y = -0.34;
  g.add(base);
  for (let i = 0; i < 3; i++) {
    const coil = new THREE.Mesh(
      new THREE.TorusGeometry(0.42 - i * 0.04, 0.055, 8, 22),
      coilMat,
    );
    coil.rotation.x = Math.PI / 2;
    coil.position.y = -0.18 + i * 0.2;
    g.add(coil);
  }
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.52, 0.44, 0.12, 20),
    new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      emissive: meta.color,
      emissiveIntensity: 0.62,
      roughness: 0.22,
      metalness: 0.7,
    }),
  );
  cap.position.y = 0.38;
  g.add(cap);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.32, 6), coilMat);
  arrow.position.y = 0.68;
  g.add(arrow);
  g.userData = { kind: 'spring' };
  return g;
}

export function buildZiplineWorldRig(env: EnvironmentConfig): {
  group: THREE.Group;
  cableMat: THREE.MeshStandardMaterial;
  harnessGroup: THREE.Group;
  cableMesh: THREE.Mesh;
} {
  const group = new THREE.Group();
  const cableMat = new THREE.MeshStandardMaterial({
    color: env.accentPrimary,
    emissive: env.accentPrimary,
    emissiveIntensity: 1.55,
    roughness: 0.15,
    metalness: 0.6,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: env.accentSecondary,
    emissive: env.accentSecondary,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    metalness: 0.8,
  });

  // Glowing overhead zipline cable extending far down the running corridor
  const cableMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 165, 10),
    cableMat,
  );
  cableMesh.rotation.x = Math.PI / 2;
  cableMesh.position.set(0, 1.92, -62);
  group.add(cableMesh);

  // Secondary parallel guide rail for futuristic depth
  for (const sx of [-0.36, 0.36]) {
    const rail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 165, 6),
      secondaryMat,
    );
    rail.rotation.x = Math.PI / 2;
    rail.position.set(sx, 2.02, -62);
    group.add(rail);
  }

  // Magnetic harness assembly clamped around the overhead cable
  const harnessGroup = new THREE.Group();
  const clamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.32, 0.62),
    new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.2,
      metalness: 0.88,
    }),
  );
  clamp.position.set(0, 1.92, 0);
  harnessGroup.add(clamp);

  const magRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.048, 8, 22),
    cableMat,
  );
  magRing.position.set(0, 1.92, 0);
  harnessGroup.add(magRing);

  // Tether line down to player's shoulders
  const tether = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 0.72, 6),
    secondaryMat,
  );
  tether.position.set(0, 1.54, 0);
  harnessGroup.add(tether);

  // Glowing wing handle grip
  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.96, 8),
    cableMat,
  );
  grip.rotation.z = Math.PI / 2;
  grip.position.set(0, 1.24, 0);
  harnessGroup.add(grip);

  group.add(harnessGroup);
  group.visible = false;
  return { group, cableMat, harnessGroup, cableMesh };
}

export function buildSpringPadVisual(colorHex: string): THREE.Group {
  const g = new THREE.Group();
  const coilMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 1.35,
    roughness: 0.2,
    metalness: 0.55,
  });
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.35, 0.16, 24),
    new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.35,
      metalness: 0.8,
    }),
  );
  base.position.y = 0.08;
  g.add(base);
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.88 - i * 0.08, 0.075, 8, 24),
      coilMat,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.2 + i * 0.24;
    g.add(ring);
  }
  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.82, 0.14, 24),
    coilMat,
  );
  top.position.y = 0.82;
  g.add(top);
  g.visible = false;
  return g;
}

const CHEST_RARITY_PALETTES = {
  Common: { body: '#334155', trim: '#94a3b8', glow: '#38bdf8' },
  Rare: { body: '#1e3a8a', trim: '#60a5fa', glow: '#38bdf8' },
  Epic: { body: '#581c87', trim: '#e879f9', glow: '#c084fc' },
  Legendary: { body: '#3b0764', trim: '#fde047', glow: '#f59e0b' },
  Mythic: { body: '#18181b', trim: '#f472b6', glow: '#fde047' },
} as const;

/**
 * Premium rectangular futuristic treasure chest for Hoverboard Mystery Boxes.
 * Features hinged vaulted lid, metallic corner armor, front cyber clasp lock,
 * glowing interior seam, and a floating holographic "?" emblem.
 */
export function buildMysteryBoxMesh(
  rarity: keyof typeof CHEST_RARITY_PALETTES = 'Legendary',
): THREE.Group {
  const pal = CHEST_RARITY_PALETTES[rarity] ?? CHEST_RARITY_PALETTES.Legendary;
  const g = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: pal.body,
    emissive: pal.body,
    emissiveIntensity: 0.28,
    roughness: 0.24,
    metalness: 0.68,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: pal.trim,
    emissive: pal.glow,
    emissiveIntensity: 0.42,
    roughness: 0.16,
    metalness: 0.94,
  });
  const seamMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: pal.glow,
    emissiveIntensity: 1.15,
    roughness: 0.15,
  });

  // Lower rectangular chest hull (wider than tall — unmistakable chest silhouette)
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.56, 0.78), bodyMat);
  hull.position.y = -0.14;
  hull.castShadow = true;
  g.add(hull);

  // Corner armor brackets
  for (const sx of [-0.57, 0.57]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.6, 0.82), trimMat);
    strap.position.set(sx, -0.14, 0);
    g.add(strap);
  }
  const baseLip = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.08, 0.84), trimMat);
  baseLip.position.y = -0.4;
  g.add(baseLip);

  // Glowing horizontal interior energy seam right under the lid
  const seam = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.07, 0.8), seamMat);
  seam.position.y = 0.15;
  g.add(seam);

  // Front cyber clasp lock
  const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.1), trimMat);
  lockPlate.position.set(0, 0.1, 0.41);
  g.add(lockPlate);
  const lockCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), seamMat);
  lockCore.position.set(0, 0.1, 0.47);
  g.add(lockCore);

  // Vaulted hinged lid group (pivots around back edge during opening animation!)
  const lid = new THREE.Group();
  lid.position.set(0, 0.16, -0.39);
  const lidTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.39, 0.39, 1.18, 12, 1, false, 0, Math.PI),
    bodyMat,
  );
  lidTop.rotation.z = Math.PI / 2;
  lidTop.rotation.x = -Math.PI / 2;
  lidTop.position.set(0, 0, 0.39);
  lid.add(lidTop);
  for (const sx of [-0.57, 0.57]) {
    const lidStrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.415, 0.415, 0.11, 12, 1, false, 0, Math.PI),
      trimMat,
    );
    lidStrap.rotation.z = Math.PI / 2;
    lidStrap.rotation.x = -Math.PI / 2;
    lidStrap.position.set(sx, 0, 0.39);
    lid.add(lidStrap);
  }
  const lidCrest = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 0.14), seamMat);
  lidCrest.position.set(0, 0.39, 0.39);
  lid.add(lidCrest);
  g.add(lid);

  // Floating holographic "?" symbol hovering above the chest
  const holo = makeBadgeSprite('?', pal.glow, pal.trim, 0.72);
  holo.position.set(0, 0.96, 0);
  g.add(holo);

  // Soft pulsing base energy ring
  const pulseRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.92, 0.04, 8, 28),
    new THREE.MeshBasicMaterial({
      color: pal.glow,
      transparent: true,
      opacity: 0.72,
    }),
  );
  pulseRing.rotation.x = Math.PI / 2;
  pulseRing.position.y = -0.44;
  g.add(pulseRing);

  g.userData = { kind: 'mystery', lid, holo, waves: [pulseRing], glowColor: pal.glow };
  return g;
}

/**
 * Unique multi-part 3D architecture & props for all 10 worlds.
 */
export function buildSideProp(
  env: EnvironmentConfig,
  winTex: THREE.Texture,
  side: number,
  index: number,
  billboardTexs?: THREE.Texture[],
  pbrMaps?: { building?: PbrMapSet; detail?: PbrMapSet },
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
  const altGlow = index % 2 === 0 ? env.accentSecondary : env.accentPrimary;

  switch (env.ambientType) {
    case 'neon_metropolis': {
      const style = index % 4;
      const baseShade = index % 3 === 0 ? '#111827' : index % 3 === 1 ? '#1e1b38' : '#0f172a';
      const darkTrimMat = new THREE.MeshStandardMaterial({
        color: baseShade,
        roughness: 0.42,
        metalness: 0.62,
      });
      const bMat = new THREE.MeshStandardMaterial({
        map: winTex,
        roughness: 0.34,
        metalness: 0.52,
        emissive: new THREE.Color(glowColor),
        emissiveMap: winTex,
        emissiveIntensity: 0.54,
      });
      const trimMat = new THREE.MeshStandardMaterial({
        color: glowColor,
        emissive: glowColor,
        emissiveIntensity: 0.92,
        roughness: 0.22,
        metalness: 0.65,
      });
      const altTrimMat = new THREE.MeshStandardMaterial({
        color: altGlow,
        emissive: altGlow,
        emissiveIntensity: 0.85,
        roughness: 0.24,
        metalness: 0.6,
      });
      // Subtle recessed furnished interior parallax depth & base grime grounding on city facades
      applyInteriorParallaxWindows(bMat, '#fde68a', glowColor, 0.42);
      applyHeightGrimeBlend(darkTrimMat, '#0b1020', 1.8, 0.36);
      reactiveMats.push(bMat, trimMat);

      if (style === 0) {
        // Stepped skyscraper with podium base, setback upper tower, cornice & twin rooftop spire
        const w = 4.8 + ((index * 3) % 2) * 0.8;
        const h1 = 9 + ((index * 5) % 6);
        const h2 = 6 + ((index * 3) % 7);
        const podium = new THREE.Mesh(new THREE.BoxGeometry(w + 1.1, 2.2, 5.4), darkTrimMat);
        podium.position.y = 1.1;
        g.add(podium);
        const lower = new THREE.Mesh(new THREE.BoxGeometry(w, h1, 4.6), bMat);
        lower.position.y = h1 / 2 + 2.0;
        g.add(lower);
        const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.34, 4.95), trimMat);
        band.position.y = h1 + 2.0;
        g.add(band);
        const upper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, h2, 3.4), bMat);
        upper.position.y = h1 + 2.1 + h2 / 2;
        g.add(upper);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.76, 0.3, 3.7), altTrimMat);
        cap.position.y = h1 + h2 + 2.2;
        g.add(cap);
        for (const sx of [-0.65, 0.65]) {
          const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, 3.8, 6), darkTrimMat);
          mast.position.set(sx, h1 + h2 + 4.1, 0);
          g.add(mast);
          const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), trimMat);
          beacon.position.set(sx, h1 + h2 + 6.0, 0);
          g.add(beacon);
        }
      } else if (style === 1) {
        // Futuristic glass monolith with angled architectural side fin & glowing crown ring
        const h = 15 + ((index * 7) % 13);
        const w = 4.4 + ((index * 2) % 2) * 0.6;
        const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, 4.8), bMat);
        body.position.y = h / 2;
        g.add(body);
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.55, h * 0.92, 5.2), darkTrimMat);
        fin.position.set(-side * (w / 2 + 0.18), h * 0.46, 0);
        g.add(fin);
        const edgeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.16, h * 0.88, 0.2), trimMat);
        edgeGlow.position.set(-side * (w / 2 + 0.44), h * 0.46, 2.1);
        g.add(edgeGlow);
        const crown = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.14, 8, 20), altTrimMat);
        crown.rotation.x = Math.PI / 2;
        crown.position.y = h + 0.55;
        g.add(crown);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 5.0, 1.35), trimMat);
        blade.position.set(-side * (w / 2 + 0.68), h * 0.58, 1.0);
        g.add(blade);
      } else if (style === 2) {
        // Twin-tower plaza complex (no road crossing — strictly outside road corridor)
        const base = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.6, 5.6), darkTrimMat);
        base.position.y = 1.3;
        g.add(base);
        const hA = 13 + ((index * 3) % 8);
        const hB = 9 + ((index * 5) % 6);
        const tA = new THREE.Mesh(new THREE.BoxGeometry(2.3, hA, 3.8), bMat);
        tA.position.set(side * 1.4, hA / 2 + 2.5, -0.6);
        g.add(tA);
        const tB = new THREE.Mesh(new THREE.BoxGeometry(2.2, hB, 3.2), bMat);
        tB.position.set(-side * 1.45, hB / 2 + 2.5, 0.9);
        g.add(tB);
        const capA = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.28, 4.0), trimMat);
        capA.position.set(side * 1.4, hA + 2.6, -0.6);
        g.add(capA);
        const capB = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.28, 3.4), altTrimMat);
        capB.position.set(-side * 1.45, hB + 2.6, 0.9);
        g.add(capB);
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 3.6, 6), trimMat);
        spire.position.set(side * 1.4, hA + 4.5, -0.6);
        g.add(spire);
      } else {
        // Media tower with sleek geometric holographic billboard panel facing toward player
        const h = 13 + ((index * 5) % 10);
        const w = 5.0;
        const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, 4.5), bMat);
        body.position.y = h / 2;
        g.add(body);
        const ledge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.4, 4.9), darkTrimMat);
        ledge.position.y = h * 0.62;
        g.add(ledge);
        const bbTex =
          billboardTexs && billboardTexs.length > 0
            ? billboardTexs[index % billboardTexs.length]
            : null;
        const screenMat = new THREE.MeshBasicMaterial({
          map: bbTex ?? undefined,
          color: bbTex ? '#ffffff' : glowColor,
          transparent: true,
          opacity: 0.92,
        });
        const frame = new THREE.Mesh(new THREE.BoxGeometry(3.85, 2.05, 0.22), trimMat);
        frame.position.set(-side * (w / 2 + 0.35), h * 0.56, 1.35);
        frame.rotation.y = side * 0.42;
        g.add(frame);
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(3.55, 1.78), screenMat);
        screen.position.set(0, 0, 0.13);
        frame.add(screen);
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 4.2, 6), darkTrimMat);
        mast.position.set(0, h + 2.1, 0);
        g.add(mast);
        const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), altTrimMat);
        tip.position.set(0, h + 4.25, 0);
        g.add(tip);
      }

      shakeKind = 'building';
      break;
    }

    case 'celestial_gardens': {
      // Floating island with glowing silver waterfall strip, halo ring & celestial blossom
      const island = new THREE.Mesh(
        new THREE.ConeGeometry(2.6, 2.4, 8),
        new THREE.MeshStandardMaterial({ color: '#433878', roughness: 0.55 }),
      );
      island.rotation.x = Math.PI;
      island.position.y = 3.6;
      g.add(island);
      const waterfall = new THREE.Mesh(
        new THREE.PlaneGeometry(0.85, 4.2),
        new THREE.MeshBasicMaterial({
          color: '#e0f2fe',
          transparent: true,
          opacity: 0.52,
          side: THREE.DoubleSide,
        }),
      );
      waterfall.position.set(-side * 1.4, 1.8, 0.4);
      g.add(waterfall);
      const blossomMat = new THREE.MeshStandardMaterial({
        color: glowColor,
        emissive: glowColor,
        emissiveIntensity: 0.88,
        roughness: 0.22,
      });
      const blossom = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 1), blossomMat);
      blossom.position.y = 5.4;
      g.add(blossom);
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(1.9, 0.06, 6, 24),
        new THREE.MeshBasicMaterial({ color: altGlow, transparent: true, opacity: 0.55 }),
      );
      halo.rotation.x = Math.PI / 2.2;
      halo.position.y = 5.4;
      g.add(halo);
      reactiveMats.push(blossomMat);
      shakeKind = 'float';
      break;
    }

    case 'stardust_eternity': {
      // Exclusive floating ivory-lavender island, translucent glass terrace, sky waterfall,
      // slender celestial spire tower, crystal cluster & floating golden-pink blossom ring
      const islandMat = new THREE.MeshStandardMaterial({
        color: '#ede9fe',
        roughness: 0.42,
        metalness: 0.14,
      });
      const baseCone = new THREE.Mesh(new THREE.ConeGeometry(2.85, 3.2, 8), islandMat);
      baseCone.rotation.x = Math.PI;
      baseCone.position.y = 3.0;
      g.add(baseCone);

      const glassDeck = new THREE.Mesh(
        new THREE.CylinderGeometry(2.95, 2.75, 0.28, 12),
        new THREE.MeshStandardMaterial({
          color: '#f5d0fe',
          emissive: '#f5d0fe',
          emissiveIntensity: 0.35,
          transparent: true,
          opacity: 0.78,
          roughness: 0.12,
          metalness: 0.45,
        }),
      );
      glassDeck.position.y = 4.68;
      g.add(glassDeck);

      // Shimmering cascading sky waterfall
      const wfMat = new THREE.MeshBasicMaterial({
        color: '#f5f3ff',
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
      });
      const wf = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 5.2), wfMat);
      wf.position.set(-side * 1.6, 2.15, 0.45);
      g.add(wf);

      // Slender celestial ivory spire tower with champagne-gold halo
      const towerMat = new THREE.MeshStandardMaterial({
        color: '#f8fafc',
        emissive: '#e9d5ff',
        emissiveIntensity: 0.18,
        roughness: 0.24,
        metalness: 0.35,
      });
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.92, 6.2 + (index % 2) * 1.8, 10), towerMat);
      tower.position.set(side * 0.35, 7.6, -0.2);
      g.add(tower);

      const goldMat = new THREE.MeshStandardMaterial({
        color: '#fde68a',
        emissive: '#fde68a',
        emissiveIntensity: 0.92,
        roughness: 0.2,
        metalness: 0.85,
      });
      const spireTop = new THREE.Mesh(new THREE.ConeGeometry(0.44, 2.2, 8), goldMat);
      spireTop.position.set(side * 0.35, 11.4 + (index % 2) * 1.8, -0.2);
      g.add(spireTop);

      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(2.35, 0.065, 8, 28),
        new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0.72 }),
      );
      halo.rotation.x = Math.PI / 2.2;
      halo.position.set(0, 6.9, 0);
      g.add(halo);

      // Delicate floating lavender-pink petal crystal orbs (butterfly/blossom suggestion)
      const petalMat = new THREE.MeshStandardMaterial({
        color: '#fbcfe8',
        emissive: '#f9a8d4',
        emissiveIntensity: 0.95,
      });
      for (let k = 0; k < 3; k++) {
        const ang = (k / 3) * Math.PI * 2;
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), petalMat);
        orb.position.set(Math.cos(ang) * 2.1, 6.1 + k * 0.65, Math.sin(ang) * 1.8);
        g.add(orb);
      }
      reactiveMats.push(goldMat, petalMat);
      shakeKind = 'float';
      break;
    }

    case 'shadows_realm': {
      // Exclusive floating obsidian Gothic castle fragment, broken spires, glowing violet/crimson cracks & twisted dark tree
      const obsMat = new THREE.MeshStandardMaterial({
        color: '#090912',
        roughness: 0.28,
        metalness: 0.78,
      });
      const baseRock = new THREE.Mesh(new THREE.ConeGeometry(2.7, 3.4, 7), obsMat);
      baseRock.rotation.x = Math.PI;
      baseRock.position.y = 2.8;
      g.add(baseRock);

      // Broken Gothic keep & tall jagged spire
      const keepH = 7.6 + (index % 3) * 2.1;
      const keep = new THREE.Mesh(new THREE.BoxGeometry(2.8, keepH, 2.8), obsMat);
      keep.position.set(side * 0.25, 4.4 + keepH * 0.42, 0);
      g.add(keep);

      const gothicSpire = new THREE.Mesh(new THREE.ConeGeometry(1.55, 4.6, 4), obsMat);
      gothicSpire.position.set(side * 0.25, 4.4 + keepH + 1.4, 0);
      gothicSpire.rotation.y = Math.PI / 4;
      g.add(gothicSpire);

      // Glowing violet & restrained crimson fissures along the obsidian keep
      const crackMat = new THREE.MeshStandardMaterial({
        color: index % 2 === 0 ? '#a855f7' : '#dc2626',
        emissive: index % 2 === 0 ? '#9333ea' : '#dc2626',
        emissiveIntensity: 1.25,
      });
      const crack = new THREE.Mesh(new THREE.BoxGeometry(0.14, keepH * 0.72, 2.9), crackMat);
      crack.position.set(side * 0.25, 4.4 + keepH * 0.36, 0);
      crack.rotation.z = side * 0.14;
      g.add(crack);

      // Twisted dark tree silhouette clinging beside the castle rock
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 4.2, 6), obsMat);
      limb.position.set(-side * 1.95, 5.1, 0.35);
      limb.rotation.z = side * 0.42;
      g.add(limb);

      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.15, 2.4, 5), obsMat);
      branch.position.set(-side * 2.55, 6.9, 0.55);
      branch.rotation.z = -side * 0.65;
      g.add(branch);

      // Hovering violet eclipse shard
      const shardMat = new THREE.MeshStandardMaterial({
        color: '#c084fc',
        emissive: '#7c3aed',
        emissiveIntensity: 1.35,
      });
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), shardMat);
      shard.position.set(-side * 2.2, 8.2, 0);
      g.add(shard);
      reactiveMats.push(crackMat, shardMat);
      shakeKind = 'spire';
      break;
    }

    case 'shadow_realm': {
      // Jagged black obsidian monolith & floating shadow shard
      const rockMat = new THREE.MeshStandardMaterial({
        color: '#09090b',
        roughness: 0.32,
        metalness: 0.74,
      });
      const spire = new THREE.Mesh(new THREE.ConeGeometry(1.8, 12 + (index % 3) * 3, 5), rockMat);
      spire.position.y = 6 + (index % 3) * 1.5;
      g.add(spire);
      const subSpire = new THREE.Mesh(new THREE.ConeGeometry(0.95, 5.5, 5), rockMat);
      subSpire.position.set(side * 1.5, 2.75, 0.8);
      subSpire.rotation.z = -side * 0.14;
      g.add(subSpire);
      const orbMat = new THREE.MeshStandardMaterial({
        color: '#e2e8f0',
        emissive: '#94a3b8',
        emissiveIntensity: 1.1,
      });
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), orbMat);
      shard.position.set(-side * 2.2, 4.8, 0);
      g.add(shard);
      reactiveMats.push(orbMat);
      shakeKind = 'spire';
      break;
    }

    case 'haunted_district': {
      // Abandoned crooked Victorian house + roof finial + flickering amber street lamp
      const house = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 8.8, 4.4),
        new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.82 }),
      );
      house.position.y = 4.4;
      g.add(house);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(3.4, 3.2, 4),
        new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.9 }),
      );
      roof.position.y = 10.2;
      roof.rotation.y = Math.PI / 4;
      g.add(roof);
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.14, 4.6, 8),
        new THREE.MeshStandardMaterial({ color: '#27272a', metalness: 0.65 }),
      );
      pole.position.set(-side * 2.9, 2.3, 0);
      g.add(pole);
      const lampMat = new THREE.MeshStandardMaterial({
        color: '#fb923c',
        emissive: '#fb923c',
        emissiveIntensity: 1.2,
      });
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), lampMat);
      lamp.position.set(-side * 2.9, 4.75, 0);
      g.add(lamp);
      reactiveMats.push(lampMat);
      shakeKind = 'lamp';
      break;
    }

    case 'enchanted_forest': {
      // Multi-cluster mossy canopy tree + glowing oversized mushroom
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.34, 0.64, 6.2, 9),
        new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.9 }),
      );
      trunk.position.y = 3.1;
      g.add(trunk);
      const leafMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.72 });
      const crown = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 10), leafMat);
      crown.position.y = 6.3;
      g.add(crown);
      const sideCrown = new THREE.Mesh(new THREE.SphereGeometry(1.55, 10, 8), leafMat);
      sideCrown.position.set(side * 1.35, 5.4, -0.5);
      g.add(sideCrown);
      const shroomStem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.34, 1.8, 10),
        new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.6 }),
      );
      shroomStem.position.set(-side * 1.9, 0.9, 0.7);
      g.add(shroomStem);
      const capMat = new THREE.MeshStandardMaterial({
        color: glowColor,
        emissive: glowColor,
        emissiveIntensity: 0.9,
      });
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), capMat);
      cap.position.set(-side * 1.9, 1.75, 0.7);
      g.add(cap);
      reactiveMats.push(capMat);
      shakeKind = 'tree';
      break;
    }

    case 'abandoned_world': {
      // Cracked concrete ruin + overgrown vine mass
      const slabMat = new THREE.MeshStandardMaterial({ color: '#57534e', roughness: 0.92 });
      const tower = new THREE.Mesh(new THREE.BoxGeometry(3.8, 6.5 + (index % 3) * 2.2, 3.8), slabMat);
      tower.position.y = 3.25 + (index % 3) * 1.1;
      tower.rotation.z = side * 0.08;
      g.add(tower);
      const vineMat = new THREE.MeshStandardMaterial({ color: '#4d7c0f', roughness: 0.85 });
      const vine = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 0), vineMat);
      vine.position.set(-side * 1.8, 1.8, 0.8);
      g.add(vine);
      const beaconMat = new THREE.MeshStandardMaterial({
        color: '#f59e0b',
        emissive: '#f59e0b',
        emissiveIntensity: 0.85,
      });
      const light = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), beaconMat);
      light.position.set(-side * 1.9, 6.2, 0);
      g.add(light);
      reactiveMats.push(beaconMat);
      shakeKind = 'building';
      break;
    }

    case 'candy_dreamland': {
      // Giant swirling lollipop & pastel macaron pillar
      const stick = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 5.2, 10),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 }),
      );
      stick.position.y = 2.6;
      g.add(stick);
      const candyMat = new THREE.MeshStandardMaterial({
        color: glowColor,
        emissive: glowColor,
        emissiveIntensity: 0.45,
        roughness: 0.2,
      });
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 0.65, 22), candyMat);
      disc.rotation.z = Math.PI / 2;
      disc.position.y = 5.4;
      g.add(disc);
      const swirl = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.22, 8, 20), candyMat);
      swirl.rotation.y = Math.PI / 2;
      swirl.position.set(-side * 0.35, 5.4, 0);
      g.add(swirl);
      reactiveMats.push(candyMat);
      shakeKind = 'wheel';
      break;
    }

    case 'ocean_depths': {
      // Underwater coral pillar & drifting bioluminescent jellyfish
      const coralMat = new THREE.MeshStandardMaterial({
        color: glowColor,
        emissive: glowColor,
        emissiveIntensity: 0.95,
        roughness: 0.3,
      });
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.6, 5.8, 8), coralMat);
      stalk.position.y = 2.9;
      g.add(stalk);
      const jellyBell = new THREE.Mesh(
        new THREE.SphereGeometry(1.05, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
        new THREE.MeshStandardMaterial({
          color: '#38bdf8',
          emissive: '#2dd4bf',
          emissiveIntensity: 0.95,
          transparent: true,
          opacity: 0.78,
        }),
      );
      jellyBell.position.set(-side * 1.4, 5.8, 0.6);
      g.add(jellyBell);
      reactiveMats.push(coralMat);
      shakeKind = 'float';
      break;
    }

    case 'royal_nocturne': {
      // Grand marble palace tower with stepped gold cornice, dome, finial & chandelier lamp
      const h = 10.6 + (index % 3) * 2.2;
      const palace = new THREE.Mesh(
        new THREE.BoxGeometry(4.6, h, 4.4),
        new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.48, metalness: 0.25 }),
      );
      palace.position.y = h / 2;
      g.add(palace);
      const goldMat = new THREE.MeshStandardMaterial({
        color: '#fbbf24',
        emissive: '#d97706',
        emissiveIntensity: 0.55,
        roughness: 0.22,
        metalness: 0.85,
      });
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(5.05, 0.42, 4.85), goldMat);
      cornice.position.y = h + 0.1;
      g.add(cornice);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(2.05, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
        new THREE.MeshStandardMaterial({ color: '#1c1917', metalness: 0.68, roughness: 0.3 }),
      );
      dome.position.y = h + 0.3;
      g.add(dome);
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.8, 8), goldMat);
      finial.position.y = h + 3.1;
      g.add(finial);
      const globeMat = new THREE.MeshStandardMaterial({
        color: '#fef08a',
        emissive: '#fbbf24',
        emissiveIntensity: 1.2,
      });
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 12), globeMat);
      lamp.position.set(-side * 2.95, 5.0, 0);
      g.add(lamp);
      reactiveMats.push(globeMat, goldMat);
      shakeKind = 'lamp';
      break;
    }

    default: {
      // Cosmic Frontier — ringed alien planet + sci-fi orbital base pylon
      const planetMat = new THREE.MeshStandardMaterial({
        color: glowColor,
        emissive: glowColor,
        emissiveIntensity: 0.52,
        roughness: 0.34,
        metalness: 0.38,
      });
      const pylon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.72, 3.6, 8),
        new THREE.MeshStandardMaterial({ color: '#1e1b4b', metalness: 0.7, roughness: 0.3 }),
      );
      pylon.position.y = 1.8;
      g.add(pylon);
      const planet = new THREE.Mesh(new THREE.SphereGeometry(2.0 + (index % 2) * 0.6, 18, 16), planetMat);
      planet.position.y = 6.2;
      g.add(planet);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(3.1, 0.16, 6, 30),
        new THREE.MeshStandardMaterial({
          color: env.accentSecondary,
          emissive: env.accentSecondary,
          emissiveIntensity: 0.75,
        }),
      );
      ring.position.y = 6.2;
      ring.rotation.x = Math.PI / 2.4;
      g.add(ring);
      reactiveMats.push(planetMat);
      shakeKind = 'float';
      break;
    }
  }

  // Uniform PBR enrichment across all 12 worlds: facade normal/roughness/AO/metalness,
  // restrained Fresnel edge highlights on dark/metallic spires, and backlit SSS on organic foliage/candy.
  if (pbrMaps?.building || pbrMaps?.detail) {
    const bSet = pbrMaps.building ?? pbrMaps.detail!;
    const dSet = pbrMaps.detail ?? pbrMaps.building!;
    const seenMats = new Set<THREE.Material>();
    const isOrganicWorld =
      env.ambientType === 'enchanted_forest' ||
      env.ambientType === 'candy_dreamland' ||
      env.ambientType === 'celestial_gardens';
    g.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mat = mesh.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;
      if (mat.transparent) return;
      ensureUv2(mesh.geometry);
      if (seenMats.has(mat)) return;
      seenMats.add(mat);

      if (mat.map === winTex) {
        mat.normalMap = bSet.normalMap;
        mat.normalScale = new THREE.Vector2(0.55, 0.55);
        mat.roughnessMap = bSet.roughnessMap;
        mat.aoMap = bSet.aoMap;
        mat.aoMapIntensity = 0.52;
        if (bSet.metalnessMap) {
          mat.metalnessMap = bSet.metalnessMap;
          mat.metalness = 1.0;
        }
        mat.needsUpdate = true;
      } else if (mat.emissiveIntensity < 0.35 && !mat.map) {
        mat.normalMap = dSet.normalMap;
        mat.normalScale = new THREE.Vector2(0.45, 0.45);
        mat.roughnessMap = dSet.roughnessMap;
        mat.aoMap = dSet.aoMap;
        mat.aoMapIntensity = 0.45;
        if (isOrganicWorld || shakeKind === 'tree') {
          applySubsurfaceScattering(mat, env.accentPrimary, 0.18);
        } else if (
          env.ambientType === 'shadows_realm' ||
          env.ambientType === 'stardust_eternity' ||
          env.ambientType === 'cosmic_frontier' ||
          env.ambientType === 'neon_metropolis'
        ) {
          applyFresnelRim(mat, env.rimLightColor, 0.22, 3.2);
        }
        mat.needsUpdate = true;
      }
    });
  }

  return { group: g, reactiveMats, dance, shakeKind };
}

/**
 * Layered distant skyline / ridge silhouettes sitting far behind the track.
 * Leaves the central sky valley open so the horizon feels expansive and dramatic.
 */
export function buildSkylineBackdrop(env: EnvironmentConfig): THREE.Group {
  const group = new THREE.Group();
  const isCity =
    env.ambientType === 'neon_metropolis' ||
    env.ambientType === 'royal_nocturne' ||
    env.ambientType === 'haunted_district' ||
    env.ambientType === 'abandoned_world';

  const layers = [
    { z: -144, color: env.fogColor, darken: 0.52, heightBase: 14, heightVar: 26, count: 22 },
    { z: -168, color: env.skyBottom, darken: 0.38, heightBase: 18, heightVar: 34, count: 26 },
  ];

  for (let l = 0; l < layers.length; l++) {
    const cfg = layers[l];
    const col = new THREE.Color(cfg.color).multiplyScalar(cfg.darken);
    const mat = new THREE.MeshBasicMaterial({ color: col, fog: true });
    const glowMat = new THREE.MeshBasicMaterial({
      color: l === 0 ? env.accentPrimary : env.accentSecondary,
      transparent: true,
      opacity: l === 0 ? 0.35 : 0.22,
      fog: true,
    });

    for (let i = 0; i < cfg.count; i++) {
      const t = i / (cfg.count - 1);
      const x = (t - 0.5) * 210;
      // Keep central sky corridor gracefully lower so sun/moon & track vanish cleanly
      const centerDip = Math.min(1, Math.abs(x) / 34);
      const h = (cfg.heightBase + Math.abs(Math.sin(i * 1.9 + l * 2.1)) * cfg.heightVar) * (0.4 + 0.65 * centerDip);
      const w = 6 + ((i * 7 + l * 3) % 6) * 1.4;

      if (isCity) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 4), mat);
        b.position.set(x, h / 2 - 1, cfg.z - (i % 2) * 4);
        group.add(b);
        // Subtle rooftop accent line on select distant towers
        if (i % 3 === 0 && centerDip > 0.35) {
          const strip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.85, 0.38, 4.1), glowMat);
          strip.position.set(x, h - 1.2, cfg.z - (i % 2) * 4);
          group.add(strip);
        }
      } else if (env.ambientType === 'stardust_eternity') {
        const lift = 6 + (i % 3) * 5;
        const isl = new THREE.Mesh(new THREE.ConeGeometry(w * 0.65, h * 0.72, 6), mat);
        isl.rotation.x = Math.PI;
        isl.position.set(x, lift, cfg.z - (i % 2) * 5);
        group.add(isl);
        const pal = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.18, w * 0.36, h * 0.68, 6), mat);
        pal.position.set(x, lift + h * 0.45, cfg.z - (i % 2) * 5);
        group.add(pal);
      } else if (env.ambientType === 'shadows_realm') {
        const spire = new THREE.Mesh(new THREE.ConeGeometry(w * 0.68, h * 1.22, 4), mat);
        spire.position.set(x, h * 0.56 - 2, cfg.z - (i % 2) * 5);
        spire.rotation.y = Math.PI / 4;
        group.add(spire);
        if (i % 4 === 0 && centerDip > 0.32) {
          const edge = new THREE.Mesh(new THREE.BoxGeometry(0.45, h * 0.5, 0.45), glowMat);
          edge.position.set(x, h * 0.48, cfg.z - (i % 2) * 5 + 2);
          group.add(edge);
        }
      } else {
        const spire = new THREE.Mesh(new THREE.ConeGeometry(w * 0.85, h * 1.05, 5), mat);
        spire.position.set(x, h * 0.45 - 1.5, cfg.z - (i % 2) * 5);
        group.add(spire);
      }
    }
  }

  return group;
}

export interface FlyingCraftEntry {
  group: THREE.Group;
  speed: number;
  dir: number;
  baseY: number;
  phase: number;
}

/**
 * Lightweight distant flying traffic / ambient gliders crossing high in the far sky.
 */
export function buildFlyingTraffic(env: EnvironmentConfig): FlyingCraftEntry[] {
  const entries: FlyingCraftEntry[] = [];
  const count =
    env.ambientType === 'neon_metropolis' ||
    env.ambientType === 'cosmic_frontier' ||
    env.ambientType === 'stardust_eternity'
      ? 10
      : env.ambientType === 'shadows_realm'
        ? 6
        : 5;
  const hullGeo = new THREE.BoxGeometry(1.3, 0.24, 0.42);
  const trailGeo = new THREE.PlaneGeometry(3.8, 0.14);
  const hullMat = new THREE.MeshBasicMaterial({ color: '#0f172a', fog: false });
  const headMat = new THREE.MeshBasicMaterial({ color: '#f8fafc', fog: false });
  const tailMatA = new THREE.MeshBasicMaterial({
    color: env.accentPrimary,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    fog: false,
  });
  const tailMatB = new THREE.MeshBasicMaterial({
    color: env.accentSecondary,
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
    fog: false,
  });

  for (let i = 0; i < count; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    const g = new THREE.Group();
    const hull = new THREE.Mesh(hullGeo, hullMat);
    g.add(hull);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), headMat);
    nose.position.set(dir * 0.72, 0, 0);
    g.add(nose);
    const trail = new THREE.Mesh(trailGeo, i % 2 === 0 ? tailMatA : tailMatB);
    trail.position.set(-dir * 2.45, 0, 0);
    g.add(trail);

    const baseY = 15 + (i % 5) * 4.2;
    const x = -78 + ((i * 23) % 156);
    const z = -72 - (i % 6) * 11;
    g.position.set(x, baseY, z);

    entries.push({
      group: g,
      speed: 7 + (i % 4) * 3.1,
      dir,
      baseY,
      phase: i * 1.15,
    });
  }

  return entries;
}
