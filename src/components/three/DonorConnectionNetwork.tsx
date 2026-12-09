import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  createVisibilityController,
  getQualityProfile,
  scheduleAfterDraw,
} from '../../three/performanceEngine';

interface DonorConnectionNetworkProps {
  variant?: 'wave' | 'community' | 'story';
  heightClass?: string;
  /** Optional normalized 0..1 scroll progress driving the 5-step pinned storytelling choreography */
  stepProgressRef?: React.MutableRefObject<number>;
}

const _vec = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/**
 * DonorConnectionNetwork — High-efficiency instanced 3D node & curved light-trail lattice.
 * Optimizations:
 * - Collapsed ~80 individual Mesh/Line draw calls down to 4 GPU draw calls (2 InstancedMeshes + 1 merged LineSegments + hub)
 * - Auto-pauses completely when scrolled offscreen via IntersectionObserver + visibilitychange
 * - Supports scroll-scrubbed 5-step storytelling choreography (`variant="story"`)
 * - Graceful crisp SVG/CSS fallback when WebGL unavailable
 */
export function DonorConnectionNetwork({
  variant = 'wave',
  heightClass = 'h-[360px] sm:h-[420px]',
  stepProgressRef,
}: DonorConnectionNetworkProps) {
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
    const height = Math.max(container.clientHeight, 300);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b090a);
    scene.fog = new THREE.FogExp2(0x0b090a, 0.062);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 45);
    camera.position.set(0, 3.1, isMobile ? 8.1 : 6.7);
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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.maxDpr));
    renderer.setSize(width, height);

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(canvas);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x161a1d, 0.7));
    const key = new THREE.DirectionalLight(0xffffff, 1.35);
    key.position.set(4, 6, 4);
    scene.add(key);

    const root = new THREE.Group();
    scene.add(root);

    // 3 Concentric wave radius rings (5 km, 10 km, 25 km)
    const ringRadii = [1.45, 2.55, 3.7];
    const ringMeshes: THREE.Mesh[] = [];
    const ringGeos: THREE.BufferGeometry[] = [];
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xe5383b,
      transparent: true,
      opacity: 0.24,
    });

    ringRadii.forEach((r, idx) => {
      const rGeo = new THREE.TorusGeometry(r, 0.012, 6, quality.tier === 'LOW' ? 40 : 72);
      ringGeos.push(rGeo);
      const rMesh = new THREE.Mesh(rGeo, ringMat);
      rMesh.rotation.x = Math.PI / 2;
      rMesh.position.y = -0.35 + idx * 0.02;
      root.add(rMesh);
      ringMeshes.push(rMesh);
    });

    // Central verified hospital/blood centre hub node
    const hubGeo = new THREE.OctahedronGeometry(0.3, 1);
    const hubMat = new THREE.MeshStandardMaterial({
      color: 0xe5383b,
      emissive: 0xba181b,
      emissiveIntensity: 0.8,
      roughness: 0.26,
      metalness: 0.3,
    });
    const hub = new THREE.Mesh(hubGeo, hubMat);
    hub.position.set(0, 0.16, 0);
    root.add(hub);

    // Instanced voluntary donor nodes (1 draw call for all nodes)
    const nodeCount =
      variant === 'community' ? quality.networkNodeCount : Math.max(8, Math.round(quality.networkNodeCount * 0.8));
    const nodeGeo = new THREE.SphereGeometry(0.09, 12, 12);
    const nodeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x660708,
      emissiveIntensity: 0.45,
      roughness: 0.28,
      metalness: 0.3,
    });
    const nodeInstanced = new THREE.InstancedMesh(nodeGeo, nodeMat, nodeCount);
    nodeInstanced.frustumCulled = false;

    const nodePositions: THREE.Vector3[] = [];
    const curves: THREE.QuadraticBezierCurve3[] = [];
    const segmentsPerCurve = 20;
    const totalLineVertices = nodeCount * segmentsPerCurve * 2;
    const linePositions = new Float32Array(totalLineVertices * 3);
    let lineWriteIdx = 0;

    for (let i = 0; i < nodeCount; i++) {
      const ring = ringRadii[i % ringRadii.length];
      const theta = (i / nodeCount) * Math.PI * 2 + (i % 3) * 0.32;
      const nx = Math.cos(theta) * (ring + ((i % 2) - 0.5) * 0.24);
      const nz = Math.sin(theta) * (ring + ((i % 2) - 0.5) * 0.24);
      const ny = -0.3 + Math.sin(i * 1.7) * 0.32;

      const pos = new THREE.Vector3(nx, ny, nz);
      nodePositions.push(pos);

      _dummy.position.copy(pos);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      nodeInstanced.setMatrixAt(i, _dummy.matrix);

      _color.setHex(i % 3 === 0 ? 0xffffff : 0xe5383b);
      nodeInstanced.setColorAt(i, _color);

      const start =
        variant === 'community' && i > 0 && i % 2 === 0 ? nodePositions[i - 1] : hub.position;
      const mid = new THREE.Vector3(
        (start.x + pos.x) * 0.5,
        Math.max(start.y, pos.y) + 0.65 + (i % 3) * 0.2,
        (start.z + pos.z) * 0.5
      );
      const curve = new THREE.QuadraticBezierCurve3(start.clone(), mid, pos.clone());
      curves.push(curve);

      const pts = curve.getPoints(segmentsPerCurve);
      for (let s = 0; s < segmentsPerCurve; s++) {
        const a = pts[s];
        const b = pts[s + 1];
        linePositions[lineWriteIdx++] = a.x;
        linePositions[lineWriteIdx++] = a.y;
        linePositions[lineWriteIdx++] = a.z;
        linePositions[lineWriteIdx++] = b.x;
        linePositions[lineWriteIdx++] = b.y;
        linePositions[lineWriteIdx++] = b.z;
      }
    }
    nodeInstanced.instanceMatrix.needsUpdate = true;
    if (nodeInstanced.instanceColor) nodeInstanced.instanceColor.needsUpdate = true;
    root.add(nodeInstanced);

    // Single merged LineSegments draw call for all connection arcs
    const linesGeo = new THREE.BufferGeometry();
    linesGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
    const linesMat = new THREE.LineBasicMaterial({
      color: 0xba181b,
      transparent: true,
      opacity: 0.45,
    });
    const mergedLines = new THREE.LineSegments(linesGeo, linesMat);
    root.add(mergedLines);

    // Single InstancedMesh draw call for all animated signal pulses
    const pulseGeo = new THREE.SphereGeometry(0.055, 8, 8);
    const pulseMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pulseInstanced = new THREE.InstancedMesh(pulseGeo, pulseMat, nodeCount);
    pulseInstanced.frustumCulled = false;
    root.add(pulseInstanced);

    const pointer = { x: 0, y: 0 };
    const hasFinePointer = window.matchMedia('(pointer: fine)').matches;
    const onPointerMove = (e: PointerEvent) => {
      if (!isVisible) return;
      const rect = container.getBoundingClientRect();
      if (e.clientY >= rect.top && e.clientY <= rect.bottom) {
        pointer.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        pointer.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      }
    };
    if (hasFinePointer) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
    }

    const resizeObserver = new ResizeObserver(() => {
      const nextW = Math.max(container.clientWidth, 300);
      const nextH = Math.max(container.clientHeight, 300);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let isVisible = true;
    let loopActive = false;
    let smoothStep = 0;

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
      const motion = quality.prefersReducedMotion ? 0 : 1;

      if (variant === 'story' && stepProgressRef) {
        // 5-stage scroll-scrubbed storytelling choreography
        smoothStep = THREE.MathUtils.damp(smoothStep, stepProgressRef.current, 6, delta);
        // Rotate & zoom gently across the 5 stages
        root.rotation.y = smoothStep * Math.PI * 1.15 + elapsed * 0.06 * motion + pointer.x * 0.18 * motion;
        root.rotation.x = THREE.MathUtils.damp(
          root.rotation.x,
          0.08 + smoothStep * 0.14 + pointer.y * 0.08 * motion,
          5,
          delta
        );

        // Stage 1 (0..0.2): donor nodes emerge; Stage 2 (0.2..0.4): emergency hub activates;
        // Stage 3 (0.4..0.6): connection lattice draws; Stage 4 (0.6..0.8): pulses travel;
        // Stage 5 (0.8..1.0): full blood centre coordination glow
        const hubScale = THREE.MathUtils.smoothstep(smoothStep, 0.12, 0.34);
        hub.scale.setScalar(0.35 + hubScale * 0.95);
        hubMat.emissiveIntensity = 0.35 + THREE.MathUtils.smoothstep(smoothStep, 0.72, 0.96) * 0.9;

        // Progressive line draw range across Stage 3
        const lineFactor = THREE.MathUtils.smoothstep(smoothStep, 0.28, 0.62);
        linesGeo.setDrawRange(0, Math.floor(totalLineVertices * lineFactor));
        linesMat.opacity = 0.15 + lineFactor * 0.42;

        // Progressive ring visibility across waves
        ringMeshes[0].scale.setScalar(0.5 + THREE.MathUtils.smoothstep(smoothStep, 0.25, 0.45) * 0.5);
        ringMeshes[1].scale.setScalar(0.5 + THREE.MathUtils.smoothstep(smoothStep, 0.42, 0.68) * 0.5);
        ringMeshes[2].scale.setScalar(0.5 + THREE.MathUtils.smoothstep(smoothStep, 0.62, 0.9) * 0.5);

        const pulseVisibility = THREE.MathUtils.smoothstep(smoothStep, 0.48, 0.72);
        for (let i = 0; i < curves.length; i++) {
          const t = ((elapsed * 0.34 + i * 0.13 + smoothStep * 0.8) % 1) * motion + (motion === 0 ? 0.5 : 0);
          curves[i].getPoint(t, _vec);
          _dummy.position.copy(_vec);
          _dummy.scale.setScalar(pulseVisibility);
          _dummy.updateMatrix();
          pulseInstanced.setMatrixAt(i, _dummy.matrix);
        }
        pulseInstanced.instanceMatrix.needsUpdate = true;
      } else {
        root.rotation.y = elapsed * 0.11 * motion + pointer.x * 0.22 * motion;
        root.rotation.x = THREE.MathUtils.damp(root.rotation.x, pointer.y * 0.1 * motion, 4, delta);
        hub.rotation.y = elapsed * 0.45 * motion;

        for (let i = 0; i < curves.length; i++) {
          const t = ((elapsed * 0.28 + i * 0.13) % 1) * motion + (motion === 0 ? 0.5 : 0);
          curves[i].getPoint(t, _vec);
          _dummy.position.copy(_vec);
          _dummy.scale.setScalar(1);
          _dummy.updateMatrix();
          pulseInstanced.setMatrixAt(i, _dummy.matrix);
        }
        pulseInstanced.instanceMatrix.needsUpdate = true;
      }

      renderer.render(scene, camera);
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
      if (hasFinePointer) {
        window.removeEventListener('pointermove', onPointerMove);
      }
      ringGeos.forEach((g) => g.dispose());
      ringMat.dispose();
      hubGeo.dispose();
      hubMat.dispose();
      nodeGeo.dispose();
      nodeMat.dispose();
      linesGeo.dispose();
      linesMat.dispose();
      pulseGeo.dispose();
      pulseMat.dispose();
      renderer.dispose();
    };
  }, [variant, stepProgressRef]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/12 bg-[#0B090A]">
      <div className={`relative w-full ${heightClass}`}>
        {fallback ? (
          <div className="ll-dot-grid flex h-full w-full items-center justify-center p-8 text-center">
            <div className="space-y-2">
              <p className="font-display text-base font-semibold text-white">
                Bengaluru Wave Coordination Network
              </p>
              <p className="font-mono-num text-xs text-[#E5383B]">
                5 km · 10 km · 25 km Radius Lattice
              </p>
            </div>
          </div>
        ) : (
          <div ref={mountRef} className="h-full w-full" />
        )}

        <div className="pointer-events-none absolute inset-x-4 bottom-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#161A1D]/94 px-3.5 py-2 text-xs text-[#B1A7A6]">
          <span className="font-medium text-white">
            {variant === 'story'
              ? 'Scroll-Controlled 3D Coordination Sequence'
              : variant === 'wave'
                ? 'Expanding Approximate Radius Waves'
                : 'Voluntary Community Connection Topology'}
          </span>
          <span className="font-mono-num text-[#D3D3D3]">5 km · 10 km · 25 km</span>
        </div>
      </div>
    </div>
  );
}
