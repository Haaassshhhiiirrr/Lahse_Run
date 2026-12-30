import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildHoverboardMesh } from '../game/hoverboards';
import { PbrTextureLibrary } from '../game/pbrTextures';
import { HoverboardConfig } from '../game/types';

/**
 * Interactive rotatable 3D showcase viewer for the 20 Hoverboards collection.
 * Supports mouse & touch drag rotation plus idle gentle hover levitation.
 */
export function HoverboardPreview3D({ board }: { board: HoverboardConfig }) {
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

    const w = mount.clientWidth || 300;
    const h = mount.clientHeight || 220;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'default',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, w / Math.max(1, h), 0.1, 30);
    camera.position.set(0, 1.45, 3.6);
    camera.lookAt(0, 0.16, 0);

    scene.add(new THREE.HemisphereLight('#e0e7ff', '#0f172a', 1.1));
    const key = new THREE.DirectionalLight('#fff7ed', 2.0);
    key.position.set(4, 5, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(board.accentColor, 2.2);
    rim.position.set(-4, 2, -3);
    scene.add(rim);

    // Sleek glowing hover pedestal ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.025, 8, 40),
      new THREE.MeshBasicMaterial({ color: board.accentColor }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.25;
    scene.add(ring);

    const pbrLib = new PbrTextureLibrary(renderer.capabilities.getMaxAnisotropy(), 'high');
    const bundle = buildHoverboardMesh(board, pbrLib.get('brushed_metal'));
    bundle.group.position.y = 0.14;
    scene.add(bundle.group);

    // Interactive drag-to-rotate state
    let yaw = 0.55;
    let pitch = 0.16;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      yaw += (e.clientX - lastX) * 0.012;
      pitch = Math.max(-0.35, Math.min(0.65, pitch + (e.clientY - lastY) * 0.008));
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onUp = () => {
      dragging = false;
    };

    const el = renderer.domElement;
    el.style.cursor = 'grab';
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let frameId = 0;
    let disposed = false;
    let last = performance.now();

    const draw = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;

      if (!dragging) yaw += dt * 0.72;
      bundle.group.rotation.y = yaw;
      bundle.group.rotation.x = pitch;
      bundle.group.position.y = 0.14 + Math.sin(now * 0.0028) * 0.06;
      for (let i = 0; i < bundle.orbitParts.length; i++) {
        bundle.orbitParts[i].rotation.y += dt * (i === 0 ? 1.1 : -1.8);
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
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      pbrLib.dispose();
      renderer.dispose();
      if (el.parentNode === mount) {
        mount.removeChild(el);
      }
    };
  }, [board]);

  return (
    <div
      ref={mountRef}
      className="w-full h-52 sm:h-56 rounded-xl overflow-hidden relative select-none touch-none"
      style={{
        background: `radial-gradient(circle at 50% 42%, ${board.accentColor}2e, rgba(9,11,20,0.95) 75%)`,
      }}
    >
      <span className="absolute bottom-2 right-2.5 text-[10px] text-slate-300/70 pointer-events-none">
        Drag to rotate
      </span>
    </div>
  );
}
