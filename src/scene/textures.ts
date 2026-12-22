import * as THREE from 'three';
import { DIM } from './constants';

/**
 * Draws text curved along a circular arc on a 2D canvas context.
 */
function drawArcText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  centerAngleRad: number,
  clockwise: boolean,
  letterSpacingRad = 0
) {
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth = widths.reduce((sum, w) => sum + w, 0);
  const totalArc = totalWidth / radius + Math.max(0, chars.length - 1) * letterSpacingRad;

  let currentAngle = clockwise
    ? centerAngleRad - totalArc / 2
    : centerAngleRad + totalArc / 2;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const halfCharArc = widths[i] / (2 * radius);
    currentAngle += clockwise ? halfCharArc : -halfCharArc;

    const x = cx + Math.cos(currentAngle) * radius;
    const y = cy + Math.sin(currentAngle) * radius;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(clockwise ? currentAngle + Math.PI / 2 : currentAngle - Math.PI / 2);
    ctx.fillText(ch, 0, 0);
    ctx.restore();

    currentAngle += clockwise
      ? halfCharArc + letterSpacingRad
      : -(halfCharArc + letterSpacingRad);
  }
}

/**
 * Subtle deterministic pseudo-random generator for surface micro-grain.
 */
function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * 2048×2048 crisp compass dial card texture matching reference photos 2 & 4.
 */
export function createCompassDialTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 2048;
  const cx = size / 2;
  const cy = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Matte off-white lab dial card background
  const bgGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.52);
  bgGrad.addColorStop(0, '#eef0ef');
  bgGrad.addColorStop(0.75, '#eef0ef');
  bgGrad.addColorStop(1, '#e3e7e6');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  // Very subtle paper/matte plastic speckle grain
  const rng = seededRandom(15082007);
  ctx.fillStyle = 'rgba(50, 56, 62, 0.02)';
  for (let i = 0; i < 4500; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const s = 1 + rng() * 2;
    ctx.fillRect(px, py, s, s);
  }

  // Outer faint reference ring
  ctx.strokeStyle = 'rgba(30, 36, 44, 0.55)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 808, 0, Math.PI * 2);
  ctx.stroke();

  // Outer curved Vietnamese inscriptions matching Photos 2, 3, 4
  ctx.fillStyle = '#181f27';
  ctx.font = '600 46px "Times New Roman", "Georgia", serif';
  drawArcText(
    ctx,
    'Bộ Thí Nghiệm Thực Hành Đo Thành Phần Nằm Ngang Của Từ Trường Trái Đất',
    cx,
    cy,
    872,
    -Math.PI / 2,
    true,
    0.0028
  );

  ctx.font = '600 44px "Times New Roman", "Georgia", serif';
  drawArcText(
    ctx,
    'Sản Xuất Tại Công Ty Thiết Bị Giáo Dục Thành Kiên',
    cx,
    cy,
    872,
    Math.PI / 2,
    false,
    0.003
  );

  // Thin inner border circle directly under the 1-degree ticks
  const tickInner = 548;
  ctx.strokeStyle = 'rgba(18, 23, 29, 0.9)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, tickInner, 0, Math.PI * 2);
  ctx.stroke();

  // 360 degree tick marks (symmetric 0–90 scale on all four quadrants)
  for (let deg = 0; deg < 360; deg++) {
    const rad = (deg * Math.PI) / 180 - Math.PI / 2;
    const isMajor = deg % 10 === 0;
    const isMedium = !isMajor && deg % 5 === 0;

    const rOuter = isMajor ? 694 : isMedium ? 660 : 628;
    ctx.strokeStyle = isMajor ? '#0f1419' : isMedium ? '#1d242c' : '#313942';
    ctx.lineWidth = isMajor ? 5.6 : isMedium ? 3.8 : 2.6;

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * tickInner, cy + Math.sin(rad) * tickInner);
    ctx.lineTo(cx + Math.cos(rad) * rOuter, cy + Math.sin(rad) * rOuter);
    ctx.stroke();
  }

  // Symmetric degree numerals: 0 at top & bottom, 90 at left & right
  ctx.fillStyle = '#0e1318';
  ctx.font = '600 58px "Times New Roman", "Georgia", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let deg = 0; deg < 360; deg += 10) {
    // Compute symmetric angle from N (0°) / S (180°) axis
    let labelVal = deg;
    if (deg > 90 && deg <= 180) labelVal = 180 - deg;
    else if (deg > 180 && deg <= 270) labelVal = deg - 180;
    else if (deg > 270) labelVal = 360 - deg;

    const rad = (deg * Math.PI) / 180 - Math.PI / 2;
    const numR = 746;
    const x = cx + Math.cos(rad) * numR;
    const y = cy + Math.sin(rad) * numR;

    ctx.save();
    ctx.translate(x, y);
    // Match Photo 4 orientation (top hemisphere upright facing center, bottom readable)
    if (deg > 90 && deg < 270) {
      ctx.rotate(rad - Math.PI / 2);
    } else {
      ctx.rotate(rad + Math.PI / 2);
    }
    ctx.fillText(String(labelVal), 0, 0);
    ctx.restore();
  }

  // Inner compass rose: 8 thin radial lines + 8 hollow triangles
  ctx.strokeStyle = '#181f27';
  for (let i = 0; i < 8; i++) {
    const rad = (i * Math.PI) / 4 - Math.PI / 2;

    // Radial line
    ctx.lineWidth = i % 2 === 0 ? 5.0 : 4.0;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(rad) * 320, cy + Math.sin(rad) * 320);
    ctx.stroke();

    // Hollow equilateral-ish triangle pointer between line and inner tick ring
    const tipR = 482;
    const baseR = 406;
    const halfBaseW = 42;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);
    const perpX = -sinA;
    const perpY = cosA;

    ctx.lineWidth = 5.2;
    ctx.beginPath();
    ctx.moveTo(cx + cosA * tipR, cy + sinA * tipR);
    ctx.lineTo(cx + cosA * baseR + perpX * halfBaseW, cy + sinA * baseR + perpY * halfBaseW);
    ctx.lineTo(cx + cosA * baseR - perpX * halfBaseW, cy + sinA * baseR - perpY * halfBaseW);
    ctx.closePath();
    ctx.stroke();
  }

  // Tiny center cross ring around pivot
  ctx.fillStyle = '#dde1e0';
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1f262e';
  ctx.lineWidth = 3;
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * 2048×2048 yellow coil arch front-face texture with exact dark-blue BGDĐT text.
 */
