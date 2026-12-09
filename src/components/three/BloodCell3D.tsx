import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  createCellAlbedoTexture,
  createCellSurfaceTexture,
  createErythrocyteGeometry,
} from '../../three/bloodCellGeometry';
import {
  createVisibilityController,
  getQualityProfile,
  scheduleAfterDraw,
} from '../../three/performanceEngine';
import type { BloodGroup } from '../../types/lifelink';

const _dummy = new THREE.Object3D();

interface BloodCell3DProps {
  bloodGroup?: BloodGroup;
  heightClass?: string;
  interactive?: boolean;
  caption?: string;
}

/**
 * Reusable PBR 3D Erythrocyte Specimen Viewport.
 * Optimizations:
 * - InstancedMesh for A / B / Rh(D) surface antigen receptors (3 draw calls instead of 30)
 * - Auto-pauses completely when scrolled offscreen via IntersectionObserver + visibilitychange
 * - Adaptive 3-tier geometry & cached procedural textures
 */
export function BloodCell3D({
  bloodGroup = 'O+',
  heightClass = 'h-64',
  interactive = true,
  caption,
}: BloodCell3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const groupRef = useRef<BloodGroup>(bloodGroup);
  const dirtyRef = useRef(true);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    groupRef.current = bloodGroup;
    dirtyRef.current = true;
  }, [bloodGroup]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const quality = getQualityProfile();
    if (!quality.webglAvailable) {
      setFallback(true);
      return;
    }

    const width = Math.max(container.clientWidth, 200);
    const height = Math.max(container.clientHeight, 200);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b090a);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 30);
    camera.position.set(0, 1.05, 4.1);
    camera.lookAt(0, 0, 0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: quality.antialias,
        powerPreference: 'high-performance',
        stencil: false,
      });
    } catch {
      setFallback(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.maxDpr));
    renderer.setSize(width, height);

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(canvas);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0xf5f3f4, 0x161a1d, 0.48));
    const key = new THREE.DirectionalLight(0xffffff, 1.95);
    key.position.set(4, 5, 5);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xe5383b, 2.3);
    rim.position.set(-5, -1.5, -4);
    scene.add(rim);

    const cellGroup = new THREE.Group();
    scene.add(cellGroup);

    const albedoTex = createCellAlbedoTexture(quality.textureSize);
    const bumpTex = createCellSurfaceTexture(quality.textureSize);

    const cellGeo = createErythrocyteGeometry(
      1.25,
      quality.tier === 'LOW' ? 24 : 38,
      quality.tier === 'LOW' ? 14 : 22
    );
    const cellMat = quality.usePhysicalClearcoat
      ? new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          map: albedoTex,
          roughness: 0.25,
          metalness: 0.05,
          clearcoat: 0.82,
          clearcoatRoughness: 0.16,
          sheen: 0.52,
          sheenColor: new THREE.Color(0xe5383b),
          bumpMap: bumpTex,
          bumpScale: 0.022,
        })
      : new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: albedoTex,
          roughness: 0.28,
          metalness: 0.08,
          bumpMap: bumpTex,
          bumpScale: 0.02,
        });
    const cellMesh = new THREE.Mesh(cellGeo, cellMat);
    cellGroup.add(cellMesh);

    const ringGeo = new THREE.TorusGeometry(1.56, 0.008, 6, 56);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xd3d3d3,
      transparent: true,
      opacity: 0.2,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2;
    cellGroup.add(ringMesh);

    // Instanced ABO / Rh(D) surface antigen receptors (3 draw calls total)
    const aGeo = new THREE.ConeGeometry(0.055, 0.18, 10);
    const aMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.25 });
    const bGeo = new THREE.SphereGeometry(0.062, 10, 10);
    const bMat = new THREE.MeshStandardMaterial({ color: 0xe5383b, roughness: 0.25, metalness: 0.35 });
    const rhGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.22, 8);
    const rhMat = new THREE.MeshStandardMaterial({ color: 0xd3d3d3, roughness: 0.3, metalness: 0.7 });

    const aInstanced = new THREE.InstancedMesh(aGeo, aMat, 12);
    const bInstanced = new THREE.InstancedMesh(bGeo, bMat, 12);
    const rhInstanced = new THREE.InstancedMesh(rhGeo, rhMat, 6);

    let rhIdx = 0;
    for (let i = 0; i < 12; i++) {
      const theta = (i / 12) * Math.PI * 2;
      _dummy.position.set(Math.cos(theta) * 1.26, 0.12, Math.sin(theta) * 1.26);
      _dummy.rotation.set(Math.sin(theta) * 0.9, 0, -Math.cos(theta) * 0.9);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      aInstanced.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(Math.cos(theta + 0.26) * 1.28, -0.1, Math.sin(theta + 0.26) * 1.28);
      _dummy.rotation.set(0, 0, 0);
      _dummy.updateMatrix();
      bInstanced.setMatrixAt(i, _dummy.matrix);

      if (i % 2 === 0 && rhIdx < 6) {
        _dummy.position.set(Math.cos(theta + 0.13) * 1.04, 0.34, Math.sin(theta + 0.13) * 1.04);
        _dummy.rotation.set(0, 0, 0);
        _dummy.updateMatrix();
        rhInstanced.setMatrixAt(rhIdx++, _dummy.matrix);
      }
    }
    aInstanced.instanceMatrix.needsUpdate = true;
    bInstanced.instanceMatrix.needsUpdate = true;
    rhInstanced.instanceMatrix.needsUpdate = true;
    cellGroup.add(aInstanced, bInstanced, rhInstanced);

    const drag = { active: false, lastX: 0, lastY: 0, rotX: 0.32, rotY: 0 };
    const onPointerDown = (e: PointerEvent) => {
      if (!interactive) return;
      drag.active = true;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!interactive || !drag.active) return;
      const dx = e.clientX - drag.lastX;
      const dy = e.clientY - drag.lastY;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      drag.rotY += dx * 0.012;
      drag.rotX = THREE.MathUtils.clamp(drag.rotX + dy * 0.01, -1.1, 1.1);
      dirtyRef.current = true;
    };
    const onPointerUp = () => {
      drag.active = false;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      const nextW = Math.max(container.clientWidth, 200);
      const nextH = Math.max(container.clientHeight, 200);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
      dirtyRef.current = true;
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let isVisible = true;
    let loopActive = false;

    const scheduleNext = () => {
      if (disposed || !isVisible || quality.prefersReducedMotion) {
        loopActive = false;
        return;
      }
      if (quality.isSoftwareGl) {
        scheduleAfterDraw(
          renderer,
          tick,
          () => disposed || !isVisible,
          (id) => {
            frameId = id;
          },
          85
        );
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    const tick = () => {
      if (disposed || !isVisible) {
        loopActive = false;
        return;
      }
      loopActive = true;

      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.getElapsedTime();
      const bg = groupRef.current;

      aInstanced.visible = bg.startsWith('A') || bg.startsWith('AB');
      bInstanced.visible = bg.startsWith('B') || bg.startsWith('AB');
      rhInstanced.visible = bg.endsWith('+');

      if (!drag.active && !quality.prefersReducedMotion) {
        drag.rotY += delta * 0.34;
      }
      cellGroup.rotation.y = THREE.MathUtils.damp(cellGroup.rotation.y, drag.rotY, 6, delta);
      cellGroup.rotation.x = THREE.MathUtils.damp(
        cellGroup.rotation.x,
        drag.rotX + (quality.prefersReducedMotion ? 0 : Math.sin(elapsed * 0.8) * 0.07),
        6,
        delta
      );

      renderer.render(scene, camera);
      dirtyRef.current = false;
      scheduleNext();
    };

    const stopVisibilityWatch = createVisibilityController(container, (visible) => {
      isVisible = visible;
      if (visible && !disposed && !loopActive) {
        clock.getDelta();
        tick();
      } else if (!visible) {
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        loopActive = false;
      }
    });

    tick();

    return () => {
      disposed = true;
      stopVisibilityWatch();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      cellGeo.dispose();
      cellMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      aGeo.dispose();
      aMat.dispose();
      bGeo.dispose();
      bMat.dispose();
      rhGeo.dispose();
      rhMat.dispose();
      albedoTex.dispose();
      bumpTex.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, [interactive]);

  return (
    <div className="relative overflow-hidden rounded-xl border border-white/12 bg-[#0B090A]">
      <div className={`relative w-full ${heightClass}`}>
        {fallback ? (
          <div className="ll-dot-grid flex h-full w-full flex-col items-center justify-center p-4 text-center">
            <div className="h-20 w-20 rounded-full border-2 border-[#E5383B] bg-gradient-to-br from-[#E5383B] via-[#BA181B] to-[#660708]" />
            <span className="font-mono-num mt-3 text-sm font-bold text-white">{bloodGroup}</span>
          </div>
        ) : (
          <div
            ref={mountRef}
            className={`h-full w-full ${interactive ? 'cursor-grab active:cursor-grabbing' : ''}`}
          />
        )}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 bottom-2 flex items-end justify-between border-t border-white/10 pt-1 font-mono-num text-[10px] text-[#B1A7A6]/65"
        >
          <span>0µm</span>
          <span>2.5</span>
          <span>5.0</span>
          <span>7.5µm</span>
        </div>
      </div>

      {caption && (
        <div className="border-t border-white/10 bg-[#161A1D] px-4 py-2.5 text-xs text-[#B1A7A6]">
          {caption}
        </div>
      )}
    </div>
  );
}
