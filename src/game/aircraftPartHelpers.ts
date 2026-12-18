import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { TeamId, UnitType } from '../shared/protocol';

export type ResourceTracker = <T extends { dispose: () => void }>(d: T) => T;

export function createDetailedLiveryTexture(
  opts: {
    baseHex: string;
    camoHex: string;
    stripeHex: string;
    style: 'SPLINTER' | 'CAMO' | 'TACTICAL' | 'AIRLIFTER';
    maxAnisotropy: number;
  },
  track: ResourceTracker,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = opts.baseHex;
  ctx.fillRect(0, 0, 1024, 1024);

  if (opts.style === 'SPLINTER') {
    for (let i = 0; i < 32; i++) {
      ctx.fillStyle = i % 3 === 0 ? opts.camoHex : 'rgba(220, 232, 244, 0.14)';
      ctx.beginPath();
      const x = ((i * 193) % 1024) - 80;
      const y = ((i * 263) % 1024) - 80;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 190 + (i % 5) * 34, y + 36);
      ctx.lineTo(x + 130, y + 185 + (i % 4) * 30);
      ctx.lineTo(x - 45, y + 115);
      ctx.closePath();
      ctx.fill();
    }
  } else if (opts.style === 'CAMO') {
    ctx.fillStyle = opts.camoHex;
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      ctx.ellipse(
        (i * 227) % 1024,
        (i * 317) % 1024,
        150 + (i % 3) * 35,
        84 + (i % 4) * 18,
        (i % 5) * 0.42,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  } else if (opts.style === 'AIRLIFTER') {
    // Upper light fuselage crown / lower darker belly & cheatline
    ctx.fillStyle = opts.camoHex;
    ctx.fillRect(0, 560, 1024, 464);
    ctx.fillStyle = opts.stripeHex;
    ctx.fillRect(0, 520, 1024, 24);
    // Airliner cabin windows along fuselage flank
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    for (let wx = 64; wx < 960; wx += 36) {
      ctx.fillRect(wx, 452, 16, 22);
    }
  } else {
    // TACTICAL two-tone ghost grey / NATO low-vis
    ctx.fillStyle = opts.camoHex;
    ctx.fillRect(0, 0, 1024, 380);
    ctx.fillRect(210, 440, 480, 230);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    for (let i = 0; i < 65; i++) {
      ctx.fillRect((i * 157) % 1024, (i * 211) % 1024, 52 + (i % 4) * 20, 28 + (i % 3) * 18);
    }
  }

  // Crisp riveted airframe panel seams
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.lineWidth = 1.6;
  for (let p = 0; p < 1024; p += 64) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(1024, p);
    ctx.stroke();
  }

  // Sub-panel inspection hatches & fastener dots
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.1)';
  ctx.lineWidth = 1;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
  for (let gx = 64; gx < 1024; gx += 128) {
    for (let gy = 64; gy < 1024; gy += 128) {
      ctx.strokeRect(gx + 10, gy + 10, 44, 28);
      ctx.fillRect(gx + 4, gy + 4, 2, 2);
      ctx.fillRect(gx + 58, gy + 4, 2, 2);
    }
  }

  // Team squadron trim band
  ctx.fillStyle = opts.stripeHex;
  ctx.fillRect(0, 972, 1024, 26);

  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, opts.maxAnisotropy || 4);
  return tex;
}

export function createCompressorFanTexture(track: ResourceTracker): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#090d12';
  ctx.fillRect(0, 0, 128, 128);
  ctx.translate(64, 64);

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = i % 2 === 0 ? '#64748b' : '#475569';
    ctx.beginPath();
    ctx.moveTo(8, -2.5);
    ctx.lineTo(58, -5);
    ctx.lineTo(58, 3);
    ctx.lineTo(8, 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();

  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createExtrudedAirfoil(
  points: Array<[number, number]>,
  thickness: number,
  track: ResourceTracker,
  bevel = 0.025,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();
  const geo = track(
    new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
    }),
  );
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function createExtrudedVerticalFin(
  points: Array<[number, number]>,
  thickness: number,
  track: ResourceTracker,
  bevel = 0.024,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();
  const geo = track(
    new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
    }),
  );
  // Local shape X -> +Z aft, shape Y -> +Y up
  geo.rotateY(-Math.PI / 2);
  geo.translate(thickness * 0.5, 0, 0);
  return geo;
}

