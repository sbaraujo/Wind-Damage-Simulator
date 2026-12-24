import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Maximize2, RotateCcw, ChevronDown, ChevronUp, Play, Pause, Wind } from 'lucide-react';
import { DirectionResult, StructuralParams } from '../types/sygma';
import { resolveSectionByName } from '../engine/v2/sectionLibrary';

export type ViewerMode = 'geometria' | 'pressao' | 'utilizacao' | 'wireframe';

interface StructuralViewer3DProps {
  estrutura: StructuralParams;
  directionResult?: DirectionResult;
  compact?: boolean;
  onExpand?: () => void;
  initialMode?: ViewerMode;
}

const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return true;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

function pressureToColor(cpNet: number): number {
  if (cpNet >= 0.6) return 0xef4444;
  if (cpNet >= 0.25) return 0xf97316;
  if (cpNet >= 0) return 0xfacc15;
  if (cpNet >= -0.45) return 0x38bdf8;
  if (cpNet >= -0.85) return 0x0284c7;
  return 0x1d4ed8;
}

function utilToColor(u: number): number {
  if (u <= 0.7) return 0x22c55e;
  if (u <= 0.9) return 0x84cc16;
  if (u <= 1.0) return 0xeab308;
  if (u <= 1.2) return 0xf97316;
  return 0xef4444;
}

function createCorrugatedTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#9aa8ba';
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 16) {
      const grad = ctx.createLinearGradient(x, 0, x + 16, 0);
      grad.addColorStop(0, '#7c8a9d');
      grad.addColorStop(0.3, '#bcc7d6');
      grad.addColorStop(0.7, '#9aa8ba');
      grad.addColorStop(1, '#6d7b8e');
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, 16, 256);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGroundTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f1b2d';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 512; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface DynamicParticlesState {
  group: THREE.Group;
  points: THREE.Points;
  positions: Float32Array;
  speeds: Float32Array;
  spanX: number;
  roofHeight: number;
  width: number;
  length: number;
  count: number;
}