export function createYellowArchTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 2048;
  const cx = size / 2;
  const cy = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Warm golden-mustard molded ABS yellow matching Photos 1 & 3
  const grad = ctx.createRadialGradient(cx, cy, size * 0.36, cx, cy, size * 0.52);
  grad.addColorStop(0, '#e3bb4a');
  grad.addColorStop(0.5, '#e8c356');
  grad.addColorStop(1, '#dcad38');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle plastic sheen micro-variation
  const rng = seededRandom(7731);
  ctx.fillStyle = 'rgba(255, 250, 225, 0.04)';
  for (let i = 0; i < 4500; i++) {
    ctx.fillRect(rng() * size, rng() * size, 2, 2);
  }

  // Radius mapping: canvas outer edge (size/2 = 1024) maps to DIM.coilRadiusOut (1.12)
  const midCoilR = (DIM.coilRadiusIn + DIM.coilRadiusOut) / 2;
  const textRadiusPx = (midCoilR / DIM.coilRadiusOut) * (size / 2) - 4;

  // Bold dark navy-blue curved text matching Photos 1 & 3
  ctx.fillStyle = '#0c3a7d';
  ctx.font = '700 44px "Be Vietnam Pro", "Arial", sans-serif';
  drawArcText(
    ctx,
    '(Sản xuất theo quyết định số 15/2007/QĐ-BGDĐT ngày 15/08/2007 của Bộ trưởng Bộ giáo dục và Đào tạo)',
    cx,
    cy,
    textRadiusPx,
    -Math.PI / 2,
    true,
    0.0022
  );

  // Subtle crisp outer highlight edge line
  ctx.strokeStyle = 'rgba(255, 245, 200, 0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, size / 2 - 6, 0, Math.PI * 2);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * 2048×2048 top deck texture of the black circular ABS base with yellow silkscreen
 * graphics ("ĐIỆN KẾ TANG", "100 Vòng", "200 Vòng", and schematic wiring traces).
 */