export function addWingtipNavLights(
  root: THREE.Group,
  leftPos: [number, number, number],
  rightPos: [number, number, number],
  track: ResourceTracker,
  radius = 0.075,
): void {
  const geo = track(new THREE.SphereGeometry(radius, 8, 8));
  const portMat = track(new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
  const stbdMat = track(new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  const port = new THREE.Mesh(geo, portMat);
  port.position.set(...leftPos);
  const stbd = new THREE.Mesh(geo, stbdMat);
  stbd.position.set(...rightPos);
  root.add(port, stbd);
}

export function createSculptedCanopyGeometry(
  width: number,
  height: number,
  length: number,
  track: ResourceTracker,
  tandem = false,
): THREE.BufferGeometry {
  const segsZ = 22;
  const segsArc = 14;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Longitudinal profile: swept sharp forward windscreen -> high dome over cockpit -> tapered aft fairing into dorsal spine
  const profileAt = (t: number): { z: number; h: number; w: number } => {
    // t in [0, 1] from front (-length/2) to back (+length/2)
    const z = (t - 0.5) * length;
    const peakT = tandem ? 0.44 : 0.36;
    let hFactor: number;
    if (t < peakT) {
      const u = t / peakT;
      // Sleek fighter windscreen rake (concave/smooth curve up to canopy peak)
      hFactor = Math.sin(u * Math.PI * 0.5) ** 0.78;
    } else {
      const u = (t - peakT) / (1 - peakT);
      // Graceful rear teardrop taper into fuselage spine
      hFactor = Math.cos(u * Math.PI * 0.5) ** 1.15;
    }
    const wFactor =
      t < 0.45
        ? 0.22 + 0.78 * Math.sin((t / 0.45) * Math.PI * 0.5) ** 0.72
        : 0.26 + 0.74 * Math.cos(((t - 0.45) / 0.55) * Math.PI * 0.5) ** 0.85;
    return {
      z,
      h: Math.max(0.015, height * hFactor),
      w: Math.max(0.04, width * 0.5 * wFactor),
    };
  };

  for (let iz = 0; iz <= segsZ; iz++) {
    const t = iz / segsZ;
    const { z, h, w } = profileAt(t);
    for (let ia = 0; ia <= segsArc; ia++) {
      // theta from -PI/2 (left sill) to +PI/2 (right sill) across upper canopy arch
      const u = ia / segsArc;
      const theta = (u - 0.5) * Math.PI;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      // Slightly pinched omega-bubble fighter cross section near sills
      const sillPinch = Math.abs(sinT) > 0.72 ? 0.96 : 1.0;
      const x = sinT * w * sillPinch;
      // Dip slightly below y=0 at the sills so canopy seats flush into fuselage spine with zero gap
      const y = cosT ** 0.85 * h - 0.05;
      positions.push(x, y, z);
      uvs.push(u, t);
    }
  }

  const stride = segsArc + 1;
  for (let iz = 0; iz < segsZ; iz++) {
    for (let ia = 0; ia < segsArc; ia++) {
      const a = iz * stride + ia;
      const b = a + 1;
      const c = (iz + 1) * stride + ia;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = track(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createFlushBomberDeckGeometry(
  width: number,
  height: number,
  length: number,
  track: ResourceTracker,
): THREE.BufferGeometry {
  // Wide, low-profile raked flight-deck glazing band that conforms cleanly to bomber/airlifter nose contour
  const segsZ = 10;
  const segsArc = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= segsZ; iz++) {
    const t = iz / segsZ;
    const z = (t - 0.5) * length;
    // Rises quickly at front brow then blends flat into upper crown deck
    const hFactor =
      t < 0.35
        ? Math.sin((t / 0.35) * Math.PI * 0.5) ** 0.7
        : 1.0 - ((t - 0.35) / 0.65) ** 1.6 * 0.72;
    const wFactor =
      t < 0.4
        ? 0.58 + 0.42 * Math.sin((t / 0.4) * Math.PI * 0.5)
        : 1.0 - ((t - 0.4) / 0.6) * 0.14;
    for (let ia = 0; ia <= segsArc; ia++) {
      const u = ia / segsArc;
      const theta = (u - 0.5) * Math.PI;
      const x = Math.sin(theta) * width * 0.5 * wFactor;
      const y = Math.cos(theta) ** 0.55 * height * hFactor - 0.08;
      positions.push(x, y, z);
      uvs.push(u, t);
    }
  }

  const stride = segsArc + 1;
  for (let iz = 0; iz < segsZ; iz++) {
    for (let ia = 0; ia < segsArc; ia++) {
      const a = iz * stride + ia;
      const b = a + 1;
      const c = (iz + 1) * stride + ia;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = track(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function addDetailedCockpitAssembly(
  opts: {
    root: THREE.Group;
    center: [number, number, number];
    length: number;
    width: number;
    height: number;
    tandem?: boolean;
    sideBySide?: boolean;
    goldTint?: boolean;
    style?: 'BUBBLE' | 'FRAMED' | 'STEALTH' | 'BOMBER_DECK';
    isSoftwareGl: boolean;
  },
  track: ResourceTracker,
): { canopyMesh: THREE.Mesh; pilotGroup: THREE.Group } {
  const [cx, cy, cz] = opts.center;
  const style = opts.style ?? 'FRAMED';
  const tubMat = track(new THREE.MeshStandardMaterial({ color: 0x161d26, roughness: 0.78, metalness: 0.25 }));
  const frameMat = track(new THREE.MeshStandardMaterial({ color: 0x293340, roughness: 0.34, metalness: 0.65 }));
  const suitMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 }));
  const helmetMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.2 }));
  const visorMat = track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.14, metalness: 0.9 }));
  const hudGlassMat = track(
    new THREE.MeshBasicMaterial({ color: 0x39ff88, transparent: true, opacity: 0.42, side: THREE.DoubleSide }),
  );

  // Recessed cockpit tub & glare-shield coaming (sits snugly inside spine)
  const tub = new THREE.Mesh(
    track(new THREE.BoxGeometry(opts.width * 0.78, Math.max(0.2, opts.height * 0.48), opts.length * 0.76)),
    tubMat,
  );
  tub.position.set(cx, cy - opts.height * 0.24, cz);
  opts.root.add(tub);

  if (style !== 'BOMBER_DECK') {
    const hudStand = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.08, 0.18)), frameMat);
    hudStand.position.set(cx, cy + opts.height * 0.04, cz - opts.length * 0.26);
    const hudCombiner = new THREE.Mesh(track(new THREE.PlaneGeometry(0.2, 0.15)), hudGlassMat);
    hudCombiner.position.set(cx, cy + opts.height * 0.14, cz - opts.length * 0.27);
    hudCombiner.rotation.x = -0.58;
    opts.root.add(hudStand, hudCombiner);
  }

  // Pilot(s) & Ejection Seat(s) sized to fit cleanly inside the sculpted canopy dome
  const pilotGroup = new THREE.Group();
  const seatPositions: Array<[number, number]> = opts.sideBySide
    ? [
        [-opts.width * 0.24, cz - opts.length * 0.02],
        [opts.width * 0.24, cz - opts.length * 0.02],
      ]
    : opts.tandem
      ? [
          [0, cz - opts.length * 0.16],
          [0, cz + opts.length * 0.16],
        ]
      : [[0, cz - opts.length * 0.02]];

  const seatGeo = track(new THREE.BoxGeometry(0.32, Math.max(0.26, opts.height * 0.62), 0.3));
  const headrestGeo = track(new THREE.BoxGeometry(0.22, 0.18, 0.15));
  const torsoGeo = track(new THREE.CapsuleGeometry(0.135, 0.18, 5, 8));
  const helmetGeo = track(new THREE.SphereGeometry(0.13, 12, 10));
  const visorGeo = track(new THREE.BoxGeometry(0.18, 0.085, 0.1));

  for (const [sx, sz] of seatPositions) {
    const seatBaseY = cy - opts.height * 0.04;
    const seat = new THREE.Mesh(seatGeo, tubMat);
    seat.position.set(cx + sx, seatBaseY + opts.height * 0.14, sz + 0.06);
    const headrest = new THREE.Mesh(headrestGeo, frameMat);
    headrest.position.set(cx + sx, seatBaseY + opts.height * 0.42, sz + 0.15);
    const torso = new THREE.Mesh(torsoGeo, suitMat);
    torso.position.set(cx + sx, seatBaseY + opts.height * 0.14, sz - 0.02);
    const helmet = new THREE.Mesh(helmetGeo, helmetMat);
    helmet.position.set(cx + sx, seatBaseY + opts.height * 0.42, sz - 0.03);
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(cx + sx, seatBaseY + opts.height * 0.41, sz - 0.12);
    pilotGroup.add(seat, headrest, torso, helmet, visor);
  }
  opts.root.add(pilotGroup);

  const canopyMat = track(
    new THREE.MeshPhysicalMaterial({
      color: opts.goldTint ? 0xe0be6e : 0xbde3ff,
      roughness: 0.07,
      metalness: opts.goldTint ? 0.28 : 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transmission: opts.isSoftwareGl ? 0 : 0.42,
      ior: 1.5,
      thickness: 0.16,
      transparent: true,
      opacity: opts.isSoftwareGl ? 0.5 : 0.74,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const canopyGeo =
    style === 'BOMBER_DECK'
      ? createFlushBomberDeckGeometry(opts.width, opts.height, opts.length, track)
      : createSculptedCanopyGeometry(opts.width, opts.height, opts.length, track, opts.tandem);

  const canopyMesh = new THREE.Mesh(canopyGeo, canopyMat);
  // Seated flush at cockpit sill level cy (no floating capsule pedestal)
  canopyMesh.position.set(cx, cy - opts.height * 0.06, cz);
  canopyMesh.renderOrder = 5;

  // Flush canopy sill rail & sleek arch bows (scale to canopy geometry so bows never protrude)
  const sillGeo = track(new THREE.BoxGeometry(opts.width * 0.88, 0.04, opts.length * 0.84));
  const sillFrame = new THREE.Mesh(sillGeo, frameMat);
  sillFrame.position.set(0, -0.02, 0);
  canopyMesh.add(sillFrame);

  if (style === 'FRAMED' || style === 'BOMBER_DECK') {
    const bowRadius = opts.width * 0.42;
    const bowGeo = track(new THREE.TorusGeometry(bowRadius, 0.028, 6, 16, Math.PI));
    const bowScaleY = (opts.height * 0.82) / bowRadius;
    const frontBow = new THREE.Mesh(bowGeo, frameMat);
    frontBow.scale.set(0.86, bowScaleY, 1);
    frontBow.position.set(0, -0.04, -opts.length * 0.18);
    canopyMesh.add(frontBow);
    if (opts.tandem || style === 'BOMBER_DECK') {
      const rearBow = new THREE.Mesh(bowGeo, frameMat);
      rearBow.scale.set(0.84, bowScaleY * 0.85, 1);
      rearBow.position.set(0, -0.04, opts.length * 0.15);
      canopyMesh.add(rearBow);
    }
  }
  opts.root.add(canopyMesh);

  return { canopyMesh, pilotGroup };
}

export function createFeatheredNozzleGroup(
  radius: number,
  length: number,
  track: ResourceTracker,
  darkMetalMat: THREE.Material,
  titaniumMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const outerCollar = new THREE.Mesh(
    track(new THREE.CylinderGeometry(radius * 1.06, radius * 0.94, length * 0.65, 16).rotateX(Math.PI / 2)),
    titaniumMat,
  );
  const petalRing = new THREE.Mesh(
    track(new THREE.CylinderGeometry(radius * 0.94, radius * 0.84, length * 0.48, 14, 1, true).rotateX(Math.PI / 2)),
    darkMetalMat,
  );
  petalRing.position.z = length * 0.42;
  const turbineCore = new THREE.Mesh(
    track(new THREE.CircleGeometry(radius * 0.78, 14)),
    track(new THREE.MeshBasicMaterial({ color: 0x111827, side: THREE.DoubleSide })),
  );
  turbineCore.position.z = length * 0.12;
  g.add(outerCollar, petalRing, turbineCore);
  return g;
}

export function createDetailedMissileMesh(
  isLongRange: boolean,
  team: TeamId,
  track: ResourceTracker,
): THREE.Group {
  const g = new THREE.Group();
  const len = isLongRange ? 3.1 : 2.35;
  const rad = isLongRange ? 0.088 : 0.072;
  const accentColor = team === 'BLUE' ? 0x38bdf8 : 0xf43f5e;

  const bodyMat = track(new THREE.MeshStandardMaterial({ color: 0xe6ecf2, roughness: 0.34, metalness: 0.25 }));
  const noseMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.82 }));
  const finMat = track(new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.45, metalness: 0.3 }));
  const bandMat = track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.3 }));

  const body = new THREE.Mesh(track(new THREE.CylinderGeometry(rad, rad, len, 10).rotateX(Math.PI / 2)), bodyMat);
  const nose = new THREE.Mesh(track(new THREE.ConeGeometry(rad, 0.34, 10).rotateX(-Math.PI / 2)), noseMat);
  nose.position.z = -len * 0.5 - 0.17;
  const band = new THREE.Mesh(
    track(new THREE.CylinderGeometry(rad * 1.04, rad * 1.04, 0.12, 10).rotateX(Math.PI / 2)),
    bandMat,
  );
  band.position.z = -len * 0.24;

  const finGeo = track(new THREE.BoxGeometry(isLongRange ? 0.46 : 0.38, 0.02, 0.26));
  const f1 = new THREE.Mesh(finGeo, finMat);
  f1.position.z = len * 0.36;
  const f2 = new THREE.Mesh(finGeo, finMat);
  f2.position.z = len * 0.36;
  f2.rotation.z = Math.PI / 2;

  const fwdFinGeo = track(new THREE.BoxGeometry(isLongRange ? 0.3 : 0.28, 0.018, 0.16));
  const ff1 = new THREE.Mesh(fwdFinGeo, bodyMat);
  ff1.position.z = -len * 0.15;
  const ff2 = new THREE.Mesh(fwdFinGeo, bodyMat);
  ff2.position.z = -len * 0.15;
  ff2.rotation.z = Math.PI / 2;

  g.add(body, nose, band, f1, f2, ff1, ff2);
  return g;
}

