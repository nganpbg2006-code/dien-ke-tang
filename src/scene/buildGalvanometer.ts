import * as THREE from 'three';
import { DIM, type CoilTurns } from './constants';
import {
  createBaseDeckTexture,
  createCompassDialTexture,
  createCopperCoilTextures,
  createYellowArchTexture,
} from './textures';

export interface GalvanometerAssembly {
  root: THREE.Group;
  deviceGroup: THREE.Group; // rotates around Y when user adjusts device orientation
  needleGroup: THREE.Group; // pivots around Y at exact compass center
  lidGroup: THREE.Group; // toggleable clear frosted lid
  leadsGroup: THREE.Group; // toggleable banana jumper leads
  lead100Group: THREE.Group;
  lead200Group: THREE.Group;
  fieldGroup: THREE.Group; // toggleable B_coil / B_H / B_total visual vectors
  bCoilArrowGroup: THREE.Group;
  bTotalArrowGroup: THREE.Group;
  bEarthArrowGroup: THREE.Group;
  fieldLoopGroup: THREE.Group;
  jackRing100: THREE.Mesh;
  jackRing200: THREE.Mesh;
  jackRingCommon: THREE.Mesh;
  updateActiveTurns: (turns: CoilTurns) => void;
  dispose: () => void;
}

/**
 * Helper to create a RingGeometry with planar UVs mapped directly to [-R_out, +R_out]
 * so square CanvasTextures align 1:1 with zero radial distortion.
 */
function createPlanarRingGeometry(
  innerRadius: number,
  outerRadius: number,
  thetaStart: number,
  thetaLength: number,
  segments = 128
): THREE.RingGeometry {
  const geo = new THREE.RingGeometry(innerRadius, outerRadius, segments, 2, thetaStart, thetaLength);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, 0.5 + x / (2 * outerRadius), 0.5 + y / (2 * outerRadius));
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Builds the 3-lobed rounded-triangular yellow plastic thumb knob visible on both
 * front shoulders of the black base in Photo 1.
 */
function buildThreeLobeKnob(
  yellowPlasticMat: THREE.Material,
  darkHoleMat: THREE.Material,
  brassMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();

  // Outer 3-lobed clover profile
  const shape = new THREE.Shape();
  const lobes = 3;
  const steps = 96;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const r = 0.118 + 0.042 * Math.cos(lobes * t + Math.PI / 6);
    const x = Math.cos(t) * r;
    const y = Math.sin(t) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.115,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 4,
    curveSegments: 24,
  });
  extrudeGeo.rotateX(-Math.PI / 2);

  const body = new THREE.Mesh(extrudeGeo, yellowPlasticMat);
  body.position.y = 0.018;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Subtle tapered base skirt flange
  const skirtGeo = new THREE.CylinderGeometry(0.105, 0.118, 0.032, 32);
  const skirt = new THREE.Mesh(skirtGeo, yellowPlasticMat);
  skirt.position.y = 0.016;
  skirt.castShadow = true;
  group.add(skirt);

  // Recessed central dimple cup (matching Photo 1 top center hole of each knob)
  const rimGeo = new THREE.TorusGeometry(0.042, 0.011, 12, 24);
  rimGeo.rotateX(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, yellowPlasticMat);
  rim.position.y = 0.148;
  group.add(rim);

  const recessGeo = new THREE.CylinderGeometry(0.038, 0.032, 0.055, 24);
  const recess = new THREE.Mesh(recessGeo, darkHoleMat);
  recess.position.y = 0.129;
  group.add(recess);

  const screwCapGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.016, 18);
  const screwCap = new THREE.Mesh(screwCapGeo, brassMat);
  screwCap.position.y = 0.118;
  group.add(screwCap);

  return group;
}

/**
 * Builds a stepped molded banana-plug socket jack with inner brass contact barrel.
 */
