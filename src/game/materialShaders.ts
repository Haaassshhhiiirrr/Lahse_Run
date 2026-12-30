import * as THREE from 'three';
import { EnvironmentConfig, GraphicsQuality } from './types';
import { WorldVisualProfile } from './pbrTextures';

export interface RimShaderUniforms {
  uRimColor: { value: THREE.Color };
  uRimStrength: { value: number };
  uRimPower: { value: number };
}

/**
 * Injects restrained view-dependent Fresnel rim lighting into any
 * MeshStandardMaterial or MeshPhysicalMaterial via onBeforeCompile.
 * Zero extra draw calls, double-compile safe via customProgramCacheKey.
 */
export function applyFresnelRim(
  mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  colorHex: string,
  strength = 0.34,
  power = 3.2,
): RimShaderUniforms {
  const uniforms: RimShaderUniforms = {
    uRimColor: { value: new THREE.Color(colorHex) },
    uRimStrength: { value: strength },
    uRimPower: { value: power },
  };
  mat.userData.rimUniforms = uniforms;
  mat.customProgramCacheKey = () => 'lahse-fresnel-rim-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = uniforms.uRimColor;
    shader.uniforms.uRimStrength = uniforms.uRimStrength;
    shader.uniforms.uRimPower = uniforms.uRimPower;

    shader.fragmentShader =
      `uniform vec3 uRimColor;\nuniform float uRimStrength;\nuniform float uRimPower;\n` +
      shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      {
        vec3 rimN = normalize(normal);
        vec3 rimV = normalize(vViewPosition);
        float rimF = pow(1.0 - clamp(abs(dot(rimN, rimV)), 0.0, 1.0), uRimPower);
        gl_FragColor.rgb += uRimColor * rimF * uRimStrength;
      }
      #include <dithering_fragment>
      `,
    );
  };
  return uniforms;
}

/**
 * Injects subtle backlit subsurface scattering (SSS) glow for thin/organic
 * materials such as fabric, silk gowns, foliage, flowers, flags, and candy.
 * Natural wrap-light falloff — never washes out into flat neon.
 */
export function applySubsurfaceScattering(
  mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  tintHex: string,
  strength = 0.28,
): void {
  const uSssColor = { value: new THREE.Color(tintHex) };
  const uSssStrength = { value: strength };
  mat.userData.sssUniforms = { uSssColor, uSssStrength };
  mat.customProgramCacheKey = () => 'lahse-sss-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSssColor = uSssColor;
    shader.uniforms.uSssStrength = uSssStrength;

    shader.fragmentShader =
      `uniform vec3 uSssColor;\nuniform float uSssStrength;\n` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      {
        vec3 sssN = normalize(normal);
        vec3 sssV = normalize(vViewPosition);
        vec3 backDir = normalize(vec3(-0.35, 0.45, -1.0));
        float backScatter = pow(clamp(dot(sssV, -backDir), 0.0, 1.0), 3.0);
        float edgeWrap = pow(1.0 - clamp(abs(dot(sssN, sssV)), 0.0, 1.0), 1.8);
        float sss = (0.32 + 0.68 * backScatter) * (0.25 + 0.75 * edgeWrap);
        gl_FragColor.rgb += uSssColor * sss * uSssStrength;
      }
      #include <dithering_fragment>
      `,
    );
  };
}

/**
 * Kajiya-Kay dual-lobe anisotropic strand highlight for realistic layered hair.
 * Produces crisp silky bands shifting organically with view and head motion.
 */
