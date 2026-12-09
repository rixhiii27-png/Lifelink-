import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  createVisibilityController,
  getQualityProfile,
  scheduleAfterDraw,
} from '../../three/performanceEngine';

interface BloodCellParticleFieldProps {
  density?: 'subtle' | 'medium';
}

/**
 * Adaptive plasma particle field backdrop.
 * - Automatically renders a zero-WebGL layered CSS crimson backdrop on LOW tier devices
 * - Pauses its rAF loop completely when scrolled offscreen or tab hidden
 */
export function BloodCellParticleField({ density = 'subtle' }: BloodCellParticleFieldProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const quality = getQualityProfile();
    if (!quality.webglAvailable || !quality.allowBackdropWebGL) {
      setFallback(true);
      return;
    }

    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 240);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 40);
    camera.position.z = 7.5;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, stencil: false });
    } catch {
      setFallback(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Math.min(quality.maxDpr, 1.25)));
    renderer.setSize(width, height);
    renderer.setClearColor(0x0b090a, 0);

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(canvas);

    const count = density === 'medium' ? Math.round(quality.particleCount * 0.9) : Math.round(quality.particleCount * 0.55);
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const cRed = new THREE.Color(0xe5383b);
    const cDeep = new THREE.Color(0xa4161a);
    const cSilver = new THREE.Color(0xd3d3d3);

    for (let i = 0; i < count; i++) {
      pos[i * 3] = Math.sin(i * 19.7) * 9.5;
      pos[i * 3 + 1] = Math.cos(i * 23.3) * 4.5;
      pos[i * 3 + 2] = -4 + ((i * 17) % 8);
      const c = i % 5 === 0 ? cSilver : i % 2 === 0 ? cRed : cDeep;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.06,
      vertexColors: true,
      transparent: true,
      opacity: 0.52,
      sizeAttenuation: true,
    });
    const points = new THREE.Points(geo, mat);
    scene.add(points);

    const resizeObserver = new ResizeObserver(() => {
      const nextW = Math.max(container.clientWidth, 300);
      const nextH = Math.max(container.clientHeight, 240);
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
          100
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
      const elapsed = clock.getElapsedTime();
      if (!quality.prefersReducedMotion) {
        points.rotation.y = elapsed * 0.028;
        points.rotation.x = Math.sin(elapsed * 0.1) * 0.045;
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
      geo.dispose();
      mat.dispose();
      renderer.dispose();
    };
  }, [density]);

  if (fallback) {
    return (
      <div
        aria-hidden="true"
        className="ll-dot-grid pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 48%, rgba(186,24,27,0.26) 0%, rgba(102,7,8,0.14) 36%, rgba(11,9,10,0) 70%)',
        }}
      />
    );
  }

  return (
    <div ref={mountRef} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />
  );
}