function buildBananaJack(
  sleeveColor: number,
  brassMat: THREE.Material,
  darkHoleMat: THREE.Material
): { group: THREE.Group; ringMesh: THREE.Mesh } {
  const group = new THREE.Group();

  const sleeveMat = new THREE.MeshStandardMaterial({
    color: sleeveColor,
    roughness: 0.36,
    metalness: 0.04,
  });

  // Lathe profile for rounded stepped jack collar
  const pts = [
    new THREE.Vector2(0.032, 0.0),
    new THREE.Vector2(0.068, 0.0),
    new THREE.Vector2(0.066, 0.045),
    new THREE.Vector2(0.061, 0.088),
    new THREE.Vector2(0.054, 0.098),
    new THREE.Vector2(0.035, 0.098),
    new THREE.Vector2(0.032, 0.086),
    new THREE.Vector2(0.032, 0.02),
  ];
  const collarGeo = new THREE.LatheGeometry(pts, 32);
  const collar = new THREE.Mesh(collarGeo, sleeveMat);
  collar.castShadow = true;
  collar.receiveShadow = true;
  group.add(collar);

  // Subtle brass inner sleeve ring visible inside the socket mouth
  const barrelGeo = new THREE.CylinderGeometry(0.031, 0.031, 0.072, 24, 1, true);
  const barrel = new THREE.Mesh(barrelGeo, brassMat);
  barrel.position.y = 0.048;
  group.add(barrel);

  // Dark inner bore
  const boreGeo = new THREE.CylinderGeometry(0.027, 0.027, 0.074, 24);
  const bore = new THREE.Mesh(boreGeo, darkHoleMat);
  bore.position.y = 0.046;
  group.add(bore);

  // Subtle emissive highlight ring around base (lit when selected)
  const indicatorGeo = new THREE.TorusGeometry(0.076, 0.008, 12, 32);
  indicatorGeo.rotateX(Math.PI / 2);
  const indicatorMat = new THREE.MeshStandardMaterial({
    color: sleeveColor,
    emissive: sleeveColor,
    emissiveIntensity: 0,
    roughness: 0.3,
    transparent: true,
    opacity: 0,
  });
  const ringMesh = new THREE.Mesh(indicatorGeo, indicatorMat);
  ringMesh.position.y = 0.008;
  group.add(ringMesh);

  return { group, ringMesh };
}

/**
 * Builds a realistic curved banana-plug jumper wire leading away from a jack.
 */
function buildJumperLead(
  jackX: number,
  jackZ: number,
  exitX: number,
  exitZ: number,
  colorHex: number,
  brassMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();

  const bootMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.42,
    metalness: 0.05,
  });
  const wireMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.56,
    metalness: 0.02,
  });

  // Brass plug pin inserted into jack
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.08, 16), brassMat);
  pin.position.set(jackX, DIM.baseHeight + 0.09, jackZ);
  group.add(pin);

  // Molded ribbed banana plug body
  const bootPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.044, 0.0),
    new THREE.Vector2(0.048, 0.04),
    new THREE.Vector2(0.052, 0.14),
    new THREE.Vector2(0.046, 0.24),
    new THREE.Vector2(0.032, 0.31),
    new THREE.Vector2(0.0, 0.31),
  ];
  const boot = new THREE.Mesh(new THREE.LatheGeometry(bootPts, 24), bootMat);
  boot.position.set(jackX, DIM.baseHeight + 0.095, jackZ);
  boot.castShadow = true;
  group.add(boot);

  // Smooth curved insulated lead dropping naturally onto the lab bench
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(jackX, DIM.baseHeight + 0.39, jackZ),
    new THREE.Vector3(jackX + (exitX - jackX) * 0.18, DIM.baseHeight + 0.56, jackZ + 0.26),
    new THREE.Vector3(jackX + (exitX - jackX) * 0.55, 0.22, jackZ + 0.68),
    new THREE.Vector3(exitX, 0.028, exitZ),
    new THREE.Vector3(exitX + Math.sign(exitX || 1) * 0.55, 0.026, exitZ + 0.18),
  ]);
  const wireGeo = new THREE.TubeGeometry(curve, 44, 0.022, 12, false);
  const wire = new THREE.Mesh(wireGeo, wireMat);
  wire.castShadow = true;
  wire.receiveShadow = true;
  group.add(wire);

  return group;
}

/**
 * Helper to create a clean 3D vector arrow oriented along local +X.
 */
function buildVectorArrow(length: number, colorHex: number, shaftRadius = 0.016): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.22,
    roughness: 0.35,
    metalness: 0.15,
  });
  const headLen = Math.min(0.14, Math.max(0.08, length * 0.28));
  const shaftLen = Math.max(0.04, length - headLen);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(shaftRadius, shaftRadius, shaftLen, 14), mat);
  shaft.rotation.z = -Math.PI / 2;
  shaft.position.x = shaftLen / 2;
  g.add(shaft);

  const head = new THREE.Mesh(new THREE.ConeGeometry(shaftRadius * 2.5, headLen, 18), mat);
  head.rotation.z = -Math.PI / 2;
  head.position.x = shaftLen + headLen / 2;
  g.add(head);

  return g;
}

