import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Layers, RotateCcw } from 'lucide-react';
import {
  createCellSurfaceTexture,
  createErythrocyteGeometry,
  isWebGLAvailable,
} from '../../three/bloodCellGeometry';
import {
  createVisibilityController,
  getQualityProfile,
  scheduleAfterDraw,
} from '../../three/performanceEngine';

type InspectPart = 'overview' | 'membrane' | 'hemoglobin' | 'oxygen' | 'antigens';
type AntigenProfile = 'A+' | 'B+' | 'AB+' | 'O-';

const PART_DESCRIPTIONS: Record<InspectPart, { title: string; subtitle: string; body: string }> = {
  overview: {
    title: 'Human Erythrocyte (Red Blood Cell)',
    subtitle: 'Biconcave disc · ~7.5 µm diameter',
    body: 'Its flexible biconcave geometry maximizes surface-area-to-volume ratio for efficient oxygen diffusion through narrow capillaries. Drag to rotate or scroll to zoom.',
  },
  membrane: {
    title: 'Phospholipid Bilayer & Cytoskeleton',
    subtitle: 'Outer protective boundary',
    body: 'A resilient lipid membrane reinforced by spectrin protein filaments allows the cell to deform smoothly through tiny microvessels without rupturing.',
  },
  hemoglobin: {
    title: 'Hemoglobin Tetramer Complexes',
    subtitle: 'Iron-rich oxygen transport core',
    body: 'Each erythrocyte holds roughly 270 million hemoglobin molecules. Each tetramer binds four iron-centered heme groups responsible for the deep crimson colour of oxygenated blood.',
  },
  oxygen: {
    title: 'Reversible Oxygen Binding',
    subtitle: 'Pulmonary uptake & tissue delivery',
    body: 'In the lungs, oxygen molecules bind reversibly to heme iron and release gently in metabolically active tissues throughout the body.',
  },
  antigens: {
    title: 'Surface ABO & Rh Antigens',
    subtitle: 'Why clinical cross-matching is mandatory',
    body: 'Microscopic carbohydrates and proteins on the outer membrane define ABO and Rh groups. Because component compatibility also involves plasma antibodies and minor antigens, authorised blood centres must perform laboratory cross-matching before any transfusion.',
  },
};