export function createBaseDeckTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 2048;
  const cx = size / 2;
  const cy = size / 2;
  const rTop = DIM.baseRadiusTop;

  const toPx = (x: number, z: number): [number, number] => [
    cx + (x / rTop) * (size / 2),
    cy + (z / rTop) * (size / 2),
  ];

  // Albedo canvas
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const baseGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, size / 2);
  baseGrad.addColorStop(0, '#1f242b');
  baseGrad.addColorStop(0.75, '#262c34');
  baseGrad.addColorStop(1, '#1d2228');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle molded matte stipple grain
  const rng = seededRandom(4242);
  for (let i = 0; i < 16000; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const alpha = 0.025 + rng() * 0.04;
    ctx.fillStyle = rng() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    ctx.fillRect(px, py, 2.5, 2.5);
  }

  // Yellow schematic wiring traces (connecting green jacks -> 100/200 Vòng -> red jack)
  const yellow = '#d6b53c';
  ctx.strokeStyle = yellow;
  ctx.fillStyle = yellow;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const [lx, ly] = toPx(DIM.jack100.x, DIM.jack100.z);
  const [rx, ry] = toPx(DIM.jack200.x, DIM.jack200.z);
  const [mx, my] = toPx(DIM.jackCommon.x, DIM.jackCommon.z);

  const wireY = my + 125;

  // Left green jack -> down-left -> across to 100 Vòng
  ctx.beginPath();
  ctx.moveTo(lx - 4, ly + 42);
  ctx.lineTo(lx - 58, ly + 115);
  ctx.lineTo(lx + 10, wireY);
  ctx.stroke();

  // Right green jack -> down-right -> across to 200 Vòng
  ctx.beginPath();
  ctx.moveTo(rx + 4, ry + 42);
  ctx.lineTo(rx + 58, ry + 115);
  ctx.lineTo(rx - 10, wireY);
  ctx.stroke();

  // Horizontal connectors from labels to center junction
  ctx.beginPath();
  ctx.moveTo(lx + 160, wireY);
  ctx.lineTo(rx - 160, wireY);
  ctx.stroke();

  // Vertical stem from red common jack straight down to junction
  ctx.beginPath();
  ctx.moveTo(mx, my + 48);
  ctx.lineTo(mx, wireY);
  ctx.stroke();

  // Labels "100 Vòng" and "200 Vòng"
  ctx.font = '600 44px "Be Vietnam Pro", "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.save();
  ctx.translate(lx + 84, wireY + 2);
  ctx.rotate(0.24);
  ctx.fillStyle = '#222830';
  ctx.fillRect(-102, -30, 204, 60);
  ctx.fillStyle = yellow;
  ctx.fillText('100 Vòng', 0, 2);
  ctx.restore();

  ctx.save();
  ctx.translate(rx - 84, wireY + 2);
  ctx.rotate(-0.24);
  ctx.fillStyle = '#222830';
  ctx.fillRect(-102, -30, 204, 60);
  ctx.fillStyle = yellow;
  ctx.fillText('200 Vòng', 0, 2);
  ctx.restore();

  // Bold curved title "ĐIỆN KẾ TANG" at front bottom arc
  ctx.fillStyle = '#d8b638';
  ctx.font = '700 88px "Be Vietnam Pro", "Arial", sans-serif';
  drawArcText(
    ctx,
    'ĐIỆN KẾ TANG',
    cx,
    cy,
    878,
    Math.PI / 2,
    false,
    0.012
  );

  // Subtle dark ring shadows under the 2 yellow knobs & 3 banana jacks for grounding
  const shadowPositions = [
    { ...DIM.knobLeft, r: 155, a: 0.45 },
    { ...DIM.knobRight, r: 155, a: 0.45 },
    { ...DIM.jack100, r: 85, a: 0.5 },
    { ...DIM.jackCommon, r: 85, a: 0.5 },
    { ...DIM.jack200, r: 85, a: 0.5 },
  ];
  for (const sp of shadowPositions) {
    const [sx, sy] = toPx(sp.x, sp.z);
    const sg = ctx.createRadialGradient(sx, sy, sp.r * 0.25, sx, sy, sp.r);
    sg.addColorStop(0, `rgba(0,0,0,${sp.a})`);
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sx, sy, sp.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Roughness canvas (linear data texture: slightly smoother silkscreen, slightly matte plastic)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 512;
  roughCanvas.height = 512;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#6d6d6d'; // ~0.43 base roughness
  rctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6000; i++) {
    const v = 96 + Math.floor(rng() * 44);
    rctx.fillStyle = `rgb(${v},${v},${v})`;
    rctx.fillRect(rng() * 512, rng() * 512, 2, 2);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAnisotropy;
  roughnessMap.needsUpdate = true;

  return { map, roughnessMap };
}

/**
 * Tightly wound enameled copper wire textures (albedo + bump + roughness)
 * showing dozens of fine glistening copper strands along the coil edge.
 */
