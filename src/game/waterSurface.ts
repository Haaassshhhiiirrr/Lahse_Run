import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { GraphicsQuality } from './types';
import { WorldVisualProfile } from './pbrTextures';

export interface WaterSurfaceRig {
  group: THREE.Group;
  update: (timeSec: number) => void;
  dispose: () => void;
  usesPlanarReflection: boolean;
}

/**
 * Builds flanking reflective water surfaces (never covering the running deck)
 * with animated dual-layer GLSL caustics and Fresnel sky sheen.
 * - `high` / `ultra` (non-software WebGL): half-res planar `Reflector` underneath
 *   a translucent animated caustic + Fresnel wave surface.
 * - `low` / `medium` / software WebGL: single-pass GLSL approximation with fake
 *   Fresnel sky reflection & animated caustics (zero extra render pass).
 */
export function createWaterSurfaceRig(
  profile: WorldVisualProfile,
  skyBottomHex: string,
  waterNormalTex: THREE.Texture,
  quality: GraphicsQuality,
  isSoftwareGl: boolean,
): WaterSurfaceRig {
  const group = new THREE.Group();
  const usesPlanarReflection =
    !isSoftwareGl && (quality === 'high' || quality === 'ultra');

  const reflectors: Reflector[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Two flanking ocean/mirror planes beside the track (track corridor stays clear at |x| <= 5.4)
  const wingWidth = 115;
  const wingLength = 310;
  const waterY = -0.22;
  const wingCenters = [-63, 63];

  const shaderMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uNormalMap: { value: waterNormalTex },
      uTint: { value: new THREE.Color(profile.waterTint) },
      uDeepColor: { value: new THREE.Color(profile.waterDeepColor) },
      uCausticColor: { value: new THREE.Color(profile.waterCausticColor) },
      uSkyColor: { value: new THREE.Color(skyBottomHex) },
      uOpacity: { value: usesPlanarReflection ? 0.62 : 0.94 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform sampler2D uNormalMap;
      uniform vec3 uTint;
      uniform vec3 uDeepColor;
      uniform vec3 uCausticColor;
      uniform vec3 uSkyColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float causticPattern(vec2 p, float t) {
        vec2 n1 = texture2D(uNormalMap, p * 0.65 + vec2(t * 0.032, t * 0.018)).rg * 2.0 - 1.0;
        vec2 n2 = texture2D(uNormalMap, p * 0.95 - vec2(t * 0.025, -t * 0.028)).rg * 2.0 - 1.0;
        float c = abs(sin((p.x + n1.x * 0.45) * 4.2 + t * 0.6) * cos((p.y + n2.y * 0.45) * 4.2 - t * 0.45));
        return pow(clamp(c, 0.0, 1.0), 4.0);
      }

      void main() {
        vec2 tileUv = vec2(vWorldPos.x * 0.06, vWorldPos.z * 0.06);
        vec3 nA = texture2D(uNormalMap, tileUv + vec2(uTime * 0.022, uTime * 0.014)).rgb * 2.0 - 1.0;
        vec3 nB = texture2D(uNormalMap, tileUv * 1.45 - vec2(uTime * 0.018, -uTime * 0.021)).rgb * 2.0 - 1.0;
        vec3 n = normalize(vec3((nA.xy + nB.xy) * 0.45, 1.0));
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        // Planar normal faces +Y
        float fresnel = pow(1.0 - clamp(abs(dot(normalize(vec3(n.x * 0.4, 1.0, n.y * 0.4)), viewDir)), 0.0, 1.0), 3.0);

        float caustics = causticPattern(tileUv * 2.2, uTime);
        float nearTrack = smoothstep(32.0, 5.5, abs(vWorldPos.x));
        vec3 base = mix(uDeepColor, uTint, 0.25 + fresnel * 0.55);
        // Fake Fresnel sky glint for crisp depth even when planar reflector is disabled
        base = mix(base, uSkyColor * 0.85, fresnel * 0.55);
        // Dynamic subtle underwater caustic light near the submerged road flank
        base += uCausticColor * caustics * (0.28 + nearTrack * 0.34);

        // Distance fog blend
        float dist = length(vWorldPos.xz);
        float fogFade = smoothstep(45.0, 185.0, dist);
        base = mix(base, uSkyColor * 0.42, fogFade * 0.65);

        gl_FragColor = vec4(base, uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
  materials.push(shaderMat);

  const res = quality === 'ultra' ? 768 : 512;

  for (const cx of wingCenters) {
    if (usesPlanarReflection) {
      const reflGeo = new THREE.PlaneGeometry(wingWidth, wingLength);
      geometries.push(reflGeo);
      const reflector = new Reflector(reflGeo, {
        clipBias: 0.004,
        textureWidth: res,
        textureHeight: res,
        color: new THREE.Color(profile.waterTint).multiplyScalar(0.75).getHex(),
      });
      reflector.rotation.x = -Math.PI / 2;
      reflector.position.set(cx, waterY - 0.04, -78);
      group.add(reflector);
      reflectors.push(reflector);
    }

    const overlayGeo = new THREE.PlaneGeometry(wingWidth, wingLength);
    geometries.push(overlayGeo);
    const overlay = new THREE.Mesh(overlayGeo, shaderMat);
    overlay.rotation.x = -Math.PI / 2;
    overlay.position.set(cx, waterY, -78);
    group.add(overlay);
  }

  return {
    group,
    usesPlanarReflection,
    update: (timeSec: number) => {
      shaderMat.uniforms.uTime.value = timeSec;
    },
    dispose: () => {
      for (const r of reflectors) {
        r.getRenderTarget().dispose();
        r.dispose();
      }
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