export function InteractiveCellExplorer3D() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [selectedPart, setSelectedPart] = useState<InspectPart>('overview');
  const [exploded, setExploded] = useState(false);
  const [antigenProfile, setAntigenProfile] = useState<AntigenProfile>('A+');
  const [dockOpen, setDockOpen] = useState(true);
  const [fallback, setFallback] = useState(false);

  const stateRef = useRef({
    selectedPart: 'overview' as InspectPart,
    exploded: false,
    antigenProfile: 'A+' as AntigenProfile,
    resetRequested: false,
  });

  useEffect(() => {
    stateRef.current.selectedPart = selectedPart;
    stateRef.current.exploded = exploded;
    stateRef.current.antigenProfile = antigenProfile;
  }, [selectedPart, exploded, antigenProfile]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    if (!isWebGLAvailable()) {
      setFallback(true);
      return;
    }

    const quality = getQualityProfile();
    const isSoftwareGl = quality.isSoftwareGl;
    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 440);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b090a);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 50);
    camera.position.set(0, 2.2, 5.2);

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
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.maxDpr));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = false;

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

    const controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.minDistance = 2.8;
    controls.maxDistance = 8.5;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;

    // 3-point studio lighting
    scene.add(new THREE.HemisphereLight(0xf5f3f4, 0x161a1d, 0.6));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.7);
    keyLight.position.set(4.5, 6, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe5383b, 2.0);
    rimLight.position.set(-5, -2, -4);
    scene.add(rimLight);

    const cellGroup = new THREE.Group();
    scene.add(cellGroup);

    const bumpTex = createCellSurfaceTexture(quality.textureSize);

    // 1. Primary Silhouette: Outer Biconcave Membrane
    const outerGeo = createErythrocyteGeometry(1.65, 56, 30);
    const outerMat = new THREE.MeshPhysicalMaterial({
      color: 0xba181b,
      roughness: 0.28,
      metalness: 0.04,
      clearcoat: 0.6,
      clearcoatRoughness: 0.22,
      bumpMap: bumpTex,
      bumpScale: 0.018,
      transparent: true,
      opacity: 0.94,
    });
    const outerMesh = new THREE.Mesh(outerGeo, outerMat);
    cellGroup.add(outerMesh);

    // 2. Secondary Structural Read: Inner Cytoskeleton Rim Ring (higher roughness >= 0.25 delta)
    const cytoGeo = new THREE.TorusGeometry(1.18, 0.12, 18, 48);
    const cytoMat = new THREE.MeshStandardMaterial({
      color: 0x660708,
      roughness: 0.68,
      metalness: 0.15,
    });
    const cytoMesh = new THREE.Mesh(cytoGeo, cytoMat);
    cytoMesh.rotation.x = Math.PI / 2;
    cellGroup.add(cytoMesh);

    // 3. Hemoglobin Tetramer Clusters (4 sculpted metallic-sheen protein rings)
    const hemoGroup = new THREE.Group();
    const hemoGeo = new THREE.TorusKnotGeometry(0.22, 0.07, 48, 12, 2, 3);
    const hemoMat = new THREE.MeshStandardMaterial({
      color: 0xe5383b,
      roughness: 0.32,
      metalness: 0.55,
      emissive: 0x660708,
      emissiveIntensity: 0.35,
    });
    const hemoOffsets = [
      [0.52, 0.05, 0.32],
      [-0.52, -0.05, 0.32],
      [0.42, -0.04, -0.45],
      [-0.42, 0.04, -0.45],
    ];
    hemoOffsets.forEach(([x, y, z]) => {
      const m = new THREE.Mesh(hemoGeo, hemoMat);
      m.position.set(x, y, z);
      hemoGroup.add(m);
    });
    cellGroup.add(hemoGroup);

    // 4. Oxygen-Binding Molecules (pearl white markers orbiting heme clusters)
    const oxygenGroup = new THREE.Group();
    const oxyGeo = new THREE.SphereGeometry(0.085, 20, 20);
    const oxyMat = new THREE.MeshPhysicalMaterial({
      color: 0xf5f3f4,
      emissive: 0xd3d3d3,
      emissiveIntensity: 0.25,
      roughness: 0.18,
      metalness: 0.1,
      clearcoat: 0.8,
    });
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const o = new THREE.Mesh(oxyGeo, oxyMat);
      o.position.set(Math.cos(angle) * 0.78, (i % 2 === 0 ? 1 : -1) * 0.18, Math.sin(angle) * 0.78);
      oxygenGroup.add(o);
    }
    cellGroup.add(oxygenGroup);

    // 5. Surface Antigen Receptors (A = cones, B = spheres, Rh = vertical pins)
    const antigenGroup = new THREE.Group();
    const aAntigenGroup = new THREE.Group();
    const bAntigenGroup = new THREE.Group();
    const rhAntigenGroup = new THREE.Group();

    const aGeo = new THREE.ConeGeometry(0.065, 0.22, 12);
    const aMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.2 });
    const bGeo = new THREE.SphereGeometry(0.075, 16, 16);
    const bMat = new THREE.MeshStandardMaterial({ color: 0xe5383b, roughness: 0.25, metalness: 0.35 });
    const rhGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.26, 10);
    const rhMat = new THREE.MeshStandardMaterial({ color: 0xd3d3d3, roughness: 0.35, metalness: 0.65 });

    for (let i = 0; i < 14; i++) {
      const theta = (i / 14) * Math.PI * 2;
      const rx = Math.cos(theta) * 1.66;
      const rz = Math.sin(theta) * 1.66;

      const aM = new THREE.Mesh(aGeo, aMat);
      aM.position.set(rx, 0.14, rz);
      aM.rotation.z = -Math.cos(theta) * 0.9;
      aM.rotation.x = Math.sin(theta) * 0.9;
      aAntigenGroup.add(aM);

      const bM = new THREE.Mesh(bGeo, bMat);
      bM.position.set(Math.cos(theta + 0.22) * 1.68, -0.1, Math.sin(theta + 0.22) * 1.68);
      bAntigenGroup.add(bM);

      if (i % 2 === 0) {
        const rhM = new THREE.Mesh(rhGeo, rhMat);
        rhM.position.set(Math.cos(theta + 0.11) * 1.4, 0.44, Math.sin(theta + 0.11) * 1.4);
        rhAntigenGroup.add(rhM);
      }
    }

    antigenGroup.add(aAntigenGroup, bAntigenGroup, rhAntigenGroup);
    cellGroup.add(antigenGroup);

    // Subtle grounded radial contact shadow disc
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sctx = shadowCanvas.getContext('2d');
    if (sctx) {
      const grad = sctx.createRadialGradient(64, 64, 4, 64, 64, 60);
      grad.addColorStop(0, 'rgba(102, 7, 8, 0.45)');
      grad.addColorStop(1, 'rgba(11, 9, 10, 0)');
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 128, 128);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 4.2),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -1.45;
    scene.add(shadowPlane);

    const onResize = () => {
      const nextW = Math.max(container.clientWidth, 320);
      const nextH = Math.max(container.clientHeight, 440);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let isVisible = true;
    let loopActive = false;
    let explodeFactor = 0;

    const tick = () => {
      if (disposed || !isVisible) {
        loopActive = false;
        return;
      }
      loopActive = true;
      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.getElapsedTime();
      const st = stateRef.current;

      if (st.resetRequested) {
        camera.position.set(0, 2.2, 5.2);
        controls.target.set(0, 0, 0);
        st.resetRequested = false;
      }

      const targetExplode =
        st.exploded || st.selectedPart === 'hemoglobin' || st.selectedPart === 'oxygen' ? 1 : 0;
      explodeFactor = THREE.MathUtils.damp(explodeFactor, targetExplode, 5.5, delta);

      outerMesh.position.y = explodeFactor * 0.95;
      outerMat.opacity = THREE.MathUtils.damp(
        outerMat.opacity,
        targetExplode > 0.5 ? 0.36 : 0.94,
        5.5,
        delta
      );
      cytoMesh.position.y = -explodeFactor * 0.72;
      hemoGroup.position.y = explodeFactor * 0.08;
      hemoGroup.rotation.y = elapsed * 0.35;
      oxygenGroup.rotation.y = -elapsed * 0.45;
      oxygenGroup.position.y = explodeFactor * 0.32;

      hemoMat.emissiveIntensity = st.selectedPart === 'hemoglobin' ? 1.15 : 0.32;
      oxyMat.emissiveIntensity = st.selectedPart === 'oxygen' ? 0.95 : 0.22;

      aAntigenGroup.visible = st.antigenProfile === 'A+' || st.antigenProfile === 'AB+';
      bAntigenGroup.visible = st.antigenProfile === 'B+' || st.antigenProfile === 'AB+';
      rhAntigenGroup.visible = st.antigenProfile !== 'O-';

      cellGroup.rotation.y = elapsed * 0.16;

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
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
      controls.dispose();
      outerGeo.dispose();
      outerMat.dispose();
      cytoGeo.dispose();
      cytoMat.dispose();
      hemoGeo.dispose();
      hemoMat.dispose();
      oxyGeo.dispose();
      oxyMat.dispose();
      aGeo.dispose();
      aMat.dispose();
      bGeo.dispose();
      bMat.dispose();
      rhGeo.dispose();
      rhMat.dispose();
      bumpTex.dispose();
      shadowTex.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, []);

  const info = PART_DESCRIPTIONS[selectedPart];

  return (
    <div className="relative overflow-hidden rounded-[14px] border border-white/12 bg-[#0B090A]">
      {/* Top minimal viewport spec bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-[#161A1D] px-5 py-3.5">
        <div>
          <h3 className="font-display text-base font-semibold text-white">{info.title}</h3>
          <p className="text-xs text-[#B1A7A6]">{info.subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setExploded((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              exploded
                ? 'border-[#E5383B] bg-[#660708] text-white'
                : 'border-white/15 bg-[#0B090A] text-[#D3D3D3] hover:border-white/30 hover:text-white'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            {exploded ? 'Assemble Cell' : 'Exploded Cutaway'}
          </button>
          <button
            type="button"
            onClick={() => {
              stateRef.current.resetRequested = true;
              setSelectedPart('overview');
              setExploded(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-[#0B090A] px-3 py-1.5 text-xs font-medium text-[#D3D3D3] transition-colors hover:border-white/30 hover:text-white whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset View
          </button>
        </div>
      </div>

      {/* Unobstructed 3D Canvas Viewport */}
      <div className="relative h-[440px] w-full sm:h-[520px]">
        {fallback ? (
          <div className="flex h-full w-full flex-col items-center justify-center bg-[#0B090A] p-8 text-center">
            <div className="mb-4 h-28 w-28 rounded-full border-4 border-[#BA181B] bg-[#660708]/50 shadow-inner" />
            <p className="font-display text-lg font-semibold text-white">Interactive 3D Preview Unavailable</p>
            <p className="mt-2 max-w-md text-sm text-[#B1A7A6]">
              Your browser does not currently support WebGL. Select any anatomical layer below to read its educational summary.
            </p>
          </div>
        ) : (
          <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
        )}

        {/* Unified Collapsible Bottom Dock — solid/rgba surface (no backdrop-blur over WebGL) */}
        <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex flex-col items-center px-3">
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-[#161A1D]/95 px-3 py-1 text-xs font-medium text-[#D3D3D3] transition-colors hover:text-white"
          >
            {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            {dockOpen ? 'Hide Controls' : 'Show Controls'}
          </button>

          {dockOpen && (
            <div className="pointer-events-auto w-full max-w-[880px] rounded-xl border border-white/15 bg-[#161A1D]/95 p-3.5">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['overview', 'membrane', 'hemoglobin', 'oxygen', 'antigens'] as InspectPart[]).map((part) => (
                    <button
                      key={part}
                      type="button"
                      onClick={() => setSelectedPart(part)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                        selectedPart === part
                          ? 'bg-[#BA181B] text-white'
                          : 'bg-[#0B090A] text-[#D3D3D3] hover:text-white'
                      }`}
                    >
                      {part}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 border-t border-white/10 pt-2 md:border-t-0 md:border-l md:pt-0 md:pl-3">
                  <span className="text-xs text-[#B1A7A6] whitespace-nowrap">Antigens:</span>
                  {(['A+', 'B+', 'AB+', 'O-'] as AntigenProfile[]).map((grp) => (
                    <button
                      key={grp}
                      type="button"
                      onClick={() => {
                        setAntigenProfile(grp);
                        setSelectedPart('antigens');
                      }}
                      className={`font-mono-num rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        antigenProfile === grp
                          ? 'bg-[#660708] text-white ring-1 ring-[#E5383B]'
                          : 'bg-[#0B090A] text-[#D3D3D3] hover:text-white'
                      }`}
                    >
                      {grp}
                    </button>
                  ))}
                </div>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-[#D3D3D3]">{info.body}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