export const StructuralViewer3D: React.FC<StructuralViewer3DProps> = ({
  estrutura,
  directionResult,
  compact = false,
  onExpand,
  initialMode = 'geometria',
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<ViewerMode>(initialMode);
  const [showCladding, setShowCladding] = useState(true);
  const [showRoof, setShowRoof] = useState(true);
  const [showWindArrows, setShowWindArrows] = useState(true);
  const [explode, setExplode] = useState(0);
  const [deformed, setDeformed] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [contextLost, setContextLost] = useState(false);

  // Dynamic 3D simulation state
  const [isPlaying, setIsPlaying] = useState(!compact);
  const [simSpeed, setSimSpeed] = useState(1);
  const [gustFactor, setGustFactor] = useState(1.0); // 0.3 → 1.6 visual wind intensity readout
  const playingRef = useRef(isPlaying);
  const speedRef = useRef(simSpeed);
  const baseRoofRef = useRef<{ group?: THREE.Group; swayGroup?: THREE.Group; baseDispMm: number }>({ baseDispMm: 35 });

  playingRef.current = isPlaying;
  speedRef.current = simSpeed;

  const sceneRefs = useRef<{
    renderer?: THREE.WebGLRenderer;
    scene?: THREE.Scene;
    camera?: THREE.PerspectiveCamera;
    controls?: OrbitControls;
    modelGroup?: THREE.Group;
    particles?: DynamicParticlesState;
    swayGroup?: THREE.Group;
    roofGroup?: THREE.Group;
    requestRender?: () => void;
    ensureLoop?: () => void;
  }>({});

  // Build WebGL renderer once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(240, container.clientWidth);
    const height = Math.max(180, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(compact ? 0x0c1a2f : 0x071224);
    scene.fog = new THREE.Fog(compact ? 0x0c1a2f : 0x071224, 95, 270);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.5, 500);
    camera.position.set(46, 26, 52);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.minDistance = 12;
    controls.maxDistance = 190;
    controls.target.set(0, 4.5, 0);
    controls.update();

    const hemi = new THREE.HemisphereLight(0xcbe5ff, 0x1e293b, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.55);
    keyLight.position.set(55, 65, 45);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 5;
    keyLight.shadow.camera.far = 200;
    keyLight.shadow.camera.left = -65;
    keyLight.shadow.camera.right = 65;
    keyLight.shadow.camera.top = 65;
    keyLight.shadow.camera.bottom = -65;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.75);
    rimLight.position.set(-50, 28, -45);
    scene.add(rimLight);

    const groundTex = createGroundTexture();
    const groundGeo = new THREE.PlaneGeometry(260, 260);
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.92,
      metalness: 0.05,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.04;
    ground.receiveShadow = true;
    scene.add(ground);

    const modelGroup = new THREE.Group();
    scene.add(modelGroup);

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let loopRunning = false;
    let lastTime = performance.now();
    let elapsedSim = 0;
    let lastHudUpdate = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const advanceSimulation = (dt: number) => {
      elapsedSim += dt * speedRef.current;
      const pState = sceneRefs.current.particles;
      // Gust modulation curve (smooth deterministic superposition of harmonics)
      const gust = 0.72 + 0.34 * Math.sin(elapsedSim * 1.4) + 0.18 * Math.sin(elapsedSim * 3.1);

      if (pState) {
        const arr = pState.positions;
        const halfW = pState.width * 0.52;
        const halfSpan = pState.spanX * 0.5;
        const spdMul = 22 * speedRef.current * gust;
        for (let i = 0; i < pState.count; i++) {
          const idx = i * 3;
          let x = arr[idx] + pState.speeds[i] * spdMul * dt;
          if (x > halfSpan) {
            x = -halfSpan;
          }
          arr[idx] = x;
          // Aerodynamic deflection lifting particles smoothly over the pitched roof
          if (Math.abs(x) < halfW * 1.35) {
            const norm = Math.cos((x / (halfW * 1.35)) * (Math.PI * 0.5));
            const baseAlt = (i % 7) * 1.85 + 2.2;
            arr[idx + 1] = Math.max(baseAlt, baseAlt + norm * (pState.roofHeight * 0.55));
          } else {
            arr[idx + 1] = (i % 7) * 1.85 + 2.2;
          }
        }
        pState.points.geometry.attributes.position.needsUpdate = true;
      }

      // Dynamic structural sway (amplified clearly for engineering inspection)
      const swayG = baseRoofRef.current.swayGroup;
      if (swayG) {
        const amp = Math.min(0.065, Math.max(0.01, (baseRoofRef.current.baseDispMm / 1000) * 0.45));
        swayG.rotation.z = -amp * gust * (0.65 + 0.35 * Math.sin(elapsedSim * 2.6));
      }
      // Subtle aerodynamic roof panel uplift flutter during peak gusts
      const roofG = baseRoofRef.current.group;
      if (roofG) {
        const lift = Math.max(0, gust - 0.85) * 0.28;
        roofG.position.y = (roofG.userData.baseY ?? 0) + lift;
      }

      const now = performance.now();
      if (now - lastHudUpdate > 180) {
        lastHudUpdate = now;
        setGustFactor(Number(gust.toFixed(2)));
      }
    };

    const tick = () => {
      if (disposed) return;
      if (!playingRef.current) {
        loopRunning = false;
        return;
      }
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      advanceSimulation(dt);
      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    const ensureLoop = () => {
      if (!loopRunning && playingRef.current && !disposed) {
        loopRunning = true;
        lastTime = performance.now();
        tick();
      }
    };

    const requestRender = () => {
      if (disposed || loopRunning) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    controls.addEventListener('change', requestRender);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const onResize = () => {
      if (!container || disposed) return;
      const w = Math.max(240, container.clientWidth);
      const h = Math.max(180, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    sceneRefs.current = { renderer, scene, camera, controls, modelGroup, requestRender, ensureLoop };
    if (playingRef.current) ensureLoop();
    else requestRender();

    return () => {
      disposed = true;
      loopRunning = false;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      groundGeo.dispose();
      groundMat.dispose();
      groundTex.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [compact]);

  // Trigger animation loop whenever Play/Pause toggles
  useEffect(() => {
    if (isPlaying) {
      sceneRefs.current.ensureLoop?.();
    } else {
      // Reset sway smoothly when paused
      if (baseRoofRef.current.swayGroup) baseRoofRef.current.swayGroup.rotation.z = 0;
      if (baseRoofRef.current.group) {
        baseRoofRef.current.group.position.y = baseRoofRef.current.group.userData.baseY ?? 0;
      }
      sceneRefs.current.requestRender?.();
    }
  }, [isPlaying]);

  // Rebuild parametric structural model whenever params or view settings change
  useEffect(() => {
    const { modelGroup, camera, controls, requestRender, ensureLoop } = sceneRefs.current;
    if (!modelGroup || !camera || !controls || !requestRender) return;

    const disposables: Array<{ dispose: () => void }> = [];
    while (modelGroup.children.length > 0) {
      const child = modelGroup.children[0];
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
          else m.material?.dispose();
        }
      });
      modelGroup.remove(child);
    }

    const W = Math.max(8, estrutura.larguraM);
    const L = Math.max(12, estrutura.comprimentoM);
    const H = Math.max(4, estrutura.alturaPilaresM);
    const slopeRad = (estrutura.inclinacaoGraus * Math.PI) / 180;
    const isOnePitch = estrutura.tipoCobertura === 'uma_agua';
    const isShed = estrutura.tipoCobertura === 'shed';
    const ridgeRise = isOnePitch ? W * Math.tan(slopeRad) : isShed ? 2.4 : (W / 2) * Math.tan(slopeRad);
    const nFrames = Math.max(3, Math.min(18, estrutura.numeroPorticos));
    const baySpacing = L / (nFrames - 1);
    const isConcrete = estrutura.tipologia.includes('concreto');
    const explodeOffset = explode * 3.5;
    const baseDispMm = directionResult?.deslocamentoTopoMm ?? 35;

    const swayTopX = deformed ? Math.min(2.6, Math.max(0.45, (baseDispMm / 1000) * 18)) : 0;

    const corrTex = createCorrugatedTexture();
    disposables.push(corrTex);

    const frameCheckPilar = directionResult?.verificacoes.find((c) => c.categoria === 'pilares')?.indiceUtilizacao ?? 0.65;
    const frameCheckViga = directionResult?.verificacoes.find((c) => c.categoria === 'vigas')?.indiceUtilizacao ?? 0.72;
    const frameCheckTerca = directionResult?.verificacoes.find((c) => c.categoria === 'tercas')?.indiceUtilizacao ?? 0.85;
    const frameCheckTelha = directionResult?.verificacoes.find((c) => c.categoria === 'telhas')?.indiceUtilizacao ?? 0.78;
    const frameCheckContrav = directionResult?.verificacoes.find((c) => c.categoria === 'contraventamentos')?.indiceUtilizacao ?? 0.6;

    const colMat = new THREE.MeshStandardMaterial({
      color:
        mode === 'utilizacao'
          ? utilToColor(frameCheckPilar)
          : mode === 'wireframe'
          ? 0x38bdf8
          : isConcrete
          ? 0x9ca3af
          : 0x334155,
      metalness: isConcrete ? 0.1 : 0.72,
      roughness: isConcrete ? 0.78 : 0.34,
      wireframe: mode === 'wireframe',
    });

    const beamMat = new THREE.MeshStandardMaterial({
      color:
        mode === 'utilizacao'
          ? utilToColor(frameCheckViga)
          : mode === 'wireframe'
          ? 0x7dd3fc
          : isConcrete
          ? 0xb6bec8
          : 0x475569,
      metalness: isConcrete ? 0.08 : 0.78,
      roughness: isConcrete ? 0.72 : 0.28,
      wireframe: mode === 'wireframe',
    });

    const purlinMat = new THREE.MeshStandardMaterial({
      color: mode === 'utilizacao' ? utilToColor(frameCheckTerca) : 0x64748b,
      metalness: 0.75,
      roughness: 0.32,
      wireframe: mode === 'wireframe',
    });

    const braceMat = new THREE.MeshStandardMaterial({
      color: mode === 'utilizacao' ? utilToColor(frameCheckContrav) : 0xf97316,
      metalness: 0.6,
      roughness: 0.4,
    });

    const slabMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.9,
      metalness: 0.05,
    });

    const footingMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.92,
      metalness: 0.02,
    });

    // Fixed foundation slab
    const slab = new THREE.Mesh(new THREE.BoxGeometry(W + 3.2, 0.38, L + 3.2), slabMat);
    slab.position.set(0, 0.19 - explodeOffset * 0.4, 0);
    slab.receiveShadow = true;
    modelGroup.add(slab);

    // Superstructure group that dynamically sways under gust oscillation
    const swayGroup = new THREE.Group();
    swayGroup.position.set(0, 0, 0);
    modelGroup.add(swayGroup);

    const addMember = (
      p1: THREE.Vector3,
      p2: THREE.Vector3,
      thick: number,
      height: number,
      mat: THREE.Material,
      parent: THREE.Group
    ) => {
      const dist = p1.distanceTo(p2);
      if (dist < 0.05) return;
      const geo = new THREE.BoxGeometry(thick, height, dist);
      const mesh = new THREE.Mesh(geo, mat);
      const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
      mesh.position.copy(mid);
      mesh.lookAt(p2);
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = true;
      parent.add(mesh);
    };

    const framesGroup = new THREE.Group();
    const matCat = isConcrete ? 'concreto' : estrutura.materialPrincipal.tipo === 'madeira' ? 'madeira' : 'aco';
    const pilSec = resolveSectionByName(estrutura.perfilPilar, matCat).section;
    const vigSec = resolveSectionByName(estrutura.perfilViga, matCat).section;
    const terSec = resolveSectionByName(estrutura.perfilTerca, matCat).section;

    // Dimensões visuais proporcionais às seções reais cadastradas/otimizadas (escala ampliada p/ legibilidade)
    const visualScale = isConcrete ? 1.15 : 1.35;
    const colThick = Math.max(0.24, Math.min(0.95, (pilSec.bf_mm / 1000) * visualScale + (isConcrete ? 0.2 : 0.14)));
    const colDepth = Math.max(0.28, Math.min(1.05, (pilSec.d_mm / 1000) * visualScale + (isConcrete ? 0.15 : 0.08)));
    const beamH = Math.max(0.26, Math.min(1.05, (vigSec.d_mm / 1000) * visualScale + (isConcrete ? 0.22 : 0.08)));
    const beamThick = Math.max(0.16, Math.min(0.55, (vigSec.bf_mm / 1000) * visualScale + 0.06));
    const purlinH = Math.max(0.12, Math.min(0.36, (terSec.d_mm / 1000) * 1.1));

    for (let i = 0; i < nFrames; i++) {
      const z = -L / 2 + i * baySpacing;
      const isEdge = i === 0 || i === nFrames - 1;
      const localSway = deformed ? swayTopX * (isEdge ? 0.45 : 1.0) : 0;

      [-W / 2, W / 2].forEach((x) => {
        const foot = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.6, 1.8), footingMat);
        foot.position.set(x, -0.3 - explodeOffset * 0.5, z);
        modelGroup.add(foot);
      });

      const baseL = new THREE.Vector3(-W / 2, 0.35, z);
      const baseR = new THREE.Vector3(W / 2, 0.35, z);
      const topL = new THREE.Vector3(-W / 2 + localSway, H + 0.35, z);
      const topR = new THREE.Vector3(W / 2 + localSway, isOnePitch ? H + ridgeRise + 0.35 : H + 0.35, z);

      addMember(baseL, topL, colThick, colDepth, colMat, framesGroup);
      addMember(baseR, topR, colThick, colDepth, colMat, framesGroup);

      if (estrutura.numeroVaosTransversais >= 2 && !isOnePitch) {
        const step = W / estrutura.numeroVaosTransversais;
        for (let s = 1; s < estrutura.numeroVaosTransversais; s++) {
          const xi = -W / 2 + s * step;
          const distFromRidge = Math.abs(xi) / (W / 2);
          const yi = H + ridgeRise * (1 - distFromRidge) + 0.35;
          addMember(
            new THREE.Vector3(xi, 0.35, z),
            new THREE.Vector3(xi + localSway * 0.85, yi, z),
            colThick * 0.85,
            colDepth * 0.85,
            colMat,
            framesGroup
          );
        }
      }

      if (isOnePitch) {
        addMember(topL, topR, beamThick, beamH, beamMat, framesGroup);
      } else if (isShed) {
        const bays = 3;
        const bw = W / bays;
        for (let b = 0; b < bays; b++) {
          const x0 = -W / 2 + b * bw + localSway;
          const x1 = x0 + bw;
          const pA = new THREE.Vector3(x0, H + 0.35, z);
          const pPeak = new THREE.Vector3(x0 + bw * 0.25, H + ridgeRise + 0.35, z);
          const pB = new THREE.Vector3(x1, H + 0.35, z);
          addMember(pA, pPeak, beamThick * 0.8, beamH * 0.72, beamMat, framesGroup);
          addMember(pPeak, pB, beamThick * 0.8, beamH * 0.72, beamMat, framesGroup);
          addMember(pA, pB, 0.16, 0.2, purlinMat, framesGroup);
        }
      } else {
        const ridge = new THREE.Vector3(localSway, H + ridgeRise + 0.35, z);
        addMember(topL, ridge, beamThick, beamH, beamMat, framesGroup);
        addMember(ridge, topR, beamThick, beamH, beamMat, framesGroup);

        if (estrutura.tipoCobertura === 'trelica' || estrutura.tipologia === 'trelica_metalica') {
          addMember(
            new THREE.Vector3(-W / 2 + localSway, H - 0.85, z),
            new THREE.Vector3(W / 2 + localSway, H - 0.85, z),
            0.16,
            0.18,
            beamMat,
            framesGroup
          );
          for (let d = 1; d < 6; d++) {
            const tx = -W / 2 + (W * d) / 6 + localSway;
            const tyTop = H + ridgeRise * (1 - Math.abs(tx - localSway) / (W / 2)) + 0.35;
            addMember(new THREE.Vector3(tx, H - 0.85, z), new THREE.Vector3(tx, tyTop, z), 0.1, 0.1, purlinMat, framesGroup);
          }
        }
      }

      if (i < nFrames - 1 && (i === 0 || i === nFrames - 2 || i === Math.floor(nFrames / 2))) {
        const zNext = z + baySpacing;
        const swayN = deformed ? swayTopX * (i + 1 === nFrames - 1 ? 0.45 : 1.0) : 0;
        addMember(new THREE.Vector3(-W / 2, 0.5, z), new THREE.Vector3(-W / 2 + swayN, H, zNext), 0.07, 0.07, braceMat, framesGroup);
        addMember(new THREE.Vector3(-W / 2 + localSway, H, z), new THREE.Vector3(-W / 2, 0.5, zNext), 0.07, 0.07, braceMat, framesGroup);
        addMember(new THREE.Vector3(W / 2, 0.5, z), new THREE.Vector3(W / 2 + swayN, H, zNext), 0.07, 0.07, braceMat, framesGroup);
        addMember(new THREE.Vector3(W / 2 + localSway, H, z), new THREE.Vector3(W / 2, 0.5, zNext), 0.07, 0.07, braceMat, framesGroup);
      }
    }
    swayGroup.add(framesGroup);

    const purlinGroup = new THREE.Group();
    const nPurlinsSide = 4;
    for (let k = 0; k <= nPurlinsSide; k++) {
      const f = k / nPurlinsSide;
      if (isOnePitch) {
        const x = -W / 2 + f * W + swayTopX * 0.8;
        const y = H + f * ridgeRise + 0.65;
        addMember(new THREE.Vector3(x, y, -L / 2), new THREE.Vector3(x, y, L / 2), 0.12, purlinH, purlinMat, purlinGroup);
      } else {
        const xL = -W / 2 + f * (W / 2) + swayTopX * 0.8;
        const yL = H + f * ridgeRise + 0.65;
        addMember(new THREE.Vector3(xL, yL, -L / 2), new THREE.Vector3(xL, yL, L / 2), 0.12, purlinH, purlinMat, purlinGroup);
        const xR = W / 2 - f * (W / 2) + swayTopX * 0.8;
        addMember(new THREE.Vector3(xR, yL, -L / 2), new THREE.Vector3(xR, yL, L / 2), 0.12, purlinH, purlinMat, purlinGroup);
      }
    }
    purlinGroup.position.y = explodeOffset * 0.65;
    swayGroup.add(purlinGroup);

    let roofGroup: THREE.Group | undefined;
    if (showRoof) {
      roofGroup = new THREE.Group();
      const surfC1 = directionResult?.superficies.find((s) => s.codigo === 'C-1')?.cpNet ?? -0.9;
      const surfC2 = directionResult?.superficies.find((s) => s.codigo === 'C-2')?.cpNet ?? -0.65;

      const makeRoofMat = (cp: number) =>
        new THREE.MeshStandardMaterial({
          color:
            mode === 'pressao'
              ? pressureToColor(cp)
              : mode === 'utilizacao'
              ? utilToColor(frameCheckTelha)
              : 0xb7c4d3,
          map: mode === 'geometria' ? corrTex : null,
          metalness: mode === 'geometria' ? 0.58 : 0.15,
          roughness: mode === 'geometria' ? 0.36 : 0.55,
          transparent: mode !== 'geometria',
          opacity: mode === 'geometria' ? 0.96 : mode === 'wireframe' ? 0.25 : 0.84,
          side: THREE.DoubleSide,
          wireframe: mode === 'wireframe',
        });

      const over = 0.7;
      if (isOnePitch) {
        const slopeLen = Math.hypot(W + over * 2, ridgeRise);
        const panel = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.14, L + over * 2), makeRoofMat(surfC1));
        panel.position.set(swayTopX * 0.8, H + ridgeRise / 2 + 0.78, 0);
        panel.rotation.z = Math.atan2(ridgeRise, W);
        panel.castShadow = !isSoftwareGl;
        roofGroup.add(panel);
      } else {
        const halfW = W / 2 + over;
        const slopeLen = Math.hypot(halfW, ridgeRise);
        const ang = Math.atan2(ridgeRise, W / 2);

        const leftPanel = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.14, L + over * 2), makeRoofMat(surfC1));
        leftPanel.position.set(-W / 4 + swayTopX * 0.8, H + ridgeRise / 2 + 0.78, 0);
        leftPanel.rotation.z = ang;
        leftPanel.castShadow = !isSoftwareGl;
        roofGroup.add(leftPanel);

        const rightPanel = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.14, L + over * 2), makeRoofMat(surfC2));
        rightPanel.position.set(W / 4 + swayTopX * 0.8, H + ridgeRise / 2 + 0.78, 0);
        rightPanel.rotation.z = -ang;
        rightPanel.castShadow = !isSoftwareGl;
        roofGroup.add(rightPanel);
      }
      roofGroup.position.y = explodeOffset * 1.4;
      roofGroup.userData.baseY = explodeOffset * 1.4;
      swayGroup.add(roofGroup);
    }

    if (showCladding && !compact) {
      const cpFA = directionResult?.superficies.find((s) => s.codigo === 'F-A')?.cpNet ?? 0.5;
      const cpFB = directionResult?.superficies.find((s) => s.codigo === 'F-B')?.cpNet ?? -0.5;
      const cpFC = directionResult?.superficies.find((s) => s.codigo === 'F-C')?.cpNet ?? -0.6;
      const cpFD = directionResult?.superficies.find((s) => s.codigo === 'F-D')?.cpNet ?? -0.6;

      const makeWallMat = (cp: number) =>
        new THREE.MeshStandardMaterial({
          color: mode === 'pressao' ? pressureToColor(cp) : mode === 'utilizacao' ? 0x64748b : 0x7a8ca3,
          metalness: mode === 'geometria' ? 0.35 : 0.1,
          roughness: 0.6,
          transparent: true,
          opacity: mode === 'pressao' ? 0.62 : mode === 'wireframe' ? 0.12 : 0.32,
          side: THREE.DoubleSide,
          wireframe: mode === 'wireframe',
          depthWrite: false,
        });

      const wL = new THREE.Mesh(new THREE.PlaneGeometry(L, H * 0.75), makeWallMat(cpFA));
      wL.rotation.y = Math.PI / 2;
      wL.position.set(-W / 2 - explodeOffset * 0.9, H * 0.625, 0);
      swayGroup.add(wL);

      const wR = new THREE.Mesh(new THREE.PlaneGeometry(L, H * 0.75), makeWallMat(cpFB));
      wR.rotation.y = -Math.PI / 2;
      wR.position.set(W / 2 + explodeOffset * 0.9, H * 0.625, 0);
      swayGroup.add(wR);

      const wFront = new THREE.Mesh(new THREE.PlaneGeometry(W, H * 0.75), makeWallMat(cpFC));
      wFront.position.set(0, H * 0.625, L / 2 + explodeOffset * 0.9);
      swayGroup.add(wFront);

      const wBack = new THREE.Mesh(new THREE.PlaneGeometry(W, H * 0.75), makeWallMat(cpFD));
      wBack.rotation.y = Math.PI;
      wBack.position.set(0, H * 0.625, -L / 2 - explodeOffset * 0.9);
      swayGroup.add(wBack);
    }

    // Wind direction arrows + dynamic airflow particle field
    const windDeg = directionResult?.relativeAngleDeg ?? 25;
    const windRad = (windDeg * Math.PI) / 180;

    if (showWindArrows) {
      const arrowGroup = new THREE.Group();
      const dist = Math.max(W, L) * 0.62;
      for (let k = -1; k <= 1; k++) {
        const origin = new THREE.Vector3(-dist, H * 0.45 + (k + 1) * 2.2, k * (L * 0.22));
        const arrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), origin, Math.max(7, dist * 0.36), 0x38bdf8, 1.9, 1.15);
        arrowGroup.add(arrow);
      }
      arrowGroup.rotation.y = -windRad;
      modelGroup.add(arrowGroup);
    }

    // Dynamic animated 3D airflow particles
    const pCount = compact ? 140 : 280;
    const spanX = Math.max(W, L) * 2.1;
    const positions = new Float32Array(pCount * 3);
    const speeds = new Float32Array(pCount);
    for (let i = 0; i < pCount; i++) {
      // Deterministic spread (no flicker on rebuild)
      const u = ((i * 73) % pCount) / pCount;
      const v = ((i * 131) % pCount) / pCount;
      positions[i * 3] = (u - 0.5) * spanX;
      positions[i * 3 + 1] = (i % 7) * 1.85 + 2.2;
      positions[i * 3 + 2] = (v - 0.5) * (L * 1.25);
      speeds[i] = 0.72 + ((i * 29) % 100) / 160;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0x38bdf8,
      size: compact ? 0.65 : 0.9,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const points = new THREE.Points(pGeo, pMat);
    const pGroup = new THREE.Group();
    pGroup.add(points);
    pGroup.rotation.y = -windRad;
    modelGroup.add(pGroup);

    sceneRefs.current.particles = {
      group: pGroup,
      points,
      positions,
      speeds,
      spanX,
      roofHeight: H + ridgeRise,
      width: W,
      length: L,
      count: pCount,
    };
    baseRoofRef.current = { group: roofGroup, swayGroup, baseDispMm };

    const maxDim = Math.max(W, L, H * 2.2);
    camera.position.set(maxDim * 0.88, maxDim * (compact ? 0.36 : 0.42), maxDim * (compact ? 0.92 : 0.96));
    controls.target.set(0, H * 0.45, 0);
    controls.update();

    if (playingRef.current) ensureLoop?.();
    else requestRender();

    return () => {
      disposables.forEach((d) => d.dispose());
    };
  }, [estrutura, directionResult, mode, showCladding, showRoof, showWindArrows, explode, deformed, compact]);

  const handleResetView = () => {
    const { camera, controls, requestRender } = sceneRefs.current;
    if (!camera || !controls || !requestRender) return;
    const maxDim = Math.max(estrutura.larguraM, estrutura.comprimentoM, estrutura.alturaPilaresM * 2.2);
    camera.position.set(maxDim * 0.88, maxDim * 0.42, maxDim * 0.96);
    controls.target.set(0, estrutura.alturaPilaresM * 0.45, 0);
    controls.update();
    requestRender();
  };

  const liveVk = ((directionResult?.vkMs ?? 35) * gustFactor).toFixed(1);

  return (
    <div className={`relative w-full overflow-hidden rounded-lg bg-[#071224] ${compact ? 'h-[235px]' : 'h-[560px] lg:h-[640px]'}`}>
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#071224] text-sm text-slate-300 p-4 text-center">
          Contexto WebGL temporariamente indisponível. Tente recarregar a visualização 3D.
        </div>
      )}

      {compact ? (
        <>
          <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
            <button
              onClick={() => setIsPlaying((p) => !p)}
              className="p-1.5 rounded bg-[#050b17]/88 border border-sky-400/25 text-orange-400 hover:text-white"
              title={isPlaying ? 'Pausar vento dinâmico' : 'Simular vento dinâmico'}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={() => setMode((m) => (m === 'geometria' ? 'pressao' : m === 'pressao' ? 'utilizacao' : 'geometria'))}
              className="px-2 py-1 rounded bg-[#050b17]/88 border border-sky-400/25 text-[10.5px] font-medium text-sky-300 hover:text-white"
              title="Alternar modo de visualização"
            >
              {mode === 'geometria' ? 'Estrutura' : mode === 'pressao' ? 'Pressão' : 'Utilização'}
            </button>
            <button
              onClick={handleResetView}
              className="p-1.5 rounded bg-[#050b17]/88 border border-sky-400/25 text-slate-300 hover:text-white"
              title="Resetar câmera"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            {onExpand && (
              <button
                onClick={onExpand}
                className="p-1.5 rounded bg-[#050b17]/88 border border-sky-400/25 text-sky-300 hover:text-white"
                title="Abrir Modelagem 3D completa"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="absolute bottom-2 right-2.5 px-2 py-0.5 rounded bg-[#050b17]/85 border border-sky-400/15 text-[10px] text-slate-300 pointer-events-none">
            Rotação · Zoom · Pan
          </div>
        </>
      ) : (
        <>
          <div className="absolute top-3 left-3 bg-[#050b17]/92 border border-sky-400/20 rounded-md px-3 py-1.5 text-[11px] text-slate-200 pointer-events-none space-y-0.5">
            <div className="font-semibold text-white">{estrutura.templateNome}</div>
            <div className="text-slate-400 tabular-nums">
              {estrutura.comprimentoM} m × {estrutura.larguraM} m × {estrutura.alturaPilaresM} m · {estrutura.numeroPorticos} pórticos
              {directionResult ? ` · Direção ${directionResult.direction}` : ''}
            </div>
            <div className="font-mono text-[10px] text-sky-300">
              Pilar: {estrutura.perfilPilar} · Viga: {estrutura.perfilViga} · Terça: {estrutura.perfilTerca}
            </div>
          </div>

          <div className="absolute top-3 right-3 bg-[#050b17]/92 border border-sky-400/25 rounded-md px-3 py-1.5 text-[11px] text-slate-200 pointer-events-none space-y-0.5">
            <div className="flex items-center gap-1.5 text-sky-300 font-semibold">
              <Wind className="w-3.5 h-3.5" />
              {isPlaying ? 'Simulação Dinâmica Ativa' : 'Simulação Pausada'}
            </div>
            <div className="font-mono text-orange-400 tabular-nums">
              Rajada visual: {liveVk} m/s · Fator {gustFactor.toFixed(2)}×
            </div>
            <div className="text-[10px] text-slate-400">
              Oscilação visual amplificada (topo elást. ref.: {directionResult?.deslocamentoTopoMm.toFixed(1) ?? '—'} mm)
            </div>
          </div>

          {mode === 'pressao' && (
            <div className="absolute top-16 left-3 bg-[#050b17]/92 border border-sky-400/25 rounded-md px-2.5 py-2 text-[10.5px] text-slate-200 space-y-1 pointer-events-none">
              <div className="font-semibold text-sky-300">Mapa de Pressão Líquida (Cp,net)</div>
              <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-red-500" /> Sobrepressão alta (≥ +0,6)</div>
              <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-orange-500" /> Sobrepressão (+0,25 a +0,6)</div>
              <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-sky-400" /> Sucção leve (0 a −0,45)</div>
              <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-blue-700" /> Sucção severa (&lt; −0,85)</div>
            </div>
          )}
          {mode === 'utilizacao' && (
            <div className="absolute top-16 left-3 bg-[#050b17]/92 border border-sky-400/25 rounded-md px-2.5 py-2 text-[10.5px] text-slate-200 space-y-1 pointer-events-none">
              <div className="font-semibold text-sky-300">Índice de Utilização (Demanda / Resist.)</div>
              <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> ≤ 0,70 (Conforme com folga)</div>
              <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-yellow-500" /> 0,90 – 1,00 (Próximo do limite)</div>
              <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-orange-500" /> 1,00 – 1,20 (D3 — Alerta severo)</div>
              <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-red-500" /> &gt; 1,20 (Não conforme / D4+)</div>
            </div>
          )}

          {/* Collapsible Bottom Control Dock with Dynamic Simulation Controls */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 max-w-[96%] z-10 flex flex-col items-center">
            <button
              onClick={() => setDockOpen((v) => !v)}
              className="px-3 py-1 rounded-t-md bg-[#071429]/95 border border-b-0 border-sky-400/25 text-[11px] font-medium text-sky-300 hover:text-white flex items-center gap-1"
            >
              {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
              {dockOpen ? 'Ocultar controles' : 'Controles 3D'}
            </button>
            {dockOpen && (
              <div className="flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#071429]/95 border border-sky-400/25 text-xs">
                {/* Play / Pause Dynamic Wind */}
                <button
                  onClick={() => setIsPlaying((p) => !p)}
                  className={`px-3 py-1.5 rounded-md font-semibold flex items-center gap-1.5 text-[11px] whitespace-nowrap ${
                    isPlaying ? 'bg-orange-500 hover:bg-orange-400 text-white' : 'bg-sky-600 hover:bg-sky-500 text-white'
                  }`}
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-white" />}
                  {isPlaying ? 'Pausar' : 'Simular 3D'}
                </button>

                <select
                  value={simSpeed}
                  onChange={(e) => setSimSpeed(parseFloat(e.target.value))}
                  aria-label="Velocidade da simulação"
                  className="bg-[#040a15] border border-sky-400/20 rounded px-2 py-1 text-[11px] text-white font-mono"
                >
                  <option value={0.5}>0.5×</option>
                  <option value={1}>1.0×</option>
                  <option value={2}>2.0×</option>
                </select>

                <div className="flex items-center gap-1 bg-[#040a15] p-0.5 rounded-md border border-sky-400/15">
                  {(
                    [
                      ['geometria', 'Geometria'],
                      ['pressao', 'Pressão'],
                      ['utilizacao', 'Utilização'],
                      ['wireframe', 'Esqueleto'],
                    ] as Array<[ViewerMode, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => setMode(id)}
                      className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                        mode === id ? 'bg-sky-500 text-white' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <label className="flex items-center gap-1 text-[11px] text-slate-300 cursor-pointer select-none">
                  <input type="checkbox" checked={showRoof} onChange={(e) => setShowRoof(e.target.checked)} className="accent-sky-500" />
                  Cobertura
                </label>
                <label className="flex items-center gap-1 text-[11px] text-slate-300 cursor-pointer select-none">
                  <input type="checkbox" checked={showCladding} onChange={(e) => setShowCladding(e.target.checked)} className="accent-sky-500" />
                  Fecham.
                </label>
                <label className="flex items-center gap-1 text-[11px] text-slate-300 cursor-pointer select-none">
                  <input type="checkbox" checked={showWindArrows} onChange={(e) => setShowWindArrows(e.target.checked)} className="accent-sky-500" />
                  Setas
                </label>
                <label className="flex items-center gap-1 text-[11px] text-orange-300 cursor-pointer select-none">
                  <input type="checkbox" checked={deformed} onChange={(e) => setDeformed(e.target.checked)} className="accent-orange-500" />
                  Deform.
                </label>
                <div className="flex items-center gap-1 text-[11px] text-slate-300">
                  <span>Explodir</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={explode}
                    onChange={(e) => setExplode(parseFloat(e.target.value))}
                    className="w-14 accent-orange-500"
                  />
                </div>
                <button
                  onClick={handleResetView}
                  className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" /> Resetar
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