/**
 * Constructs the complete composite 3D Điện Kế Tang (Tangent Galvanometer) model
 * pivoted cleanly at bottom-center (y = 0) flush with the tabletop.
 */
export function buildGalvanometer(maxAnisotropy: number): GalvanometerAssembly {
  const root = new THREE.Group();
  const deviceGroup = new THREE.Group();
  root.add(deviceGroup);

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- Shared procedural textures ---
  const dialTex = track(createCompassDialTexture(maxAnisotropy));
  const archTex = track(createYellowArchTexture(maxAnisotropy));
  const baseDeck = createBaseDeckTexture(maxAnisotropy);
  track(baseDeck.map);
  track(baseDeck.roughnessMap);
  const copperTex = createCopperCoilTextures(maxAnisotropy);
  track(copperTex.map);
  track(copperTex.bumpMap);
  track(copperTex.roughnessMap);

  // --- Shared PBR Materials (varied roughness & metalness across adjacent parts) ---
  const blackPlasticMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x22272e,
      roughness: 0.44,
      metalness: 0.05,
    })
  );

  const rubberFootMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x15181c,
      roughness: 0.88,
      metalness: 0.0,
    })
  );

  const yellowArchFrontMat = track(
    new THREE.MeshStandardMaterial({
      map: archTex,
      roughness: 0.32,
      metalness: 0.03,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const yellowBobbinMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe4bd4b,
      roughness: 0.34,
      metalness: 0.03,
    })
  );

  const yellowEdgeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xebd384,
      roughness: 0.42,
      metalness: 0.02,
    })
  );

  const yellowKnobMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe8ba2e,
      roughness: 0.28,
      metalness: 0.04,
    })
  );

  const copperMat = track(
    new THREE.MeshPhysicalMaterial({
      map: copperTex.map,
      bumpMap: copperTex.bumpMap,
      bumpScale: 0.012,
      roughnessMap: copperTex.roughnessMap,
      roughness: 1.0,
      metalness: 0.92,
      clearcoat: 0.65,
      clearcoatRoughness: 0.16,
    })
  );

  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc9a24b,
      roughness: 0.24,
      metalness: 0.9,
    })
  );

  const darkHoleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f1215,
      roughness: 0.9,
      metalness: 0.1,
    })
  );

  const frostedAcrylicMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xeef3f7,
      roughness: 0.36,
      metalness: 0.02,
      transparent: true,
      opacity: 0.88,
      clearcoat: 0.4,
      clearcoatRoughness: 0.22,
    })
  );

  const clearLidMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe6eff6,
      roughness: 0.05,
      metalness: 0.0,
      transparent: true,
      opacity: 0.045,
      clearcoat: 0.55,
      clearcoatRoughness: 0.06,
      envMapIntensity: 0.35,
      depthWrite: false,
      side: THREE.FrontSide,
    })
  );

  const clearRimMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe4ebf0,
      roughness: 0.2,
      metalness: 0.0,
      transparent: true,
      opacity: 0.38,
      clearcoat: 0.7,
      clearcoatRoughness: 0.12,
      envMapIntensity: 0.6,
      depthWrite: false,
    })
  );

  // =========================================================================
  // 1. BLACK MOLDED CIRCULAR BASE (LatheGeometry + UV-mapped silkscreen deck)
  // =========================================================================
  const baseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(DIM.baseRadiusBottom - 0.03, 0.0),
    new THREE.Vector2(DIM.baseRadiusBottom, 0.025),
    new THREE.Vector2(DIM.baseRadiusBottom, 0.055),
    new THREE.Vector2(DIM.baseRadiusBottom - 0.015, 0.12),
    new THREE.Vector2(DIM.baseRadiusBottom - 0.055, 0.21),
    new THREE.Vector2(DIM.baseRadiusTop + 0.035, 0.265),
    new THREE.Vector2(DIM.baseRadiusTop, DIM.baseHeight),
    new THREE.Vector2(0.0, DIM.baseHeight),
  ];
  const baseGeo = track(new THREE.LatheGeometry(baseProfile, 96));
  const baseMesh = new THREE.Mesh(baseGeo, blackPlasticMat);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  deviceGroup.add(baseMesh);

  // 4 thin rubber anti-slip pad discs tucked slightly under base rim
  const footGeo = track(new THREE.CylinderGeometry(0.09, 0.09, 0.012, 20));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const foot = new THREE.Mesh(footGeo, rubberFootMat);
    foot.position.set(Math.cos(a) * 0.92, 0.006, Math.sin(a) * 0.92);
    deviceGroup.add(foot);
  }

  // Printed top deck disc with "ĐIỆN KẾ TANG", "100 Vòng", "200 Vòng", schematic wires
  const deckGeo = track(new THREE.CircleGeometry(DIM.baseRadiusTop - 0.004, 96));
  deckGeo.rotateX(-Math.PI / 2);
  // Explicit planar XZ UVs so canvas top maps to -Z, canvas bottom to +Z
  const dPos = deckGeo.attributes.position;
  const dUv = deckGeo.attributes.uv;
  for (let i = 0; i < dPos.count; i++) {
    const x = dPos.getX(i);
    const z = dPos.getZ(i);
    dUv.setXY(i, 0.5 + x / (2 * DIM.baseRadiusTop), 0.5 - z / (2 * DIM.baseRadiusTop));
  }
  dUv.needsUpdate = true;

  const deckMat = track(
    new THREE.MeshStandardMaterial({
      map: baseDeck.map,
      roughnessMap: baseDeck.roughnessMap,
      roughness: 1.0,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.position.y = DIM.baseHeight + 0.002;
  deckMesh.receiveShadow = true;
  deviceGroup.add(deckMesh);

  // =========================================================================
  // 2. TWO YELLOW 3-LOBED THUMB KNOBS
  // =========================================================================
  const knobLeft = buildThreeLobeKnob(yellowKnobMat, darkHoleMat, brassMat);
  knobLeft.position.set(DIM.knobLeft.x, DIM.baseHeight, DIM.knobLeft.z);
  knobLeft.rotation.y = 0.42;
  deviceGroup.add(knobLeft);

  const knobRight = buildThreeLobeKnob(yellowKnobMat, darkHoleMat, brassMat);
  knobRight.position.set(DIM.knobRight.x, DIM.baseHeight, DIM.knobRight.z);
  knobRight.rotation.y = -0.35;
  deviceGroup.add(knobRight);

  // =========================================================================
  // 3. THREE BANANA-PLUG SOCKETS (Green 100 | Red Common | Green 200)
  // =========================================================================
  const j100 = buildBananaJack(0x16803c, brassMat, darkHoleMat);
  j100.group.position.set(DIM.jack100.x, DIM.baseHeight, DIM.jack100.z);
  deviceGroup.add(j100.group);

  const jCommon = buildBananaJack(0xcc3528, brassMat, darkHoleMat);
  jCommon.group.position.set(DIM.jackCommon.x, DIM.baseHeight, DIM.jackCommon.z);
  deviceGroup.add(jCommon.group);

  const j200 = buildBananaJack(0x16803c, brassMat, darkHoleMat);
  j200.group.position.set(DIM.jack200.x, DIM.baseHeight, DIM.jack200.z);
  deviceGroup.add(j200.group);

  // =========================================================================
  // 4. VERTICAL YELLOW COIL BOBBIN (Flanged U-Channel) + COPPER WINDING
  // =========================================================================
  const coilGroup = new THREE.Group();
  coilGroup.position.set(0, DIM.coilCenterY, DIM.coilZ);
  deviceGroup.add(coilGroup);

  // Arc runs from -56° (lower right, buried inside base) over top to 236° (lower left)
  // so it never pokes through the bottom of the black base at y = 0.
  const arcStart = -0.31 * Math.PI;
  const arcLength = 1.62 * Math.PI;
  const halfDepth = DIM.coilDepth / 2;
  const flangeT = DIM.flangeThickness;

  // Front flange extruded shape
  const makeFlangeArc = (rIn: number, rOut: number, depth: number) => {
    const s = new THREE.Shape();
    s.absarc(0, 0, rOut, arcStart, arcStart + arcLength, false);
    s.absarc(0, 0, rIn, arcStart + arcLength, arcStart, true);
    s.closePath();
    return track(
      new THREE.ExtrudeGeometry(s, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 2,
        curveSegments: 96,
      })
    );
  };

  const flangeGeo = makeFlangeArc(DIM.coilRadiusIn, DIM.coilRadiusOut, flangeT);

  // Front flange (at +Z side)
  const frontFlange = new THREE.Mesh(flangeGeo, yellowBobbinMat);
  frontFlange.position.z = halfDepth - flangeT;
  frontFlange.castShadow = true;
  frontFlange.receiveShadow = true;
  coilGroup.add(frontFlange);

  // Back flange (at -Z side)
  const backFlange = new THREE.Mesh(flangeGeo, yellowBobbinMat);
  backFlange.position.z = -halfDepth;
  backFlange.castShadow = true;
  backFlange.receiveShadow = true;
  coilGroup.add(backFlange);

  // Front arch printed text plate (exact 1:1 planar UV mapping)
  const frontFaceGeo = track(
    createPlanarRingGeometry(DIM.coilRadiusIn + 0.002, DIM.coilRadiusOut - 0.002, arcStart, arcLength, 128)
  );
  const frontFaceMesh = new THREE.Mesh(frontFaceGeo, yellowArchFrontMat);
  frontFaceMesh.position.z = halfDepth + 0.0048;
  coilGroup.add(frontFaceMesh);

  // Inner cylindrical bobbin liner (cream-yellow groove floor visible around compass)
  const coreArcGeo = makeFlangeArc(DIM.coilRadiusIn, DIM.copperRadiusIn, DIM.coilDepth - flangeT * 2 + 0.01);
  const coreArc = new THREE.Mesh(coreArcGeo, yellowEdgeMat);
  coreArc.position.z = -halfDepth + flangeT - 0.005;
  coreArc.castShadow = true;
  coreArc.receiveShadow = true;
  coilGroup.add(coreArc);

  // Enameled copper wire winding inside the outer channel groove
  // Build custom cylindrical arc band with clean circumferential UVs (U=along wire, V=across width)
  const copperSegs = 128;
  const copperW = DIM.coilDepth - flangeT * 2 - 0.002;
  const copperPositions: number[] = [];
  const copperUvs: number[] = [];
  const copperIndices: number[] = [];
  for (let i = 0; i <= copperSegs; i++) {
    const f = i / copperSegs;
    const angle = arcStart + f * arcLength;
    const cx = Math.cos(angle) * DIM.copperRadiusOut;
    const cy = Math.sin(angle) * DIM.copperRadiusOut;
    // Front edge vertex
    copperPositions.push(cx, cy, copperW / 2);
    copperUvs.push(f, 0);
    // Back edge vertex
    copperPositions.push(cx, cy, -copperW / 2);
    copperUvs.push(f, 1);
  }
  for (let i = 0; i < copperSegs; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    // Outward-facing winding order around the outer cylinder
    copperIndices.push(a, b, c, b, d, c);
  }
  const copperGeo = track(new THREE.BufferGeometry());
  copperGeo.setAttribute('position', new THREE.Float32BufferAttribute(copperPositions, 3));
  copperGeo.setAttribute('uv', new THREE.Float32BufferAttribute(copperUvs, 2));
  copperGeo.setIndex(copperIndices);
  copperGeo.computeVertexNormals();

  const copperMesh = new THREE.Mesh(copperGeo, copperMat);
  copperMesh.castShadow = true;
  copperMesh.receiveShadow = true;
  coilGroup.add(copperMesh);

  // Subtle side varnish/tape protective sheen band matching the glossy crest in Photos 1–3
  const tapeMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.08,
      metalness: 0.0,
      transparent: true,
      opacity: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      depthWrite: false,
    })
  );
  const tapeGeo = track(copperGeo.clone());
  tapeGeo.scale(1.004, 1.004, 1.0);
  const tapeMesh = new THREE.Mesh(tapeGeo, tapeMat);
  tapeMesh.renderOrder = 2;
  coilGroup.add(tapeMesh);

  // Molded dark mounting collar brackets where coil ring meets the black base deck
  const saddleGeo = track(new THREE.BoxGeometry(0.28, 0.045, DIM.coilDepth + 0.07));
  const dyBase = DIM.baseHeight - DIM.coilCenterY;
  const xBase = Math.sqrt(Math.max(0, DIM.coilRadiusOut * DIM.coilRadiusOut - dyBase * dyBase)) - 0.12;
  const saddleL = new THREE.Mesh(saddleGeo, blackPlasticMat);
  saddleL.position.set(-xBase, DIM.baseHeight + 0.014, DIM.coilZ);
  saddleL.castShadow = true;
  saddleL.receiveShadow = true;
  deviceGroup.add(saddleL);

  const saddleR = new THREE.Mesh(saddleGeo, blackPlasticMat);
  saddleR.position.set(xBase, DIM.baseHeight + 0.014, DIM.coilZ);
  saddleR.castShadow = true;
  saddleR.receiveShadow = true;
  deviceGroup.add(saddleR);

  // =========================================================================
  // 5. CENTRAL PEDESTAL SUPPORT COLUMN (connects base to compass dish)
  // =========================================================================
  const pedBottomY = DIM.baseHeight;
  const pedTopY = DIM.compassCenterY - DIM.compassHeight / 2;
  const pedH = pedTopY - pedBottomY;
  const pedProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.28, 0.0),
    new THREE.Vector2(0.25, 0.05),
    new THREE.Vector2(0.14, 0.12),
    new THREE.Vector2(0.12, pedH - 0.14),
    new THREE.Vector2(0.24, pedH - 0.05),
    new THREE.Vector2(0.38, pedH),
    new THREE.Vector2(0.0, pedH),
  ];
  const pedGeo = track(new THREE.LatheGeometry(pedProfile, 48));
  const pedestal = new THREE.Mesh(pedGeo, blackPlasticMat);
  pedestal.position.set(0, pedBottomY, DIM.coilZ);
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  deviceGroup.add(pedestal);

  // =========================================================================
  // 6. TRANSLUCENT FROSTED COMPASS HOUSING & PRINTED DIAL
  // =========================================================================
  const compassGroup = new THREE.Group();
  compassGroup.position.set(0, DIM.compassCenterY, DIM.coilZ);
  deviceGroup.add(compassGroup);

  const rOut = DIM.compassRadiusOuter;
  const rIn = DIM.compassRadiusInner;
  const halfH = DIM.compassHeight / 2;

  // Lower frosted polycarbonate bowl dish (LatheGeometry)
  const dishProfile = [
    new THREE.Vector2(0.0, -halfH),
    new THREE.Vector2(rOut * 0.45, -halfH),
    new THREE.Vector2(rOut - 0.11, -halfH + 0.015),
    new THREE.Vector2(rOut - 0.03, -halfH + 0.055),
    new THREE.Vector2(rOut - 0.01, halfH - 0.02),
    new THREE.Vector2(rOut, halfH - 0.01),
    new THREE.Vector2(rOut, halfH + 0.015),
    new THREE.Vector2(rIn + 0.015, halfH + 0.015),
    new THREE.Vector2(rIn, halfH - 0.01),
    new THREE.Vector2(rIn, -0.022),
    new THREE.Vector2(0.0, -0.022),
  ];
  const dishGeo = track(new THREE.LatheGeometry(dishProfile, 96));
  const dishMesh = new THREE.Mesh(dishGeo, frostedAcrylicMat);
  dishMesh.castShadow = true;
  dishMesh.receiveShadow = true;
  compassGroup.add(dishMesh);

  // White matte printed degree dial card seated inside the dish
  const dialGeo = track(new THREE.CircleGeometry(rIn - 0.004, 96));
  dialGeo.rotateX(-Math.PI / 2);
  const dialMat = track(
    new THREE.MeshStandardMaterial({
      map: dialTex,
      roughness: 0.9,
      metalness: 0.0,
      envMapIntensity: 0.22,
    })
  );
  const dialMesh = new THREE.Mesh(dialGeo, dialMat);
  dialMesh.position.y = -0.016;
  dialMesh.receiveShadow = true;
  compassGroup.add(dialMesh);

  // Subtle shadow-receiving rim step inside the compass wall
  const innerStepGeo = track(new THREE.TorusGeometry(rIn - 0.004, 0.008, 12, 96));
  innerStepGeo.rotateX(Math.PI / 2);
  const innerStep = new THREE.Mesh(innerStepGeo, frostedAcrylicMat);
  innerStep.position.y = -0.008;
  compassGroup.add(innerStep);

  // =========================================================================
  // 7. MAGNETIC NEEDLE + PERPENDICULAR ALUMINUM POINTER
  // =========================================================================
  // Fixed central machined pivot pin rising from dial center
  const pinGeo = track(new THREE.CylinderGeometry(0.012, 0.026, 0.068, 24));
  const pivotPin = new THREE.Mesh(pinGeo, brassMat);
  pivotPin.position.y = 0.018;
  compassGroup.add(pivotPin);

  const needleGroup = new THREE.Group();
  needleGroup.position.y = 0.036;
  compassGroup.add(needleGroup);

  // North half (crimson red painted steel, pointing along local +X so that at I=0, α=0
  // it aligns parallel to the XY coil plane and the perpendicular pointer reads 0°!)
  const northShape = new THREE.Shape();
  northShape.moveTo(0, 0.042);
  northShape.lineTo(0.245, 0);
  northShape.lineTo(0, -0.042);
  northShape.closePath();

  const halfNeedleGeo = track(
    new THREE.ExtrudeGeometry(northShape, {
      depth: 0.011,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
    })
  );
  halfNeedleGeo.rotateX(-Math.PI / 2);

  const redNeedleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb53c36,
      roughness: 0.42,
      metalness: 0.22,
    })
  );
  const silverNeedleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc8cdd2,
      roughness: 0.28,
      metalness: 0.78,
    })
  );

  const northMesh = new THREE.Mesh(halfNeedleGeo, redNeedleMat);
  northMesh.castShadow = true;
  needleGroup.add(northMesh);

  // South half (brushed silver/steel, pointing along local -X)
  const southMesh = new THREE.Mesh(halfNeedleGeo, silverNeedleMat);
  southMesh.rotation.y = Math.PI;
  southMesh.castShadow = true;
  needleGroup.add(southMesh);

  // Central bearing jewel cap
  const capGeo = track(new THREE.CylinderGeometry(0.022, 0.032, 0.022, 24));
  const capMesh = new THREE.Mesh(capGeo, silverNeedleMat);
  capMesh.position.y = 0.012;
  needleGroup.add(capMesh);

  // Long thin perpendicular aluminum pointer rod (sits along local Z, reading 0°–0°!)
  const pointerGeo = track(new THREE.CylinderGeometry(0.0035, 0.0055, 0.56, 12));
  pointerGeo.rotateX(Math.PI / 2);
  const pointerMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf1f4f7,
      roughness: 0.25,
      metalness: 0.65,
    })
  );
  const pointerHalfA = new THREE.Mesh(pointerGeo, pointerMat);
  pointerHalfA.position.set(0, 0.004, -0.28);
  pointerHalfA.castShadow = true;
  needleGroup.add(pointerHalfA);

  const pointerHalfB = new THREE.Mesh(pointerGeo, pointerMat);
  pointerHalfB.rotation.y = Math.PI;
  pointerHalfB.position.set(0, 0.004, 0.28);
  pointerHalfB.castShadow = true;
  needleGroup.add(pointerHalfB);

  // Crisp pointer tip needle point
  const tipGeo = track(new THREE.ConeGeometry(0.009, 0.045, 10));
  const tipA = new THREE.Mesh(tipGeo, pointerMat);
  tipA.rotation.x = -Math.PI / 2;
  tipA.position.set(0, 0.004, -0.575);
  needleGroup.add(tipA);

  const tipB = new THREE.Mesh(tipGeo, pointerMat);
  tipB.rotation.x = Math.PI / 2;
  tipB.position.set(0, 0.004, 0.575);
  needleGroup.add(tipB);

  // =========================================================================
  // 8. CLEAR/FROSTED SNAP-FIT TOP LID (Toggleable, crisp specular rim)
  // =========================================================================
  const lidGroup = new THREE.Group();
  compassGroup.add(lidGroup);

  const lidDiscGeo = track(new THREE.CircleGeometry(rOut - 0.008, 96));
  lidDiscGeo.rotateX(-Math.PI / 2);
  const lidDisc = new THREE.Mesh(lidDiscGeo, clearLidMat);
  lidDisc.position.y = halfH + 0.018;
  lidDisc.renderOrder = 5;
  lidGroup.add(lidDisc);

  const lidRimProfile = [
    new THREE.Vector2(rIn + 0.002, halfH + 0.012),
    new THREE.Vector2(rOut - 0.01, halfH + 0.012),
    new THREE.Vector2(rOut + 0.008, halfH + 0.008),
    new THREE.Vector2(rOut + 0.008, halfH - 0.022),
    new THREE.Vector2(rOut - 0.008, halfH - 0.022),
    new THREE.Vector2(rOut - 0.008, halfH + 0.024),
    new THREE.Vector2(rIn + 0.002, halfH + 0.024),
  ];
  const lidRimGeo = track(new THREE.LatheGeometry(lidRimProfile, 96));
  const lidRim = new THREE.Mesh(lidRimGeo, clearRimMat);
  lidRim.renderOrder = 6;
  lidGroup.add(lidRim);

  // =========================================================================
  // 9. OPTIONAL BANANA-PLUG JUMPER LEADS (Toggleable)
  // =========================================================================
  const leadsGroup = new THREE.Group();
  deviceGroup.add(leadsGroup);

  const commonLead = buildJumperLead(DIM.jackCommon.x, DIM.jackCommon.z, -0.32, 1.58, 0xcc3528, brassMat);
  leadsGroup.add(commonLead);

  const lead100Group = buildJumperLead(DIM.jack100.x, DIM.jack100.z, -1.25, 1.48, 0x16803c, brassMat);
  leadsGroup.add(lead100Group);

  const lead200Group = buildJumperLead(DIM.jack200.x, DIM.jack200.z, 1.18, 1.48, 0x16803c, brassMat);
  leadsGroup.add(lead200Group);

  // =========================================================================
  // 10. OPTIONAL MAGNETIC FIELD VECTORS & LOOPS (Toggleable)
  // =========================================================================
  const fieldGroup = new THREE.Group();
  fieldGroup.position.set(0, DIM.compassCenterY + 0.14, DIM.coilZ);
  deviceGroup.add(fieldGroup);

  // Earth's horizontal field B_H vector (always points along world +X inside root!)
  const bEarthArrowGroup = buildVectorArrow(0.46, 0x2563eb, 0.014);
  bEarthArrowGroup.position.set(0, DIM.compassCenterY + 0.14, DIM.coilZ);
  root.add(bEarthArrowGroup);

  // Coil magnetic field B_coil vector (along local ±Z perpendicular to coil)
  const bCoilArrowGroup = buildVectorArrow(0.48, 0xd97706, 0.015);
  fieldGroup.add(bCoilArrowGroup);

  // Resultant vector B_total
  const bTotalArrowGroup = buildVectorArrow(0.56, 0xdc2626, 0.018);
  fieldGroup.add(bTotalArrowGroup);

  // Curved field loop lines passing through the center of the coil ring
  const fieldLoopGroup = new THREE.Group();
  fieldGroup.add(fieldLoopGroup);

  const loopMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xea580c,
      transparent: true,
      opacity: 0.42,
    })
  );
  const loopOffsets = [-0.42, 0, 0.42];
  for (const ox of loopOffsets) {
    const loopPts: THREE.Vector3[] = [];
    const rx = 0.28 + (ox === 0 ? 0.08 : 0);
    const rz = 0.52 + (ox === 0 ? 0.14 : 0);
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      loopPts.push(new THREE.Vector3(ox + Math.sin(a) * rx * 0.2, Math.cos(a) * rx, Math.sin(a) * rz));
    }
    const loopCurve = new THREE.CatmullRomCurve3(loopPts, true);
    const loopGeo = track(new THREE.TubeGeometry(loopCurve, 48, 0.008, 8, true));
    fieldLoopGroup.add(new THREE.Mesh(loopGeo, loopMat));
  }

  // Highlight active winding terminals & swap green banana lead position
  const updateActiveTurns = (turns: CoilTurns) => {
    const m100 = j100.ringMesh.material as THREE.MeshStandardMaterial;
    const m200 = j200.ringMesh.material as THREE.MeshStandardMaterial;
    const mCom = jCommon.ringMesh.material as THREE.MeshStandardMaterial;

    m100.opacity = turns === 100 ? 0.85 : 0;
    m100.emissiveIntensity = turns === 100 ? 0.85 : 0;

    m200.opacity = turns === 200 ? 0.85 : 0;
    m200.emissiveIntensity = turns === 200 ? 0.85 : 0;

    mCom.opacity = turns !== 0 ? 0.85 : 0;
    mCom.emissiveIntensity = turns !== 0 ? 0.85 : 0;

    lead100Group.visible = turns === 100;
    lead200Group.visible = turns === 200;
    commonLead.visible = turns !== 0;
  };

  updateActiveTurns(100);

  return {
    root,
    deviceGroup,
    needleGroup,
    lidGroup,
    leadsGroup,
    lead100Group,
    lead200Group,
    fieldGroup,
    bCoilArrowGroup,
    bTotalArrowGroup,
    bEarthArrowGroup,
    fieldLoopGroup,
    jackRing100: j100.ringMesh,
    jackRing200: j200.ringMesh,
    jackRingCommon: jCommon.ringMesh,
    updateActiveTurns,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material?.dispose();
          }
        }
      });
    },
  };
}