export function applyAnisotropicHairShader(
  mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  highlightHex: string,
  strength = 0.45,
): void {
  const uHairTint = { value: new THREE.Color(highlightHex) };
  const uHairStr = { value: strength };
  mat.userData.hairUniforms = { uHairTint, uHairStr };
  mat.customProgramCacheKey = () => 'lahse-aniso-hair-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uHairTint = uHairTint;
    shader.uniforms.uHairStr = uHairStr;
    shader.fragmentShader =
      `uniform vec3 uHairTint;\nuniform float uHairStr;\n` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      {
        vec3 hN = normalize(normal);
        vec3 hV = normalize(vViewPosition);
        // Approximate strand tangent along vertical flow
        vec3 hT = normalize(vec3(0.0, 1.0, 0.0) - hN * hN.y + vec3(0.0001));
        vec3 hL = normalize(vec3(0.38, 0.72, 0.58));
        vec3 hH = normalize(hL + hV);
        vec3 tShift1 = normalize(hT + hN * 0.14);
        vec3 tShift2 = normalize(hT - hN * 0.18);
        float dot1 = dot(tShift1, hH);
        float dot2 = dot(tShift2, hH);
        float sin1 = sqrt(max(0.0, 1.0 - dot1 * dot1));
        float sin2 = sqrt(max(0.0, 1.0 - dot2 * dot2));
        float spec1 = pow(sin1, 42.0) * 0.85;
        float spec2 = pow(sin2, 14.0) * 0.35;
        float rim = pow(1.0 - clamp(abs(dot(hN, hV)), 0.0, 1.0), 3.0) * 0.4;
        gl_FragColor.rgb += (vec3(1.0) * spec1 + uHairTint * (spec2 + rim)) * uHairStr;
      }
      #include <dithering_fragment>
      `,
    );
  };
}

/**
 * Lightweight GPU vertex wind sway for loose capes, ribbons, hems, and trailing hair.
 * Zero CPU allocations per frame.
 */
export interface ClothSwayUniforms {
  uTime: { value: number };
  uAmp: { value: number };
}

export function applyClothWindSway(
  mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  amplitude = 0.045,
): ClothSwayUniforms {
  const uniforms: ClothSwayUniforms = {
    uTime: { value: 0 },
    uAmp: { value: amplitude },
  };
  mat.userData.clothSwayUniforms = uniforms;
  mat.customProgramCacheKey = () => 'lahse-cloth-sway-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uAmp = uniforms.uAmp;
    shader.vertexShader =
      `uniform float uTime;\nuniform float uAmp;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      {
        float weight = clamp(1.0 - (position.y + 0.55) / 1.1, 0.0, 1.0);
        float flutter = sin(uTime * 5.8 + position.x * 5.2 + position.y * 4.0) * 0.65
                      + sin(uTime * 9.4 + position.y * 7.8) * 0.35;
        transformed.z += flutter * uAmp * weight * weight;
        transformed.x += cos(uTime * 4.1 + position.y * 4.6) * uAmp * 0.35 * weight;
      }
      `,
    );
  };
  return uniforms;
}

/**
 * Subtle height-based dust, grime, or moss contact blending near surfaces.
 * Keeps lower wall corners and curbs grounded without harsh seam lines.
 */
export function applyHeightGrimeBlend(
  mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  grimeHex: string,
  maxHeight = 1.6,
  strength = 0.34,
): void {
  const uGrimeColor = { value: new THREE.Color(grimeHex) };
  const uGrimeHeight = { value: Math.max(0.2, maxHeight) };
  const uGrimeStr = { value: strength };
  mat.customProgramCacheKey = () => 'lahse-height-grime-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGrimeColor = uGrimeColor;
    shader.uniforms.uGrimeHeight = uGrimeHeight;
    shader.uniforms.uGrimeStr = uGrimeStr;
    shader.vertexShader = `varying float vLocalGrimeY;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vLocalGrimeY = position.y;
      `,
    );
    shader.fragmentShader =
      `varying float vLocalGrimeY;\nuniform vec3 uGrimeColor;\nuniform float uGrimeHeight;\nuniform float uGrimeStr;\n` +
      shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      {
        float gMask = 1.0 - smoothstep(-0.2, uGrimeHeight, vLocalGrimeY);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * 0.55 + uGrimeColor * 0.45, gMask * uGrimeStr);
      }
      #include <dithering_fragment>
      `,
    );
  };
}

/**
 * Fast parallax interior window projection for distant skyscraper facades.
 * Simulates lit furnished room depth without extra geometry or multi-pass cost.
 */