export function createDetailedBombMesh(
  kind: 'GBU' | 'MK82' | 'AGM',
  team: TeamId,
  track: ResourceTracker,
): THREE.Group {
  const g = new THREE.Group();
  const bodyColor = kind === 'AGM' ? 0xdde5ee : 0x3c4a3a;
  const bandColor = kind === 'AGM' ? (team === 'BLUE' ? 0x0ea5e9 : 0xe11d48) : 0xfacc15;
  const len = kind === 'AGM' ? 2.45 : 1.95;
  const rad = kind === 'AGM' ? 0.115 : 0.145;

  const bodyMat = track(new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.48, metalness: 0.28 }));
  const noseMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.24, metalness: 0.78 }));
  const bandMat = track(new THREE.MeshStandardMaterial({ color: bandColor, roughness: 0.42, metalness: 0.25 }));

  const pylon = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.22, 0.95)), noseMat);
  pylon.position.set(0, rad + 0.09, 0);

  const body = new THREE.Mesh(track(new THREE.CylinderGeometry(rad, rad * 0.94, len, 12).rotateX(Math.PI / 2)), bodyMat);
  const nose = new THREE.Mesh(track(new THREE.ConeGeometry(rad, 0.44, 12).rotateX(-Math.PI / 2)), kind === 'AGM' ? noseMat : bodyMat);
  nose.position.z = -len * 0.5 - 0.22;

  const seekerLens = new THREE.Mesh(track(new THREE.SphereGeometry(rad * 0.45, 8, 8)), noseMat);
  seekerLens.position.z = -len * 0.5 - 0.42;

  const band = new THREE.Mesh(
    track(new THREE.CylinderGeometry(rad * 1.04, rad * 1.04, 0.14, 12).rotateX(Math.PI / 2)),
    bandMat,
  );
  band.position.z = -len * 0.34;

  const tailFinGeo = track(new THREE.BoxGeometry(rad * 3.1, 0.022, 0.38));
  const tf1 = new THREE.Mesh(tailFinGeo, bodyMat);
  tf1.position.z = len * 0.42;
  tf1.rotation.z = Math.PI / 4;
  const tf2 = new THREE.Mesh(tailFinGeo, bodyMat);
  tf2.position.z = len * 0.42;
  tf2.rotation.z = -Math.PI / 4;

  g.add(pylon, body, nose, seekerLens, band, tf1, tf2);
  return g;
}

