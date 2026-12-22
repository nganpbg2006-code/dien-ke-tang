import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { buildGalvanometer } from './buildGalvanometer';
import {
  CAMERA_PRESETS,
  computeGalvanometerPhysics,
  type CameraPresetId,
  type SimulationParams,
} from './constants';
import { createBenchSurfaceTextures, createContactShadowTexture } from './textures';

interface GalvanometerViewportProps {
  params: SimulationParams;
  activePreset: CameraPresetId;
  presetTrigger: number;
}

// Pre-allocated scratch helpers (zero GC inside animation loop)
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2') || probe.getContext('webgl');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param) || '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export function GalvanometerViewport({
  params,
  activePreset,
  presetTrigger,
}: GalvanometerViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const paramsRef = useRef<SimulationParams>(params);
  const presetRef = useRef<{ id: CameraPresetId; active: boolean }>({
    id: activePreset,
    active: false,
  });
  const [contextLost, setContextLost] = useState(false);

  // Sync latest React props into mutable refs without rebuilding the WebGL scene
  useEffect(() => {
    paramsRef.current = params;
  }, [params]);

  useEffect(() => {
    if (presetTrigger > 0) {
      presetRef.current = { id: activePreset, active: true };
    }
  }, [activePreset, presetTrigger]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // Renderer configured with ACES Filmic tone mapping & software-WebGL cost guards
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
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);

    // Scene & horizon-matched studio fog
    const studioBgHex = 0xdce1e6;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(studioBgHex);
    scene.fog = new THREE.Fog(studioBgHex, 10, 24);

    // Mandatory studio environment reflection (RoomEnvironment) for copper, brass & acrylic
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Camera matched to Photo 1 on initial mount
    const initPreset = CAMERA_PRESETS.front;
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 60);
    camera.position.set(...initPreset.position);

    // Smooth OrbitControls (damping off only on software WebGL per performance guidelines)
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initPreset.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.minDistance = 1.65;
    controls.maxDistance = 9.5;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minPolarAngle = 0.04;
    controls.enablePan = false;
    controls.update();

    // Cancel camera preset glide the moment user starts manually orbiting
    const onControlStart = () => {
      presetRef.current.active = false;
    };
    controls.addEventListener('start', onControlStart);

    // Warm/Cool 3-point studio lighting rig + RectAreaLight softboxes on GPU
    const hemiLight = new THREE.HemisphereLight(0xf1f5fa, 0x9aa2ab, 0.92);
    hemiLight.position.set(0, 10, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.95);
    keyLight.position.set(4.2, 6.8, 4.4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    const d = 2.8;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.85);
    rimLight.position.set(-4.5, 3.8, -4.2);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softboxTop = new THREE.RectAreaLight(0xfffaf2, 2.2, 3.8, 2.4);
      softboxTop.position.set(0.5, 5.2, 2.4);
      softboxTop.lookAt(0, 1.0, 0);
      scene.add(softboxTop);
    }

    // Grounded terrazzo/granite laboratory tabletop matching the reference photos
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const benchTex = createBenchSurfaceTextures(maxAnisotropy);
    const floorGeo = new THREE.CircleGeometry(18, 96);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      map: benchTex.map,
      roughnessMap: benchTex.roughnessMap,
      roughness: 1.0,
      metalness: 0.02,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Soft radial contact shadow beneath the galvanometer base
    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(3.25, 3.25);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
    });
    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadow.position.set(0, 0.004, 0.02);
    scene.add(contactShadow);

    // Build the composite 3D Điện Kế Tang model
    const assembly = buildGalvanometer(maxAnisotropy);
    scene.add(assembly.root);

    // Pre-compile shaders on hardware GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Spring-damper state for realistic magnetic needle swing
    let needleAngleRad = 0;
    let needleVel = 0;
    let currentBaseRotRad = 0;
    let lastTurns = paramsRef.current.turns;

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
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
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function stepSimulation(dt: number) {
      const p = paramsRef.current;

      // Update active winding indicators & plugged jumper wire
      if (p.turns !== lastTurns) {
        assembly.updateActiveTurns(p.turns);
        lastTurns = p.turns;
      }

      assembly.lidGroup.visible = p.showLid;
      assembly.leadsGroup.visible = p.showLeads;
      assembly.fieldGroup.visible = p.showFieldLines;
      assembly.bEarthArrowGroup.visible = p.showFieldLines;

      // Smoothly rotate the device base to the selected orientation relative to N-S meridian
      const targetBaseRotRad = (p.baseRotationDeg * Math.PI) / 180;
      currentBaseRotRad = THREE.MathUtils.damp(currentBaseRotRad, targetBaseRotRad, 8.5, dt);
      assembly.deviceGroup.rotation.y = currentBaseRotRad;

      // Exact Tangent Galvanometer physics equilibrium angle
      const readout = computeGalvanometerPhysics(p.turns, p.currentMa, p.baseRotationDeg);
      const targetNeedleRad = (readout.worldNeedleAngleDeg * Math.PI) / 180;

      // Smooth angular wrap delta (-π to +π)
      let diff = targetNeedleRad - needleAngleRad;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      // Second-order damped harmonic oscillator (realistic compass needle inertia & wobble)
      const stiffness = 28.0;
      const damping = 5.4;
      const accel = diff * stiffness - needleVel * damping;
      needleVel += accel * dt;
      needleAngleRad += needleVel * dt;
      assembly.needleGroup.rotation.y = needleAngleRad;

      // Update magnetic field vector visuals dynamically when shown
      if (p.showFieldLines) {
        const bMag = Math.abs(readout.bCoilUt);
        const coilScale = THREE.MathUtils.clamp(bMag / 45, 0.0, 1.85);
        assembly.bCoilArrowGroup.visible = coilScale > 0.04;
        if (coilScale > 0.04) {
          assembly.bCoilArrowGroup.scale.set(coilScale, 1, 1);
          assembly.bCoilArrowGroup.rotation.y = readout.bCoilUt >= 0 ? Math.PI / 2 : -Math.PI / 2;
        }
        assembly.fieldLoopGroup.visible = coilScale > 0.06;
        if (coilScale > 0.06) {
          assembly.fieldLoopGroup.scale.setScalar(0.85 + coilScale * 0.25);
        }

        const totalScale = THREE.MathUtils.clamp(readout.bTotalUt / 38.0, 0.2, 2.1);
        assembly.bTotalArrowGroup.scale.set(totalScale, 1, 1);
        assembly.bTotalArrowGroup.rotation.y = needleAngleRad;
      }

      // Smooth damped camera preset transitions (cleared on arrival or user drag)
      if (presetRef.current.active) {
        const targetPreset = CAMERA_PRESETS[presetRef.current.id];
        _targetCamPos.set(...targetPreset.position);
        _targetLookAt.set(...targetPreset.target);

        const alpha = 1 - Math.exp(-6.5 * dt);
        camera.position.lerp(_targetCamPos, alpha);
        controls.target.lerp(_targetLookAt, alpha);

        if (
          camera.position.distanceTo(_targetCamPos) < 0.015 &&
          controls.target.distanceTo(_targetLookAt) < 0.015
        ) {
          camera.position.copy(_targetCamPos);
          controls.target.copy(_targetLookAt);
          presetRef.current.active = false;
        }
      }
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      stepSimulation(dt);
      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      assembly.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      benchTex.map.dispose();
      benchTex.roughnessMap.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      {contextLost && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#dce1e6]/95 text-slate-800">
          <div className="max-w-sm rounded-xl border border-slate-300 bg-white p-6 text-center shadow-sm">
            <p className="text-base font-semibold">Ngữ cảnh đồ họa 3D bị gián đoạn</p>
            <p className="mt-2 text-sm text-slate-600">
              Trình duyệt tạm giải phóng WebGL. Đang chờ khôi phục tự động…
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