export function createCopperCoilTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 256;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const cctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rctx = roughCanvas.getContext('2d')!;

  const strands = 36;
  const strandH = h / strands;
  const rng = seededRandom(2007);

  for (let i = 0; i < strands; i++) {
    const y0 = i * strandH;
    const hueShift = (rng() - 0.5) * 14;
    const baseR = Math.round(196 + hueShift);
    const baseG = Math.round(104 + hueShift * 0.65);
    const baseB = Math.round(48 + hueShift * 0.35);

    const cg = cctx.createLinearGradient(0, y0, 0, y0 + strandH);
    cg.addColorStop(0, `rgb(${baseR - 72}, ${baseG - 48}, ${baseB - 24})`);
    cg.addColorStop(0.25, `rgb(${baseR}, ${baseG}, ${baseB})`);
    cg.addColorStop(0.52, `rgb(${Math.min(255, baseR + 48)}, ${Math.min(255, baseG + 38)}, ${Math.min(255, baseB + 22)})`);
    cg.addColorStop(0.78, `rgb(${baseR - 10}, ${baseG - 8}, ${baseB - 4})`);
    cg.addColorStop(1, `rgb(${baseR - 84}, ${baseG - 54}, ${baseB - 28})`);
    cctx.fillStyle = cg;
    cctx.fillRect(0, y0, w, strandH + 1);

    // Bump profile (cylindrical roundness of each copper strand)
    const bg = bctx.createLinearGradient(0, y0, 0, y0 + strandH);
    bg.addColorStop(0, '#181818');
    bg.addColorStop(0.5, '#f0f0f0');
    bg.addColorStop(1, '#181818');
    bctx.fillStyle = bg;
    bctx.fillRect(0, y0, w, strandH + 1);

    // Roughness profile (bright specular crest, darker crevice)
    const rg = rctx.createLinearGradient(0, y0, 0, y0 + strandH);
    rg.addColorStop(0, '#888888');
    rg.addColorStop(0.5, '#2b2b2b');
    rg.addColorStop(1, '#888888');
    rctx.fillStyle = rg;
    rctx.fillRect(0, y0, w, strandH + 1);
  }

  // Subtle horizontal winding sheen band across the copper
  const sheenGrad = cctx.createLinearGradient(0, 0, w, 0);
  sheenGrad.addColorStop(0, 'rgba(255,220,180,0.0)');
  sheenGrad.addColorStop(0.2, 'rgba(255,235,205,0.16)');
  sheenGrad.addColorStop(0.5, 'rgba(110,45,15,0.10)');
  sheenGrad.addColorStop(0.8, 'rgba(255,225,190,0.14)');
  sheenGrad.addColorStop(1, 'rgba(255,220,180,0.0)');
  cctx.fillStyle = sheenGrad;
  cctx.fillRect(0, 0, w, h);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 1);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 1);
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 1);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, bumpMap, roughnessMap };
}

/**
 * Matte tiled granite/terrazzo physics lab tabletop texture matching the mood of the photos.
 */
export function createBenchSurfaceTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rctx = rCanvas.getContext('2d')!;

  ctx.fillStyle = '#c8cdd2';
  ctx.fillRect(0, 0, size, size);

  rctx.fillStyle = '#c8c8c8'; // ~0.78 matte stone roughness
  rctx.fillRect(0, 0, size, size);

  // Subtle terrazzo mineral flecks
  const rng = seededRandom(9901);
  for (let i = 0; i < 14000; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const sz = 1 + rng() * 3.5;
    const v = 175 + Math.floor((rng() - 0.5) * 65);
    ctx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 4}, 0.25)`;
    ctx.fillRect(px, py, sz, sz);

    const rv = 185 + Math.floor((rng() - 0.5) * 38);
    rctx.fillStyle = `rgba(${rv},${rv},${rv},0.22)`;
    rctx.fillRect(px, py, sz, sz);
  }

  // Subtle light ceramic tile grout cross lines
  ctx.strokeStyle = 'rgba(130, 138, 146, 0.28)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(size, 2);
  ctx.moveTo(2, 0);
  ctx.lineTo(2, size);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(240, 244, 248, 0.32)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.lineTo(size, 6);
  ctx.moveTo(6, 0);
  ctx.lineTo(6, size);
  ctx.stroke();

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(7, 7);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(7, 7);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

/**
 * Soft radial contact shadow plane placed directly beneath the galvanometer base.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.14,
    size / 2,
    size / 2,
    size * 0.49
  );
  grad.addColorStop(0, 'rgba(18, 22, 28, 0.56)');
  grad.addColorStop(0.55, 'rgba(18, 22, 28, 0.28)');
  grad.addColorStop(0.82, 'rgba(18, 22, 28, 0.08)');
  grad.addColorStop(1, 'rgba(18, 22, 28, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