export function buildCompositeBombGeometry(): THREE.BufferGeometry {
  const bodyGeo = new THREE.CylinderGeometry(0.14, 0.13, 1.95, 10).rotateX(Math.PI / 2);
  const noseGeo = new THREE.ConeGeometry(0.14, 0.44, 10).rotateX(-Math.PI / 2);
  noseGeo.translate(0, 0, -1.95 * 0.5 - 0.22);
  const finGeo1 = new THREE.BoxGeometry(0.42, 0.02, 0.38);
  finGeo1.translate(0, 0, 1.95 * 0.42);
  const finGeo2 = finGeo1.clone();
  finGeo2.rotateZ(Math.PI / 2);

  for (const geo of [bodyGeo, noseGeo, finGeo1, finGeo2]) {
    const count = geo.attributes.position.count;
    const colors = new Float32Array(count * 3);
    const col = new THREE.Color(0x3c4a3a);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }

  const merged = mergeGeometries([bodyGeo, noseGeo, finGeo1, finGeo2]);
  bodyGeo.dispose();
  noseGeo.dispose();
  finGeo1.dispose();
  finGeo2.dispose();
  return merged || new THREE.BoxGeometry(1, 1, 1);
}

export function buildCompositeAgmGeometry(): THREE.BufferGeometry {
  const bodyGeo = new THREE.CylinderGeometry(0.115, 0.115, 2.45, 10).rotateX(Math.PI / 2);
  const noseGeo = new THREE.ConeGeometry(0.115, 0.48, 10).rotateX(-Math.PI / 2);
  noseGeo.translate(0, 0, -2.45 * 0.5 - 0.24);
  const finGeo1 = new THREE.BoxGeometry(0.48, 0.02, 0.42);
  finGeo1.translate(0, 0, 2.45 * 0.42);
  const finGeo2 = finGeo1.clone();
  finGeo2.rotateZ(Math.PI / 2);

  for (const geo of [bodyGeo, noseGeo, finGeo1, finGeo2]) {
    const count = geo.attributes.position.count;
    const colors = new Float32Array(count * 3);
    const col = new THREE.Color(0xdde5ee);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }

  const merged = mergeGeometries([bodyGeo, noseGeo, finGeo1, finGeo2]);
  bodyGeo.dispose();
  noseGeo.dispose();
  finGeo1.dispose();
  finGeo2.dispose();
  return merged || new THREE.BoxGeometry(1, 1, 1);
}