export function applyInteriorParallaxWindows(
  mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  warmHex: string,
  accentHex: string,
  intensity = 0.55,
): void {
  const uWinWarm = { value: new THREE.Color(warmHex) };
  const uWinAccent = { value: new THREE.Color(accentHex) };
  const uWinInt = { value: intensity };
  mat.customProgramCacheKey = () => 'lahse-parallax-win-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWinWarm = uWinWarm;
    shader.uniforms.uWinAccent = uWinAccent;
    shader.uniforms.uWinInt = uWinInt;
    shader.vertexShader = `varying vec2 vWinUv;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      #ifdef USE_UV
        vWinUv = uv;
      #else
        vWinUv = vec2(position.x * 0.25 + position.z * 0.25, position.y * 0.16);
      #endif
      `,
    );
    shader.fragmentShader =
      `varying vec2 vWinUv;\nuniform vec3 uWinWarm;\nuniform vec3 uWinAccent;\nuniform float uWinInt;\n` +
      shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      {
        vec2 grid = vec2(8.0, 12.0);
        vec2 cellId = floor(vWinUv * grid);
        vec2 cellUv = fract(vWinUv * grid);
        float inGlass = step(0.14, cellUv.x) * step(cellUv.x, 0.86) * step(0.2, cellUv.y) * step(cellUv.y, 0.86);
        float hash = fract(sin(dot(cellId, vec2(127.1, 311.7))) * 43758.5453);
        float lit = step(0.46, hash);
        vec3 vDir = normalize(vViewPosition);
        // Subtle parallax shift simulating recessed room depth behind glass
        vec2 roomUv = (cellUv - 0.5) * 1.4 + vDir.xy * 0.22;
        float ceilingGlow = smoothstep(0.4, -0.35, roomUv.y);
        float roomBox = smoothstep(0.85, 0.15, abs(roomUv.x));
        vec3 tint = mix(uWinWarm, uWinAccent, step(0.76, hash));
        gl_FragColor.rgb += tint * (inGlass * lit * ceilingGlow * roomBox) * uWinInt;
      }
      #include <dithering_fragment>
      `,
    );
  };
}


export interface AtmosphericMotesRig {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  dispose: () => void;
}

/**
 * GPU-animated atmospheric dust, embers, bubbles, spores, or stardust motes.
 * Zero per-frame JS allocations — only uTime uniform updates each frame.
 */
export function createAtmosphericMotes(
  profile: WorldVisualProfile,
  quality: GraphicsQuality,
): AtmosphericMotesRig {
  const scale =
    quality === 'low' ? 0.35 : quality === 'medium' ? 0.6 : quality === 'high' ? 0.85 : 1.0;
  const count = Math.max(16, Math.round(profile.moteCount * scale));

  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);
  const mixColors = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    // Keep motes framing the track corridor (subtle outside & gently above lane)
    const sideBias = Math.random() < 0.7 ? (Math.random() < 0.5 ? -1 : 1) * (4.5 + Math.random() * 20) : (Math.random() - 0.5) * 14;
    positions[i * 3] = sideBias;
    positions[i * 3 + 1] = 0.6 + Math.random() * 14.5;
    positions[i * 3 + 2] = 6 - Math.random() * 120;

    seeds[i * 3] = Math.random() * Math.PI * 2;
    seeds[i * 3 + 1] = 0.65 + Math.random() * 1.1; // size factor
    seeds[i * 3 + 2] = 0.5 + Math.random() * 1.2; // speed factor
    mixColors[i] = Math.random();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
  geo.setAttribute('aColorMix', new THREE.BufferAttribute(mixColors, 1));

  const baseSize =
    profile.moteStyle === 'bubble'
      ? 10.5
      : profile.moteStyle === 'stardust'
        ? 9.5
        : profile.moteStyle === 'ember'
          ? 8.5
          : 7.5;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: profile.moteSpeed },
      uColorA: { value: new THREE.Color(profile.moteColor) },
      uColorB: { value: new THREE.Color(profile.moteAltColor) },
      uBaseSize: { value: baseSize },
      uOpacity: {
        value:
          profile.moteStyle === 'dust'
            ? 0.42
            : profile.moteStyle === 'bubble'
              ? 0.46
              : 0.62,
      },
      uRise: { value: profile.moteStyle === 'bubble' || profile.moteStyle === 'ember' ? 1.0 : 0.2 },
    },
    vertexShader: `
      attribute vec3 aSeed;
      attribute float aColorMix;
      uniform float uTime;
      uniform float uSpeed;
      uniform float uBaseSize;
      uniform float uRise;
      varying float vMix;
      varying float vAlpha;

      void main() {
        vec3 p = position;
        float t = uTime * uSpeed * aSeed.z + aSeed.x;
        p.x += sin(t * 0.9) * 0.85;
        p.y = mod(p.y + uTime * uRise * aSeed.z * 0.9, 15.0) + 0.5;
        p.z = mod(p.z + uTime * 2.4 * uSpeed + 114.0, 120.0) - 114.0;
        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(uBaseSize * aSeed.y * (18.0 / max(4.0, -mvPos.z)), 1.5, 14.0);
        gl_Position = projectionMatrix * mvPos;
        vMix = aColorMix;
        float distFade = smoothstep(-115.0, -75.0, p.z) * smoothstep(8.0, -6.0, p.z);
        vAlpha = distFade * (0.55 + 0.45 * sin(t * 2.2));
      }
    `,
    fragmentShader: `
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uOpacity;
      varying float vMix;
      varying float vAlpha;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float soft = pow(1.0 - d * 2.0, 1.85);
        vec3 col = mix(uColorA, uColorB, vMix);
        gl_FragColor = vec4(col, soft * uOpacity * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: profile.moteStyle === 'dust' ? THREE.NormalBlending : THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;

  return {
    points,
    material,
    dispose: () => {
      geo.dispose();
      material.dispose();
    },
  };
}

