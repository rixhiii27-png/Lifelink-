import * as THREE from 'three';

/**
 * Generates a scientifically inspired biconcave human erythrocyte (red blood cell)
 * profile using the Evans-Fung parametric curve revolved with LatheGeometry.
 */
export function createErythrocyteGeometry(
  radius = 1,
  radialSegments = 48,
  profileSteps = 26
): THREE.BufferGeometry {
  const points: THREE.Vector2[] = [];
  const c0 = 0.207;
  const c1 = 2.003;
  const c2 = -1.123;

  for (let i = 0; i <= profileSteps; i++) {
    const t = i / profileSteps;
    const r = Math.sin(t * Math.PI * 0.5);
    const r2 = r * r;
    const r4 = r2 * r2;
    const y = 0.5 * radius * Math.sqrt(Math.max(0, 1 - r2)) * (c0 + c1 * r2 + c2 * r4);
    points.push(new THREE.Vector2(Math.max(0.001, r * radius), y));
  }

  for (let i = profileSteps - 1; i >= 0; i--) {
    const t = i / profileSteps;
    const r = Math.sin(t * Math.PI * 0.5);
    const r2 = r * r;
    const r4 = r2 * r2;
    const y = -0.5 * radius * Math.sqrt(Math.max(0, 1 - r2)) * (c0 + c1 * r2 + c2 * r4);
    points.push(new THREE.Vector2(Math.max(0.001, r * radius), y));
  }

  const geometry = new THREE.LatheGeometry(points, radialSegments);
  geometry.computeVertexNormals();
  return geometry;
}

// Module-level procedural canvas caches prevent expensive 2D gradient recomputation on every mount
const bumpCanvasCache = new Map<number, HTMLCanvasElement>();
const albedoCanvasCache = new Map<number, HTMLCanvasElement>();

function getOrBuildBumpCanvas(size: number): HTMLCanvasElement {
  const cached = bumpCanvasCache.get(size);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);

    const dimpleCount = size <= 128 ? 90 : size <= 256 ? 210 : 340;
    const scale = size / 256;
    for (let i = 0; i < dimpleCount; i++) {
      const rx = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1);
      const ry = Math.abs((Math.sin(i * 78.233) * 43758.5453) % 1);
      const px = rx * size;
      const py = ry * size;
      const rad = (3 + (i % 10)) * scale;
      const grad = ctx.createRadialGradient(px, py, 0, px, py, rad);
      const shade = i % 2 === 0 ? 'rgba(235,235,235,0.16)' : 'rgba(30,30,30,0.18)';
      grad.addColorStop(0, shade);
      grad.addColorStop(1, 'rgba(128,128,128,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(210,210,210,0.08)';
    ctx.lineWidth = 1;
    const strandCount = size <= 128 ? 16 : 28;
    for (let j = 0; j < strandCount; j++) {
      const yBase = (j / strandCount) * size;
      ctx.beginPath();
      ctx.moveTo(0, yBase);
      ctx.bezierCurveTo(
        size * 0.3,
        yBase + Math.sin(j * 1.4) * 8 * scale,
        size * 0.7,
        yBase - Math.cos(j * 1.1) * 8 * scale,
        size,
        yBase
      );
      ctx.stroke();
    }
  }

  bumpCanvasCache.set(size, canvas);
  return canvas;
}

function getOrBuildAlbedoCanvas(size: number): HTMLCanvasElement {
  const cached = albedoCanvasCache.get(size);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0.0, '#660708');
    grad.addColorStop(0.22, '#A4161A');
    grad.addColorStop(0.45, '#BA181B');
    grad.addColorStop(0.5, '#E5383B');
    grad.addColorStop(0.55, '#BA181B');
    grad.addColorStop(0.78, '#A4161A');
    grad.addColorStop(1.0, '#660708');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const spotCount = size <= 128 ? 48 : 110;
    const scale = size / 256;
    for (let i = 0; i < spotCount; i++) {
      const px = Math.abs((Math.sin(i * 45.123) * 19453.21) % 1) * size;
      const py = Math.abs((Math.cos(i * 91.771) * 32145.67) % 1) * size;
      const rad = (6 + (i % 12)) * scale;
      const rg = ctx.createRadialGradient(px, py, 0, px, py, rad);
      rg.addColorStop(0, i % 3 === 0 ? 'rgba(229, 56, 59, 0.14)' : 'rgba(102, 7, 8, 0.18)');
      rg.addColorStop(1, 'rgba(186, 24, 27, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  albedoCanvasCache.set(size, canvas);
  return canvas;
}

/**
 * Returns a fresh CanvasTexture backed by a cached procedural cellular bump canvas (linear space).
 */
export function createCellSurfaceTexture(size = 256): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(getOrBuildBumpCanvas(size));
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 2);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Returns a fresh CanvasTexture backed by a cached crimson erythrocyte albedo canvas (SRGB).
 */
export function createCellAlbedoTexture(size = 256): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(getOrBuildAlbedoCanvas(size));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

let cachedSoftwareGl: boolean | null = null;
let cachedWebglAvailable: boolean | null = null;

export function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
}

export function isWebGLAvailable(): boolean {
  if (cachedWebglAvailable !== null) return cachedWebglAvailable;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedWebglAvailable = false;
      return false;
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedWebglAvailable = true;
    return true;
  } catch {
    cachedWebglAvailable = false;
    return false;
  }
}
