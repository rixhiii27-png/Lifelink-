import * as THREE from 'three';
import { detectSoftwareWebGL, isWebGLAvailable } from './bloodCellGeometry';

export type QualityTier = 'HIGH' | 'MEDIUM' | 'LOW';

export interface QualityProfile {
  tier: QualityTier;
  isSoftwareGl: boolean;
  prefersReducedMotion: boolean;
  webglAvailable: boolean;
  maxDpr: number;
  antialias: boolean;
  enableShadows: boolean;
  shadowMapSize: number;
  heroRadialSegments: number;
  heroProfileSteps: number;
  floatCellCount: number;
  floatRadialSegments: number;
  floatProfileSteps: number;
  particleCount: number;
  networkNodeCount: number;
  usePhysicalClearcoat: boolean;
  textureSize: number;
  allowBackdropWebGL: boolean;
}

let cachedBaseCapabilities: {
  webglAvailable: boolean;
  isSoftwareGl: boolean;
  maxTextureSize: number;
  baseTier: QualityTier;
} | null = null;

/**
 * Probes device GPU & hardware capabilities once per session (avoiding repeated WebGL context creation).
 */
export function probeDeviceCapabilities() {
  if (cachedBaseCapabilities) return cachedBaseCapabilities;

  const webglAvailable = isWebGLAvailable();
  if (!webglAvailable) {
    cachedBaseCapabilities = {
      webglAvailable: false,
      isSoftwareGl: true,
      maxTextureSize: 0,
      baseTier: 'LOW',
    };
    return cachedBaseCapabilities;
  }

  const isSoftwareGl = detectSoftwareWebGL();
  let maxTextureSize = 2048;

  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (gl) {
      maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    maxTextureSize = 2048;
  }

  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
  const deviceMemory =
    typeof navigator !== 'undefined'
      ? ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4)
      : 4;
  const isSmallScreen = typeof window !== 'undefined' ? window.innerWidth < 768 : false;

  let baseTier: QualityTier = 'HIGH';
  if (isSoftwareGl || maxTextureSize < 2048 || cores <= 2 || deviceMemory <= 2) {
    baseTier = 'LOW';
  } else if (isSmallScreen || cores <= 4 || deviceMemory <= 4) {
    baseTier = 'MEDIUM';
  }

  cachedBaseCapabilities = {
    webglAvailable,
    isSoftwareGl,
    maxTextureSize,
    baseTier,
  };
  return cachedBaseCapabilities;
}

export function getQualityProfile(overrideTier?: QualityTier): QualityProfile {
  const caps = probeDeviceCapabilities();
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tier: QualityTier = overrideTier ?? caps.baseTier;

  if (tier === 'LOW') {
    return {
      tier: 'LOW',
      isSoftwareGl: caps.isSoftwareGl,
      prefersReducedMotion,
      webglAvailable: caps.webglAvailable,
      maxDpr: 1,
      antialias: false,
      enableShadows: false,
      shadowMapSize: 256,
      heroRadialSegments: 24,
      heroProfileSteps: 14,
      floatCellCount: 6,
      floatRadialSegments: 14,
      floatProfileSteps: 10,
      particleCount: 36,
      networkNodeCount: 10,
      usePhysicalClearcoat: false,
      textureSize: 128,
      allowBackdropWebGL: false,
    };
  }

  if (tier === 'MEDIUM') {
    return {
      tier: 'MEDIUM',
      isSoftwareGl: caps.isSoftwareGl,
      prefersReducedMotion,
      webglAvailable: caps.webglAvailable,
      maxDpr: 1.35,
      antialias: !caps.isSoftwareGl,
      enableShadows: false,
      shadowMapSize: 512,
      heroRadialSegments: 36,
      heroProfileSteps: 20,
      floatCellCount: 12,
      floatRadialSegments: 18,
      floatProfileSteps: 12,
      particleCount: 72,
      networkNodeCount: 14,
      usePhysicalClearcoat: false,
      textureSize: 256,
      allowBackdropWebGL: true,
    };
  }

  return {
    tier: 'HIGH',
    isSoftwareGl: caps.isSoftwareGl,
    prefersReducedMotion,
    webglAvailable: caps.webglAvailable,
    maxDpr: 1.75,
    antialias: !caps.isSoftwareGl,
    enableShadows: !caps.isSoftwareGl,
    shadowMapSize: 512,
    heroRadialSegments: 48,
    heroProfileSteps: 26,
    floatCellCount: 22,
    floatRadialSegments: 24,
    floatProfileSteps: 14,
    particleCount: 135,
    networkNodeCount: 20,
    usePhysicalClearcoat: true,
    textureSize: 256,
    allowBackdropWebGL: true,
  };
}

/**
 * Observes both viewport intersection and document tab visibility so offscreen
 * WebGL scenes pause their animation loops completely (0 GPU frames wasted).
 */
export function createVisibilityController(
  element: HTMLElement,
  onChange: (visible: boolean) => void
): () => void {
  let inViewport = true;
  let tabVisible = typeof document === 'undefined' ? true : !document.hidden;

  const emit = () => onChange(inViewport && tabVisible);

  const observer = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      if (!entry) return;
      inViewport = entry.isIntersecting;
      emit();
    },
    { rootMargin: '140px 0px 140px 0px', threshold: 0.01 }
  );
  observer.observe(element);

  const onVis = () => {
    tabVisible = !document.hidden;
    emit();
  };
  document.addEventListener('visibilitychange', onVis);

  return () => {
    observer.disconnect();
    document.removeEventListener('visibilitychange', onVis);
  };
}

/**
 * Rolling frame-time monitor that detects sustained GPU/main-thread lag (> 34ms avg)
 * and invokes onDowngrade once so scenes can adapt DPR or drop expensive effects dynamically.
 */
export class FrameBudgetMonitor {
  private samples = 0;
  private accumMs = 0;
  private downgraded = false;
  private readonly thresholdMs: number;
  private readonly windowSize: number;

  constructor(thresholdMs = 34, windowSize = 48) {
    this.thresholdMs = thresholdMs;
    this.windowSize = windowSize;
  }

  record(deltaSec: number, onDowngrade: () => void) {
    if (this.downgraded) return;
    const ms = deltaSec * 1000;
    // Ignore tab-switch spikes > 250ms
    if (ms > 250 || ms <= 0) return;
    this.accumMs += ms;
    this.samples += 1;
    if (this.samples >= this.windowSize) {
      const avg = this.accumMs / this.samples;
      this.accumMs = 0;
      this.samples = 0;
      if (avg > this.thresholdMs) {
        this.downgraded = true;
        onDowngrade();
      }
    }
  }
}

/**
 * Software-WebGL fence pacing helper (Three.js skill standard).
 */
export function scheduleAfterDraw(
  renderer: THREE.WebGLRenderer,
  cb: () => void,
  isDisposed: () => boolean,
  setTimerId: (id: number) => void,
  pauseMs = 80
) {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  if (typeof gl.fenceSync === 'function') {
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (isDisposed()) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        setTimerId(window.setTimeout(poll, 5));
      } else {
        if (sync) gl.deleteSync(sync);
        setTimerId(window.setTimeout(cb, pauseMs));
      }
    };
    setTimerId(window.setTimeout(poll, 5));
  } else {
    setTimerId(window.setTimeout(cb, pauseMs + 10));
  }
}