export interface VolumetricHazeRig {
  group: THREE.Group;
  shafts: THREE.Mesh[];
  dispose: () => void;
}

/**
 * Lightweight volumetric depth haze curtains & diagonal horizon light shafts.
 * Strictly placed behind/outside the main running lane so gameplay sightlines stay crisp.
 */
export function createVolumetricHazeRig(
  env: EnvironmentConfig,
  profile: WorldVisualProfile,
  hazeTex: THREE.Texture,
  shaftTex: THREE.Texture,
  quality: GraphicsQuality,
): VolumetricHazeRig {
  const group = new THREE.Group();
  const shafts: THREE.Mesh[] = [];
  const opacityScale =
    quality === 'low' ? 0.55 : quality === 'medium' ? 0.78 : quality === 'high' ? 1.0 : 1.1;

  // Two soft horizon atmospheric haze blankets flanking the vanishing point
  const hazeGeo = new THREE.PlaneGeometry(140, 44);
  const hazeMat = new THREE.MeshBasicMaterial({
    color: profile.hazeColor,
    map: hazeTex,
    transparent: true,
    opacity: profile.hazeOpacity * opacityScale,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const hazeNear = new THREE.Mesh(hazeGeo, hazeMat);
  hazeNear.position.set(0, 11, -110);
  group.add(hazeNear);

  const hazeFar = new THREE.Mesh(hazeGeo, hazeMat);
  hazeFar.position.set(0, 18, -162);
  hazeFar.scale.set(1.45, 1.3, 1);
  group.add(hazeFar);

  // Subtle angled volumetric god-rays / light shafts in upper sky flanking the lane
  const shaftCount = quality === 'low' ? 2 : quality === 'medium' ? 3 : 5;
  const shaftGeo = new THREE.PlaneGeometry(14, 62);
  const shaftMat = new THREE.MeshBasicMaterial({
    color: env.keyLightColor,
    map: shaftTex,
    transparent: true,
    opacity: (env.ambientType === 'abandoned_world' || env.ambientType === 'enchanted_forest' ? 0.13 : 0.085) * opacityScale,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });

  for (let i = 0; i < shaftCount; i++) {
    const t = i / Math.max(1, shaftCount - 1) - 0.5;
    const mesh = new THREE.Mesh(shaftGeo, shaftMat);
    mesh.position.set(t * 92 + (i % 2 === 0 ? -12 : 12), 26, -98 - (i % 3) * 20);
    mesh.rotation.z = -0.28 + t * 0.12;
    mesh.userData.baseRotZ = mesh.rotation.z;
    mesh.userData.phase = i * 1.4;
    group.add(mesh);
    shafts.push(mesh);
  }

  return {
    group,
    shafts,
    dispose: () => {
      hazeGeo.dispose();
      hazeMat.dispose();
      shaftGeo.dispose();
      shaftMat.dispose();
    },
  };
}