export function getBombReleaseOffsetLocal(
  unitType: UnitType,
  slotIdx: number,
  _isGuided: boolean,
): [number, number, number] {
  if (unitType === 'B52' || unitType === 'B2' || unitType === 'B1B' || unitType === 'TU160') {
    const side = slotIdx % 2 === 0 ? -0.52 : 0.52;
    const z = -1.6 + (slotIdx % 6) * 0.65;
    return [side, -1.05, z];
  }
  if (unitType === 'F117') {
    const side = slotIdx % 2 === 0 ? -0.42 : 0.42;
    return [side, -0.58, -0.3 + (slotIdx % 2) * 0.7];
  }
  if (unitType === 'F22' || unitType === 'SU57' || unitType === 'F35' || unitType === 'J20') {
    const side = slotIdx % 2 === 0 ? -0.38 : 0.38;
    return [side, -0.62, 0.2 + (slotIdx % 2) * 0.8];
  }
  if (unitType === 'AC130') {
    const side = slotIdx % 2 === 0 ? -1 : 1;
    const x = side * (3.6 + (slotIdx % 2) * 2.2);
    return [x, 0.55, -0.6];
  }
  if (unitType === 'SU34' || unitType === 'TORNADO' || unitType === 'SU24') {
    if (slotIdx < 2) {
      return [slotIdx === 0 ? -0.44 : 0.44, -0.82, 0.25];
    }
    const side = slotIdx % 2 === 0 ? -1 : 1;
    const x = side * (1.75 + Math.floor((slotIdx - 2) / 2) * 0.9);
    return [x, -0.52, 0.6 + (slotIdx % 2) * 0.5];
  }
  const side = slotIdx % 2 === 0 ? -1 : 1;
  const x = side * (1.75 + Math.floor(slotIdx / 2) * 0.95);
  return [x, -0.55, 0.8 + (slotIdx % 3) * 0.45];
}
