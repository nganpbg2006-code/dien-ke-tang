export type CoilTurns = 0 | 100 | 200;

export type CameraPresetId = 'front' | 'top' | 'dial' | 'iso';

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export interface SimulationParams {
  turns: CoilTurns;
  currentMa: number; // -200 to +200 mA
  baseRotationDeg: number; // -90 to +90 deg (coil plane orientation relative to N-S meridian)
  showLeads: boolean;
  showFieldLines: boolean;
  showLid: boolean;
}

export interface PhysicsReadout {
  bCoilUt: number; // microTesla
  bEarthUt: number; // microTesla
  bTotalUt: number; // microTesla
  needleDeflectionDeg: number; // measured on the dial (0-90 scale, signed)
  worldNeedleAngleDeg: number; // angle of red N-pole relative to +Z/+X meridian
}

// Physical constants for a standard Vietnamese school lab Tangent Galvanometer
export const MU_0 = 4 * Math.PI * 1e-7; // T·m/A
export const COIL_RADIUS_M = 0.105; // 10.5 cm mean coil radius
export const B_EARTH_H_UT = 38.0; // horizontal Earth magnetic field (~38 µT in Vietnam)

// 3D Geometry dimensions (1 unit ≈ 10 cm)
export const DIM = {
  baseRadiusBottom: 1.18,
  baseRadiusTop: 1.04,
  baseHeight: 0.28,

  // Coil & compass sit slightly back from center so the front deck has space
  // for the 3 banana jacks, 2 yellow knobs, wiring legend, and "ĐIỆN KẾ TANG"
  coilZ: -0.06,
  coilCenterY: 1.06,
  coilRadiusIn: 0.90,
  coilRadiusOut: 1.12,
  coilDepth: 0.165,
  flangeThickness: 0.028,
  copperRadiusIn: 0.975,
  copperRadiusOut: 1.102,

  // Compass dish sits nested horizontally at exact center plane of the coil ring
  compassRadiusOuter: 0.835,
  compassRadiusInner: 0.775,
  compassHeight: 0.16,
  compassCenterY: 1.06,

  // Front deck controls (relative to base center X=0, Z=0)
  knobLeft: { x: -0.72, z: 0.44 },
  knobRight: { x: 0.72, z: 0.44 },
  jack100: { x: -0.35, z: 0.52 },
  jackCommon: { x: 0.0, z: 0.62 },
  jack200: { x: 0.35, z: 0.52 },
} as const;

// Smooth camera presets matched to the 4 reference photographs
export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  front: {
    id: 'front',
    label: 'Mặt trước',
    position: [0.18, 2.75, 3.65],
    target: [0, 0.92, 0.04],
  },
  iso: {
    id: 'iso',
    label: 'Góc 3/4',
    position: [2.55, 2.35, 3.05],
    target: [0, 0.98, -0.02],
  },
  top: {
    id: 'top',
    label: 'Từ trên',
    position: [0.02, 4.15, 0.55],
    target: [0, 1.04, -0.04],
  },
  dial: {
    id: 'dial',
    label: 'Mặt số',
    position: [0.0, 2.48, 0.82],
    target: [0, 1.06, -0.06],
  },
};

/**
 * Computes exact magnetic field components and equilibrium needle deflection angle
 * for a Tangent Galvanometer whose coil plane is rotated by `baseRotationDeg` from
 * the Earth's magnetic meridian.
 *
 * Coordinate convention inside the device local frame:
 *  - Coil lies in the local XY plane (normal along local ±Z)
 *  - Compass dial 0°–0° line lies along local Z (perpendicular to coil plane)
 *  - Compass dial 90°–90° line lies along local X (parallel to coil plane)
 *  - When aligned properly (baseRotationDeg = 0°), Earth's B_H lies along local +X
 *    (parallel to the coil plane), so with I = 0 the red N-pole points to 90° (+X)
 *    and the perpendicular silver pointer reads 0° on the dial!
 *  - Positive current I produces B_coil along local -Z (toward the top 0° mark),
 *    rotating the N-pole toward -Z and sweeping the pointer smoothly through θ.
 */
export function computeGalvanometerPhysics(
  turns: CoilTurns,
  currentMa: number,
  baseRotationDeg: number
): PhysicsReadout {
  const currentA = currentMa / 1000;
  const bCoilT = turns > 0 ? (MU_0 * turns * currentA) / (2 * COIL_RADIUS_M) : 0;
  const bCoilUt = bCoilT * 1e6;

  // Earth's field in world space points along +X when baseRotationDeg = 0
  // Rotating the device by α around +Y rotates Earth's field in the device frame by -α
  const alphaRad = (baseRotationDeg * Math.PI) / 180;
  const bEx = B_EARTH_H_UT * Math.cos(alphaRad);
  const bEz = B_EARTH_H_UT * Math.sin(alphaRad);

  // Coil field is along local -Z (for positive current)
  const bx = bEx;
  const bz = bEz - bCoilUt;

  const bTotalUt = Math.hypot(bx, bz);

  // Angle of the red N-pole measured from local +X toward local -Z
  // At I=0, α=0: bx = B_H, bz = 0 => angle = 0 rad (pointer reads 0°)
  // At B_coil = B_H, α=0: bx = B_H, bz = -B_H => angle = +45°
  const needleFromPlusX = Math.atan2(-bz, bx);
  const rawDeg = (needleFromPlusX * 180) / Math.PI;

  // Scale reads symmetric 0..90 across both halves (modulo 180 for pointer alignment)
  let signedDialDeg = ((rawDeg + 90) % 180 + 180) % 180 - 90;
  if (Math.abs(rawDeg) > 90 && signedDialDeg === -90) signedDialDeg = 90;

  return {
    bCoilUt,
    bEarthUt: B_EARTH_H_UT,
    bTotalUt,
    needleDeflectionDeg: signedDialDeg,
    worldNeedleAngleDeg: rawDeg,
  };
}
