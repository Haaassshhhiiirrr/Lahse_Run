import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildPlayerRig } from '../game/models';
import { createContactShadowTexture } from '../game/textures';
import { CharacterConfig } from '../game/types';

/**
 * Lightweight rotating 3D showcase viewer for the Characters drawer.
 * Displays the selected character's real composite 3D model, orbiting VFX,
 * and flowing hair/cloak silhouette — especially dramatic for Stardust & Shadow.
 */
export function CharacterPreview3D({ character }: { character: CharacterConfig }) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = (() => {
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

    const w = mount.clientWidth || 260;
    const h = mount.clientHeight || 260;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'default',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(38, w / Math.max(1, h), 0.1, 40);
    camera.position.set(0, 1.55, 4.4);
    camera.lookAt(0, 1.05, 0);

    const hemi = new THREE.HemisphereLight('#e0e7ff', '#1e1b4b', 1.15);
    scene.add(hemi);
    const key = new THREE.DirectionalLight('#fff7ed', 2.0);
    key.position.set(4, 6, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight(
      character.isSuperLegendary ? character.accentColor : '#67e8f9',
      character.isSuperLegendary ? 2.2 : 1.35,
    );
    rim.position.set(-4, 3, -4);
    scene.add(rim);

    // Subtle glowing pedestal disc
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.32, 0.14, 28),
      new THREE.MeshStandardMaterial({
        color: character.id === 'shadow' ? '#09090b' : '#1e293b',
        roughness: 0.35,
        metalness: 0.72,
      }),
    );
    pedestal.position.y = -0.07;
    scene.add(pedestal);

    const pedRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.032, 8, 36),
      new THREE.MeshBasicMaterial({
        color: character.accentColor,
      }),
    );
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.y = 0.01;
    scene.add(pedRing);

    const shadowTex = createContactShadowTexture();
    const rig = buildPlayerRig(character, shadowTex);
    rig.root.rotation.y = Math.PI; // Face toward camera
    scene.add(rig.root);

    let frameId = 0;
    let disposed = false;
    let angle = Math.PI * 0.85;
    let last = performance.now();

    const draw = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      angle += dt * 0.65;
      rig.root.rotation.y = angle;
      rig.body.position.y = Math.sin(now * 0.0024) * 0.05;
      rig.orbitGroup.rotation.y += dt * 1.8;
      for (let i = 0; i < rig.flowingParts.length; i++) {
        rig.flowingParts[i].rotation.x = 0.18 + Math.sin(now * 0.003 + i) * 0.09;
      }
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (gl && gl.fenceSync) {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) {
              if (sync) gl.deleteSync(sync);
              return;
            }
            const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (state === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(draw, 110);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } else {
          frameId = window.setTimeout(draw, 120);
        }
      } else {
        frameId = requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      shadowTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [character]);

  return (
    <div
      ref={mountRef}
      className="w-full h-56 sm:h-64 rounded-xl overflow-hidden relative"
      style={{
        background:
          character.id === 'stardust'
            ? 'radial-gradient(circle at 50% 35%, rgba(167,139,250,0.34), rgba(15,23,42,0.92) 72%)'
            : character.id === 'shadow'
              ? 'radial-gradient(circle at 50% 35%, rgba(148,163,184,0.22), rgba(3,4,8,0.96) 72%)'
              : `radial-gradient(circle at 50% 35%, ${character.primaryColor}33, rgba(11,14,24,0.92) 75%)`,
      }}
    />
  );
}
