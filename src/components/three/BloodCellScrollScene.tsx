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
  FrameBudgetMonitor,
  getQualityProfile,
  scheduleAfterDraw,
} from '../../three/performanceEngine';

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

interface OrbitCellSeed {
  radius: number;
  angle: number;
  yOffset: number;
  zOffset: number;
  depthPlaneSpeed: number;
  orbitSpeed: number;
  spinX: number;
  spinY: number;
  scale: number;
  phase: number;
}

export interface BloodCellScrollSceneProps {
  /** Normalized scroll ratio (0..1) through the Hero viewport for scroll-driven 3D depth choreography */
  scrollProgressRef?: React.MutableRefObject<number>;
}

/**
 * BloodCellScrollScene — Performance-engineered, scroll-driven 3D hero stage.
 * - Uses adaptive HIGH / MEDIUM / LOW quality tiers + live FrameBudgetMonitor DPR safeguard
 * - Pauses its rAF loop completely when scrolled offscreen or when the browser tab is hidden
 * - Zero object allocations inside the render loop
 * - Recedes central blood cell backward (-Z), scales down, and separates depth-layered instanced
 *   cells + plasma particles at distinct parallax velocities as the user scrolls
 */
export function BloodCellScrollScene({ scrollProgressRef }: BloodCellScrollSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const quality = getQualityProfile();
    if (!quality.webglAvailable) {
      setFallback(true);
      return;
    }

    const isMobile = window.innerWidth < 768;
    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 440);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b090a);
    scene.fog = new THREE.FogExp2(0x0b090a, 0.062);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 60);
    const baseCamZ = isMobile ? 9.6 : 8.2;
    camera.position.set(0, 0.22, baseCamZ);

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

    let currentDpr = Math.min(window.devicePixelRatio || 1, quality.maxDpr);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.setPixelRatio(currentDpr);
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = quality.enableShadows;
    if (quality.enableShadows) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(canvas);

    // Studio environment reflection (kept lightweight, reused by all materials in scene)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    // Efficient 3-light studio rig (tight orthographic shadow bounds only on HIGH tier)
    scene.add(new THREE.HemisphereLight(0xf5f3f4, 0x0b090a, 0.42));

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
    keyLight.position.set(5.2, 6.2, 5.8);
    if (quality.enableShadows) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
      keyLight.shadow.camera.left = -4.5;
      keyLight.shadow.camera.right = 4.5;
      keyLight.shadow.camera.top = 4.5;
      keyLight.shadow.camera.bottom = -4.5;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 18;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const crimsonRim = new THREE.DirectionalLight(0xe5383b, 2.5);
    crimsonRim.position.set(-6.5, 2.0, -4.5);
    scene.add(crimsonRim);

    if (quality.tier !== 'LOW') {
      const deepCrimsonFill = new THREE.PointLight(0xa4161a, 3.4, 20, 1.6);
      deepCrimsonFill.position.set(1.2, -2.4, -2.8);
      scene.add(deepCrimsonFill);
    }

    // Cached procedural textures sized per quality tier (128px LOW / 256px MED & HIGH)
    const albedoTex = createCellAlbedoTexture(quality.textureSize);
    const bumpTex = createCellSurfaceTexture(quality.textureSize);
    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), quality.tier === 'HIGH' ? 8 : 4);
    albedoTex.anisotropy = maxAniso;
    bumpTex.anisotropy = maxAniso;

    // -------------------------------------------------------------------------
    // COMPOSITE HERO CENTERPIECE (Multi-Part Sculpted Erythrocyte)
    // -------------------------------------------------------------------------
    const heroGroup = new THREE.Group();
    const baseHeroX = isMobile ? 0 : 1.95;
    const baseHeroY = isMobile ? -0.35 : 0.08;
    heroGroup.position.set(baseHeroX, baseHeroY, 0.4);
    scene.add(heroGroup);

    const heroGeo = createErythrocyteGeometry(
      isMobile ? 1.56 : 2.05,
      quality.heroRadialSegments,
      quality.heroProfileSteps
    );

    const heroMat = quality.usePhysicalClearcoat
      ? new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          map: albedoTex,
          roughness: 0.24,
          metalness: 0.04,
          clearcoat: 0.82,
          clearcoatRoughness: 0.16,
          sheen: 0.58,
          sheenRoughness: 0.42,
          sheenColor: new THREE.Color(0xe5383b),
          bumpMap: bumpTex,
          bumpScale: 0.024,
          envMapIntensity: 1.2,
        })
      : new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: albedoTex,
          roughness: 0.28,
          metalness: 0.08,
          bumpMap: bumpTex,
          bumpScale: 0.02,
          envMapIntensity: 1.15,
        });

    const heroMesh = new THREE.Mesh(heroGeo, heroMat);
    heroMesh.castShadow = quality.enableShadows;
    heroMesh.receiveShadow = quality.enableShadows;
    heroGroup.add(heroMesh);

    const innerRingGeo = new THREE.TorusGeometry(isMobile ? 1.04 : 1.38, 0.085, 12, quality.tier === 'LOW' ? 28 : 48);
    const innerRingMat = new THREE.MeshStandardMaterial({
      color: 0x660708,
      emissive: 0x660708,
      emissiveIntensity: 0.4,
      roughness: 0.65,
      metalness: 0.2,
    });
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
    innerRing.rotation.x = Math.PI / 2;
    heroGroup.add(innerRing);

    const orbitRingGeo = new THREE.TorusGeometry(isMobile ? 2.15 : 2.68, 0.008, 6, quality.tier === 'LOW' ? 40 : 72);
    const orbitRingMat = new THREE.MeshBasicMaterial({
      color: 0xd3d3d3,
      transparent: true,
      opacity: 0.16,
    });
    const orbitRing = new THREE.Mesh(orbitRingGeo, orbitRingMat);
    orbitRing.rotation.x = Math.PI * 0.42;
    orbitRing.rotation.y = 0.25;
    heroGroup.add(orbitRing);

    const arcGeo = new THREE.TorusGeometry(
      isMobile ? 2.28 : 2.86,
      0.012,
      6,
      quality.tier === 'LOW' ? 32 : 52,
      Math.PI * 0.55
    );
    const arcMat = new THREE.MeshBasicMaterial({
      color: 0xe5383b,
      transparent: true,
      opacity: 0.52,
    });
    const accentArc = new THREE.Mesh(arcGeo, arcMat);
    accentArc.rotation.x = Math.PI * 0.42;
    accentArc.rotation.y = 0.25;
    heroGroup.add(accentArc);

    // -------------------------------------------------------------------------
    // FLOATING SECONDARY ERYTHROCYTES (Single InstancedMesh = 1 Draw Call)
    // -------------------------------------------------------------------------
    const floatCount = quality.floatCellCount;
    const floatGeo = createErythrocyteGeometry(
      0.46,
      quality.floatRadialSegments,
      quality.floatProfileSteps
    );
    const floatMat = new THREE.MeshStandardMaterial({
      color: 0xba181b,
      roughness: 0.34,
      metalness: 0.08,
      bumpMap: bumpTex,
      bumpScale: 0.014,
      envMapIntensity: 0.95,
    });
    const floatMesh = new THREE.InstancedMesh(floatGeo, floatMat, floatCount);
    floatMesh.frustumCulled = false;

    const shades = [0x660708, 0xa4161a, 0xba181b, 0xe5383b];
    const seeds: OrbitCellSeed[] = [];
    for (let i = 0; i < floatCount; i++) {
      const band = i % 3;
      const radius =
        band === 0 ? 3.5 + (i % 5) * 0.45 : band === 1 ? 5.1 + (i % 5) * 0.5 : 6.4 + (i % 4) * 0.6;
      const angle = (i / floatCount) * Math.PI * 2 + band * 0.6;
      const yOffset = ((i % 7) - 3) * 0.85;
      const zOffset = band === 0 ? -1.4 : band === 1 ? -4.1 : -6.6 + (i % 3) * 1.1;
      const scale =
        band === 0 ? 0.54 + (i % 4) * 0.13 : band === 1 ? 0.44 + (i % 3) * 0.12 : 0.72 + (i % 3) * 0.14;
      // Distinct scroll parallax plane velocities (foreground moves fastest, far plane glides slower)
      const depthPlaneSpeed = band === 0 ? 2.6 : band === 1 ? 1.55 : 0.85;

      seeds.push({
        radius,
        angle,
        yOffset,
        zOffset,
        depthPlaneSpeed,
        orbitSpeed: 0.04 + (i % 5) * 0.011,
        spinX: 0.14 + (i % 4) * 0.04,
        spinY: 0.18 + (i % 5) * 0.038,
        scale,
        phase: i * 0.91,
      });

      _color.setHex(shades[i % shades.length]);
      floatMesh.setColorAt(i, _color);
    }
    if (floatMesh.instanceColor) floatMesh.instanceColor.needsUpdate = true;
    scene.add(floatMesh);

    // -------------------------------------------------------------------------
    // PLASMA PARTICLES (Single Points Draw Call, Separate Scroll Speed)
    // -------------------------------------------------------------------------
    const particleCount = quality.particleCount;
    const pGeo = new THREE.BufferGeometry();
    const pPositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      pPositions[i * 3] = Math.sin(i * 17.3) * 10.5;
      pPositions[i * 3 + 1] = Math.cos(i * 29.1) * 5.8;
      pPositions[i * 3 + 2] = -8.5 + ((i * 23) % 13);
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xe5383b,
      size: 0.044,
      transparent: true,
      opacity: 0.44,
      sizeAttenuation: true,
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    if (!quality.isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Pointer tracking only on fine pointer (desktop), zero React state updates
    const pointer = { x: 0, y: 0 };
    const hasFinePointer = window.matchMedia('(pointer: fine)').matches;
    const onPointerMove = (e: PointerEvent) => {
      if (!isVisible) return;
      const rect = container.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointer.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    if (hasFinePointer) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
    }

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setFallback(true);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    const resizeObserver = new ResizeObserver(() => {
      const nextW = Math.max(container.clientWidth, 300);
      const nextH = Math.max(container.clientHeight, 440);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    const budgetMonitor = new FrameBudgetMonitor(34, 48);
    let frameId = 0;
    let disposed = false;
    let isVisible = true;
    let loopActive = false;
    let introProgress = quality.prefersReducedMotion ? 1 : 0;
    let smoothScroll = 0;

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
          80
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
      const rawScroll = scrollProgressRef ? scrollProgressRef.current : 0;
      const motion = quality.prefersReducedMotion ? 0 : 1;

      // Dynamic DPR downgrade if real sustained frame time exceeds budget on capable GPUs
      if (!quality.isSoftwareGl && currentDpr > 1) {
        budgetMonitor.record(delta, () => {
          currentDpr = Math.max(1, currentDpr * 0.72);
          renderer.setPixelRatio(currentDpr);
        });
      }

      // Smooth damped scroll progress for silky bidirectional scrubbing
      smoothScroll = THREE.MathUtils.damp(smoothScroll, rawScroll, 6.5, delta);
      introProgress = THREE.MathUtils.damp(introProgress, 1, 2.6, delta);

      // Camera pulls gently back and angles upward as user scrolls past the Hero
      const targetCamX = pointer.x * 0.48 * motion;
      const targetCamY = 0.22 - pointer.y * 0.3 * motion - smoothScroll * 0.55;
      const targetCamZ = baseCamZ + smoothScroll * 1.85;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 4.2, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 4.2, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 4.2, delta);
      camera.lookAt(isMobile ? 0 : 0.72 * (1 - smoothScroll * 0.4), 0, 0);

      // Hero blood cell recedes backward (-Z), rotates smoothly, and scales down during scroll
      const targetHeroX = baseHeroX - smoothScroll * (isMobile ? 0 : 1.1);
      const targetHeroY =
        baseHeroY +
        Math.sin(elapsed * 0.7 * motion) * 0.12 -
        (1 - introProgress) * 0.45 +
        smoothScroll * 0.85;
      const targetHeroZ = 0.4 - smoothScroll * 3.4;
      heroGroup.position.x = THREE.MathUtils.damp(heroGroup.position.x, targetHeroX, 4.5, delta);
      heroGroup.position.y = THREE.MathUtils.damp(heroGroup.position.y, targetHeroY, 4.5, delta);
      heroGroup.position.z = THREE.MathUtils.damp(heroGroup.position.z, targetHeroZ, 4.5, delta);

      const scrollScale = Math.max(0.58, 1 - smoothScroll * 0.38);
      heroGroup.scale.setScalar((0.86 + introProgress * 0.14) * scrollScale);

      heroMesh.rotation.x = THREE.MathUtils.damp(
        heroMesh.rotation.x,
        0.56 + pointer.y * 0.24 * motion + smoothScroll * 0.85,
        4.2,
        delta
      );
      heroMesh.rotation.z = THREE.MathUtils.damp(
        heroMesh.rotation.z,
        -0.26 - pointer.x * 0.2 * motion - smoothScroll * 0.35,
        4.2,
        delta
      );
      heroMesh.rotation.y = elapsed * 0.22 * motion + smoothScroll * 2.1;

      innerRing.rotation.copy(heroMesh.rotation);
      innerRing.rotation.x += Math.PI / 2;
      accentArc.rotation.z = elapsed * 0.18 * motion + smoothScroll * 1.4;
      orbitRing.rotation.z = -elapsed * 0.08 * motion - smoothScroll * 0.7;

      // Floating depth-layered erythrocytes move at independent parallax speeds along scroll
      for (let i = 0; i < floatCount; i++) {
        const s = seeds[i];
        const a = s.angle + elapsed * s.orbitSpeed * motion + smoothScroll * 0.65;
        _dummy.position.set(
          Math.cos(a) * s.radius + (isMobile ? 0 : 1.0),
          s.yOffset +
            Math.sin(elapsed * 0.55 * motion + s.phase) * 0.26 +
            smoothScroll * s.depthPlaneSpeed,
          s.zOffset + Math.sin(a * 0.7) * 1.05 - smoothScroll * (s.depthPlaneSpeed * 0.7)
        );
        _dummy.rotation.set(
          s.phase + elapsed * s.spinX * motion + smoothScroll * 0.8,
          s.phase + elapsed * s.spinY * motion + smoothScroll * 0.5,
          Math.cos(elapsed * 0.35 * motion + s.phase) * 0.38
        );
        _dummy.scale.setScalar(s.scale * (0.78 + introProgress * 0.22));
        _dummy.updateMatrix();
        floatMesh.setMatrixAt(i, _dummy.matrix);
      }
      floatMesh.instanceMatrix.needsUpdate = true;

      // Plasma particles move at a distinct slower depth velocity
      particles.rotation.y = elapsed * 0.018 * motion + smoothScroll * 0.22;
      particles.position.y = smoothScroll * 1.65;

      renderer.render(scene, camera);
      scheduleNext();
    };

    // Pause automatically when scrolled offscreen or when tab is hidden
    const stopVisibilityWatch = createVisibilityController(container, (visible) => {
      isVisible = visible;
      if (visible && !disposed && !loopActive) {
        clock.getDelta(); // reset delta to avoid jump after offscreen pause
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
      if (hasFinePointer) {
        window.removeEventListener('pointermove', onPointerMove);
      }
      canvas.removeEventListener('webglcontextlost', onContextLost);
      heroGeo.dispose();
      heroMat.dispose();
      innerRingGeo.dispose();
      innerRingMat.dispose();
      orbitRingGeo.dispose();
      orbitRingMat.dispose();
      arcGeo.dispose();
      arcMat.dispose();
      floatGeo.dispose();
      floatMat.dispose();
      pGeo.dispose();
      pMat.dispose();
      albedoTex.dispose();
      bumpTex.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, [scrollProgressRef]);

  if (fallback) {
    return (
      <div
        aria-hidden="true"
        className="ll-dot-grid absolute inset-0 bg-[#0B090A]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 72% 48%, rgba(229,56,59,0.34) 0%, rgba(164,22,26,0.22) 26%, rgba(11,9,10,0.98) 68%)',
        }}
      >
        <div
          className="absolute right-[10%] top-[24%] h-64 w-64 rounded-full border border-[#E5383B]/40 sm:h-80 sm:w-80"
          style={{
            background:
              'radial-gradient(circle at 38% 34%, #E5383B 0%, #BA181B 48%, #660708 86%, #0B090A 100%)',
            boxShadow: 'inset 0 0 54px rgba(11,9,10,0.75), 0 28px 68px rgba(102,7,8,0.55)',
          }}
        />
      </div>
    );
  }

  return <div ref={mountRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />;
}
