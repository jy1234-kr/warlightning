import * as THREE from 'three';
import { isAfterburnerCapableUnit, type TeamId, type UnitType } from '../shared/protocol';
import {
  addDetailedCockpitAssembly,
  addWingtipNavLights,
  createDetailedBombMesh,
  createDetailedLiveryTexture,
  createDetailedMissileMesh,
  createExtrudedAirfoil,
  createExtrudedVerticalFin,
  createFeatheredNozzleGroup,
} from './aircraftPartHelpers';

export type NewFleetType =
  | 'F15E'
  | 'B21'
  | 'B36'
  | 'C17'
  | 'C130'
  | 'P51'
  | 'V22'
  | 'AH64'
  | 'SU25'
  | 'MIG21'
  | 'MQ9';

export function isNewFleetType(unitType: UnitType): unitType is NewFleetType {
  return (
    unitType === 'F15E' ||
    unitType === 'B21' ||
    unitType === 'B36' ||
    unitType === 'C17' ||
    unitType === 'C130' ||
    unitType === 'P51' ||
    unitType === 'V22' ||
    unitType === 'AH64' ||
    unitType === 'SU25' ||
    unitType === 'MIG21' ||
    unitType === 'MQ9'
  );
}

export interface NewFleetRig {
  unitType: NewFleetType;
  root: THREE.Group;
  propellers: THREE.Group[];
  mainRotor?: THREE.Group;
  tailRotor?: THREE.Group;
  tiltNacelles: THREE.Group[];
  afterburnerCones: THREE.Mesh[];
  afterburnerCores: THREE.Mesh[];
  canopyMesh: THREE.Mesh;
  pilotGroup: THREE.Group;
  gearGroup: THREE.Group;
  ordnanceMeshes: THREE.Group[];
  bombMeshes: THREE.Group[];
  leftWingtipLocal: THREE.Vector3;
  rightWingtipLocal: THREE.Vector3;
  muzzleLocal: THREE.Vector3;
  exhaustLocal: THREE.Vector3;
  cockpitEyeLocal: THREE.Vector3;
  chaseDistance: number;
  chaseHeight: number;
  dispose: () => void;
}

function buildPropeller(
  blades: number,
  radius: number,
  track: <T extends { dispose: () => void }>(d: T) => T,
  hubColor = 0x1e293b,
  bladeColor = 0x0f172a,
  tipColor = 0xfacc15,
): THREE.Group {
  const g = new THREE.Group();
  const hubMat = track(new THREE.MeshStandardMaterial({ color: hubColor, roughness: 0.35, metalness: 0.6 }));
  const bladeMat = track(new THREE.MeshStandardMaterial({ color: bladeColor, roughness: 0.45, metalness: 0.35 }));
  const tipMat = track(new THREE.MeshStandardMaterial({ color: tipColor, roughness: 0.4 }));
  const hub = new THREE.Mesh(
    track(new THREE.ConeGeometry(radius * 0.14, radius * 0.34, 10).rotateX(-Math.PI / 2)),
    hubMat,
  );
  g.add(hub);
  const bGeo = track(new THREE.BoxGeometry(radius * 0.085, radius * 0.9, 0.04));
  const tGeo = track(new THREE.BoxGeometry(radius * 0.09, radius * 0.14, 0.044));
  for (let i = 0; i < blades; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.z = (i / blades) * Math.PI * 2;
    const b = new THREE.Mesh(bGeo, bladeMat);
    b.position.y = radius * 0.48;
    const tip = new THREE.Mesh(tGeo, tipMat);
    tip.position.y = radius * 0.88;
    pivot.add(b, tip);
    g.add(pivot);
  }
  return g;
}

function buildGearStrut(
  x: number,
  topY: number,
  bottomY: number,
  z: number,
  wheelR: number,
  dual: boolean,
  track: <T extends { dispose: () => void }>(d: T) => T,
  strutMat: THREE.Material,
  tireMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const h = Math.max(0.25, topY - (bottomY + wheelR));
  const strut = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.05, h, 8)), strutMat);
  strut.position.set(x, bottomY + wheelR + h * 0.5, z);
  g.add(strut);
  const tireGeo = track(new THREE.CylinderGeometry(wheelR, wheelR, wheelR * 0.58, 12).rotateZ(Math.PI / 2));
  if (dual) {
    const l = new THREE.Mesh(tireGeo, tireMat);
    l.position.set(x - wheelR * 0.42, bottomY + wheelR, z);
    const r = new THREE.Mesh(tireGeo, tireMat);
    r.position.set(x + wheelR * 0.42, bottomY + wheelR, z);
    g.add(l, r);
  } else {
    const w = new THREE.Mesh(tireGeo, tireMat);
    w.position.set(x, bottomY + wheelR, z);
    g.add(w);
  }
  return g;
}

export function createNewFleetModel(
  unitType: NewFleetType,
  team: TeamId,
  isSoftwareGl: boolean,
  maxAnisotropy: number,
): NewFleetRig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const accentHex = team === 'BLUE' ? '#2563eb' : '#dc2626';
  let hullHex = '#64748b';
  let camoHex = '#475569';
  let liveryStyle: 'SPLINTER' | 'CAMO' | 'TACTICAL' | 'AIRLIFTER' = 'TACTICAL';
  let metalness = 0.45;
  let roughness = 0.44;

  switch (unitType) {
    case 'F15E':
      hullHex = team === 'BLUE' ? '#434b56' : '#584b4d';
      camoHex = '#323842';
      metalness = 0.42;
      roughness = 0.42;
      break;
    case 'B21':
      hullHex = '#cbd5e1';
      camoHex = '#b1becd';
      metalness = 0.18;
      roughness = 0.62;
      break;
    case 'B36':
      hullHex = '#d4dbe3';
      camoHex = '#b5bec9';
      liveryStyle = 'AIRLIFTER';
      metalness = 0.72;
      roughness = 0.28;
      break;
    case 'C17':
      hullHex = team === 'BLUE' ? '#7b8794' : '#7a7272';
      camoHex = '#626d7a';
      liveryStyle = 'AIRLIFTER';
      metalness = 0.35;
      roughness = 0.5;
      break;
    case 'C130':
      hullHex = team === 'BLUE' ? '#6c7a82' : '#726a63';
      camoHex = '#526058';
      liveryStyle = 'CAMO';
      metalness = 0.28;
      roughness = 0.56;
      break;
    case 'P51':
      hullHex = '#dfe5ec';
      camoHex = '#b7c2ce';
      liveryStyle = 'AIRLIFTER';
      metalness = 0.82;
      roughness = 0.24;
      break;
    case 'V22':
      hullHex = team === 'BLUE' ? '#68737e' : '#6c6360';
      camoHex = '#4f5963';
      metalness = 0.28;
      roughness = 0.58;
      break;
    case 'AH64':
      hullHex = team === 'BLUE' ? '#3d4a3d' : '#4a403a';
      camoHex = '#2c352d';
      liveryStyle = 'CAMO';
      metalness = 0.22;
      roughness = 0.66;
      break;
    case 'SU25':
      hullHex = team === 'BLUE' ? '#586974' : '#5e6253';
      camoHex = '#414c3f';
      liveryStyle = 'CAMO';
      metalness = 0.3;
      roughness = 0.58;
      break;
    case 'MIG21':
      hullHex = team === 'BLUE' ? '#c5cdd6' : '#a8a29e';
      camoHex = '#8d99a6';
      metalness = 0.72;
      roughness = 0.3;
      break;
    case 'MQ9':
      hullHex = '#aeb9c4';
      camoHex = '#8e9aa6';
      metalness = 0.25;
      roughness = 0.52;
      break;
  }

  const hullTex = createDetailedLiveryTexture(
    { baseHex: hullHex, camoHex, stripeHex: accentHex, style: liveryStyle, maxAnisotropy },
    track,
  );
  const hullMat = track(
    new THREE.MeshStandardMaterial({
      map: hullTex,
      roughness,
      metalness,
    }),
  );
  const darkMetalMat = track(new THREE.MeshStandardMaterial({ color: 0x1f2730, roughness: 0.42, metalness: 0.75 }));
  const titaniumMat = track(new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.32, metalness: 0.85 }));
  const accentMat = track(new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.4, metalness: 0.3 }));
  const strutMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.32, metalness: 0.78 }));
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9, metalness: 0.08 }));

  const propellers: THREE.Group[] = [];
  const tiltNacelles: THREE.Group[] = [];
  const afterburnerCones: THREE.Mesh[] = [];
  const afterburnerCores: THREE.Mesh[] = [];
  const ordnanceMeshes: THREE.Group[] = [];
  const bombMeshes: THREE.Group[] = [];
  const gearGroup = new THREE.Group();
  let mainRotor: THREE.Group | undefined;
  let tailRotor: THREE.Group | undefined;
  let canopyMesh: THREE.Mesh = new THREE.Mesh();
  let pilotGroup: THREE.Group = new THREE.Group();

  let leftWingtipLocal = new THREE.Vector3(-6, 0, 1.5);
  let rightWingtipLocal = new THREE.Vector3(6, 0, 1.5);
  let muzzleLocal = new THREE.Vector3(0, -0.2, -5.5);
  let exhaustLocal = new THREE.Vector3(0, 0, 5.5);
  let cockpitEyeLocal = new THREE.Vector3(0, 1.0, -3.5);
  let chaseDistance = 24;
  let chaseHeight = 5.8;

  const addBurnerPair = (x: number, y: number, z: number, r: number, len: number) => {
    const outerGeo = track(new THREE.ConeGeometry(r * 0.85, len, 12, 1, true).rotateX(Math.PI / 2));
    const coreGeo = track(new THREE.ConeGeometry(r * 0.48, len * 0.58, 10, 1, true).rotateX(Math.PI / 2));
    const outerMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xff7a1a,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const coreMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const outer = new THREE.Mesh(outerGeo, outerMat);
    outer.position.set(x, y, z + len * 0.5);
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.set(x, y, z + len * 0.3);
    outer.visible = false;
    core.visible = false;
    root.add(outer, core);
    afterburnerCones.push(outer);
    afterburnerCores.push(core);
  };

  const addUnderwingOrdnance = (positions: Array<[number, number, number]>, isBomb: boolean, scale = 1.0) => {
    for (const [x, y, z] of positions) {
      const m = isBomb
        ? createDetailedBombMesh('GBU', team, track)
        : createDetailedMissileMesh(false, team, track);
      m.position.set(x, y, z);
      m.scale.setScalar(scale);
      root.add(m);
      if (isBomb) bombMeshes.push(m);
      else ordnanceMeshes.push(m);
    }
  };

  if (unitType === 'F15E') {
    const fuse = new THREE.Mesh(track(new THREE.BoxGeometry(1.85, 0.95, 11.2)), hullMat);
    const nose = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.86, 4.4, 14).rotateX(-Math.PI / 2)),
      hullMat,
    );
    nose.position.set(0, 0.02, -7.8);
    // Conformal Fuel Tanks (distinctive F-15E bulges)
    const cftGeo = track(new THREE.BoxGeometry(0.55, 0.65, 6.2));
    const cftL = new THREE.Mesh(cftGeo, hullMat);
    cftL.position.set(-1.12, -0.05, 0.4);
    const cftR = cftL.clone();
    cftR.position.x = 1.12;
    // Boxy intakes
    const intGeo = track(new THREE.BoxGeometry(0.82, 0.78, 5.4));
    const intL = new THREE.Mesh(intGeo, hullMat);
    intL.position.set(-1.08, -0.05, -2.5);
    const intR = intL.clone();
    intR.position.x = 1.08;
    const wingGeo = createExtrudedAirfoil(
      [
        [1.1, 2.8],
        [6.35, -1.6],
        [6.35, -2.7],
        [1.1, -2.8],
      ],
      0.16,
      track,
    );
    const rw = new THREE.Mesh(wingGeo, hullMat);
    rw.position.y = 0.08;
    const lw = rw.clone();
    lw.scale.x = -1;
    const stabGeo = createExtrudedAirfoil(
      [
        [0.9, 1.0],
        [3.1, -0.9],
        [3.1, -1.75],
        [0.9, -1.65],
      ],
      0.1,
      track,
    );
    const rs = new THREE.Mesh(stabGeo, hullMat);
    rs.position.set(0, -0.02, 5.4);
    const ls = rs.clone();
    ls.scale.x = -1;
    const finGeo = createExtrudedVerticalFin(
      [
        [-1.3, 0],
        [1.3, 0],
        [1.65, 2.6],
        [0.35, 2.6],
      ],
      0.14,
      track,
    );
    const finL = new THREE.Mesh(finGeo, hullMat);
    finL.position.set(-1.15, 0.42, 4.9);
    const finR = finL.clone();
    finR.position.x = 1.15;
    const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.28, 1.6)), accentMat);
    stripe.position.set(-1.15, 2.55, 5.8);
    const stripeR = stripe.clone();
    stripeR.position.x = 1.15;

    const nozL = createFeatheredNozzleGroup(0.46, 1.3, track, darkMetalMat, titaniumMat);
    nozL.position.set(-0.56, 0.02, 5.65);
    const nozR = createFeatheredNozzleGroup(0.46, 1.3, track, darkMetalMat, titaniumMat);
    nozR.position.set(0.56, 0.02, 5.65);
    addBurnerPair(-0.56, 0.02, 6.2, 0.44, 4.2);
    addBurnerPair(0.56, 0.02, 6.2, 0.44, 4.2);

    const cp = addDetailedCockpitAssembly(
      {
        root,
        center: [0, 0.62, -4.3],
        length: 3.6,
        width: 0.96,
        height: 0.72,
        tandem: true,
        style: 'BUBBLE',
        isSoftwareGl,
      },
      track,
    );
    canopyMesh = cp.canopyMesh;
    pilotGroup = cp.pilotGroup;

    root.add(fuse, nose, cftL, cftR, intL, intR, rw, lw, rs, ls, finL, finR, stripe, stripeR, nozL, nozR);
    addWingtipNavLights(root, [-6.35, 0.14, 1.9], [6.35, 0.14, 1.9], track);
    addUnderwingOrdnance(
      [
        [-2.8, -0.35, 0.5],
        [2.8, -0.35, 0.5],
        [-4.2, -0.32, 1.1],
        [4.2, -0.32, 1.1],
      ],
      false,
    );
    addUnderwingOrdnance(
      [
        [-1.3, -0.58, -0.2],
        [1.3, -0.58, -0.2],
        [-1.3, -0.58, 1.8],
        [1.3, -0.58, 1.8],
      ],
      true,
      1.05,
    );
    gearGroup.add(
      buildGearStrut(0, -0.4, -1.56, -4.5, 0.22, false, track, strutMat, tireMat),
      buildGearStrut(-1.55, -0.35, -1.56, 1.4, 0.3, false, track, strutMat, tireMat),
      buildGearStrut(1.55, -0.35, -1.56, 1.4, 0.3, false, track, strutMat, tireMat),
    );
    leftWingtipLocal.set(-6.35, 0.12, 2.0);
    rightWingtipLocal.set(6.35, 0.12, 2.0);
    muzzleLocal.set(1.05, 0.25, -4.4);
    exhaustLocal.set(0, 0.02, 6.4);
    cockpitEyeLocal.set(0, 1.05, -4.6);
    chaseDistance = 25;
    chaseHeight = 6.0;
  } else if (unitType === 'B21') {
    const wingGeo = createExtrudedAirfoil(
      [
        [0, 7.6],
        [15.8, -2.5],
        [15.8, -4.0],
        [9.8, -1.8],
        [5.2, -4.4],
        [0, -1.4],
      ],
      0.55,
      track,
      0.08,
    );
    const rw = new THREE.Mesh(wingGeo, hullMat);
    const lw = rw.clone();
    lw.scale.x = -1;
    const spine = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 1.05, 6.8)), hullMat);
    spine.position.set(0, 0.65, -2.2);
    const hump = new THREE.Mesh(track(new THREE.SphereGeometry(2.1, 14, 10)), hullMat);
    hump.scale.set(1.1, 0.52, 2.2);
    hump.position.set(0, 0.72, -2.2);
    const inletGeo = track(new THREE.BoxGeometry(1.1, 0.34, 1.8));
    const inL = new THREE.Mesh(inletGeo, darkMetalMat);
    inL.position.set(-2.35, 0.8, -1.8);
    const inR = inL.clone();
    inR.position.x = 2.35;
    const cp = addDetailedCockpitAssembly(
      {
        root,
        center: [0, 0.92, -4.8],
        length: 2.8,
        width: 2.5,
        height: 0.72,
        sideBySide: true,
        style: 'STEALTH',
        goldTint: true,
        isSoftwareGl,
      },
      track,
    );
    canopyMesh = cp.canopyMesh;
    pilotGroup = cp.pilotGroup;
    root.add(rw, lw, spine, hump, inL, inR);
    addWingtipNavLights(root, [-15.7, 0.35, 3.0], [15.7, 0.35, 3.0], track, 0.1);
    gearGroup.add(
      buildGearStrut(0, -0.1, -1.56, -4.2, 0.28, true, track, strutMat, tireMat),
      buildGearStrut(-4.2, -0.1, -1.56, 0.8, 0.36, true, track, strutMat, tireMat),
      buildGearStrut(4.2, -0.1, -1.56, 0.8, 0.36, true, track, strutMat, tireMat),
    );
    leftWingtipLocal.set(-15.8, 0.35, 3.2);
    rightWingtipLocal.set(15.8, 0.35, 3.2);
    muzzleLocal.set(0, -0.4, -7.2);
    exhaustLocal.set(0, 0.5, 2.2);
    cockpitEyeLocal.set(0, 1.35, -5.0);
    chaseDistance = 42;
    chaseHeight = 11.2;
  } else if (unitType === 'B36') {
    const fuse = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.45, 1.35, 24, 16).rotateX(Math.PI / 2)),
      hullMat,
    );
    const nose = new THREE.Mesh(
      track(new THREE.SphereGeometry(1.45, 14, 12)),
      hullMat,
    );
    nose.scale.set(1, 1, 1.9);
    nose.position.z = -12.0;
    const tailCone = new THREE.Mesh(
      track(new THREE.ConeGeometry(1.35, 4.8, 14).rotateX(Math.PI / 2)),
      hullMat,
    );
    tailCone.position.z = 14.2;
    const wingGeo = createExtrudedAirfoil(
      [
        [1.2, 2.8],
        [24.5, -2.6],
        [24.5, -4.2],
        [1.2, -2.4],
      ],
      0.46,
      track,
    );
    const rw = new THREE.Mesh(wingGeo, hullMat);
    rw.position.y = 0.85;
    const lw = rw.clone();
    lw.scale.x = -1;
    const hStab = createExtrudedAirfoil(
      [
        [0.8, 1.4],
        [7.8, -0.6],
        [7.8, -1.8],
        [0.8, -1.4],
      ],
      0.24,
      track,
    );
    const rs = new THREE.Mesh(hStab, hullMat);
    rs.position.set(0, 0.6, 12.2);
    const ls = rs.clone();
    ls.scale.x = -1;
    const finGeo = createExtrudedVerticalFin(
      [
        [-2.8, 0],
        [2.2, 0],
        [2.8, 6.2],
        [0.4, 6.2],
      ],
      0.28,
      track,
    );
    const fin = new THREE.Mesh(finGeo, hullMat);
    fin.position.set(0, 1.0, 12.2);
    const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.7, 3.2)), accentMat);
    stripe.position.set(0, 5.2, 13.0);

    // 6 Rear-facing pusher propellers!
    for (const px of [-12.5, -8.8, -5.2, 5.2, 8.8, 12.5]) {
      const zPos = 1.6 + Math.abs(px) * 0.14;
      const nac = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.45, 0.36, 2.5, 10).rotateX(Math.PI / 2)),
        titaniumMat,
      );
      nac.position.set(px, 0.65, zPos - 0.8);
      const prop = buildPropeller(3, 1.5, track);
      prop.position.set(px, 0.65, zPos + 0.55);
      prop.rotation.y = Math.PI;
      root.add(nac, prop);
      propellers.push(prop);
    }
    // 4 Outer podded jets (2 per wingtip side)
    for (const jx of [-17.8, 17.8]) {
      const pod = new THREE.Mesh(track(new THREE.BoxGeometry(1.3, 0.65, 2.8)), titaniumMat);
      pod.position.set(jx, 0.05, 3.6);
      const pylon = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.75, 1.6)), hullMat);
      pylon.position.set(jx, 0.5, 3.2);
      root.add(pod, pylon);
    }

    const cp = addDetailedCockpitAssembly(
      {
        root,
        center: [0, 1.32, -10.8],
        length: 3.2,
        width: 1.65,
        height: 0.9,
        sideBySide: true,
        style: 'BUBBLE',
        isSoftwareGl,
      },
      track,
    );
    canopyMesh = cp.canopyMesh;
    pilotGroup = cp.pilotGroup;

    root.add(fuse, nose, tailCone, rw, lw, rs, ls, fin, stripe);
    addWingtipNavLights(root, [-24.4, 1.0, 3.6], [24.4, 1.0, 3.6], track, 0.12);
    gearGroup.add(
      buildGearStrut(0, -1.0, -1.56, -9.8, 0.3, true, track, strutMat, tireMat),
      buildGearStrut(-5.2, -0.4, -1.56, 0.8, 0.42, true, track, strutMat, tireMat),
      buildGearStrut(5.2, -0.4, -1.56, 0.8, 0.42, true, track, strutMat, tireMat),
    );
    leftWingtipLocal.set(-24.5, 1.0, 3.8);
    rightWingtipLocal.set(24.5, 1.0, 3.8);
    muzzleLocal.set(0, 0.2, -14.2);
    exhaustLocal.set(0, 0.2, 15.0);
    cockpitEyeLocal.set(0, 1.65, -11.2);
    chaseDistance = 52;
    chaseHeight = 13.5;
  } else if (unitType === 'C17') {
    const fuse = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.75, 1.75, 18.5, 16).rotateX(Math.PI / 2)),
      hullMat,
    );
    const nose = new THREE.Mesh(track(new THREE.SphereGeometry(1.75, 14, 12)), hullMat);
    nose.scale.set(1, 0.92, 1.55);
    nose.position.set(0, -0.1, -9.2);
    const tail = new THREE.Mesh(track(new THREE.ConeGeometry(1.75, 6.2, 16).rotateX(Math.PI / 2)), hullMat);
    tail.position.set(0, 0.35, 12.2);
    const wingGeo = createExtrudedAirfoil(
      [
        [1.2, 2.8],
        [16.2, -4.6],
        [16.2, -6.1],
        [1.2, -1.8],
      ],
      0.38,
      track,
    );
    const rw = new THREE.Mesh(wingGeo, hullMat);
    rw.position.y = 1.48;
    const lw = rw.clone();
    lw.scale.x = -1;
    // Winglets
    const wlGeo = track(new THREE.BoxGeometry(0.14, 1.8, 1.2));
    const wlL = new THREE.Mesh(wlGeo, accentMat);
    wlL.position.set(-16.1, 2.35, 5.2);
    wlL.rotation.z = 0.2;
    const wlR = wlL.clone();
    wlR.position.x = 16.1;
    wlR.rotation.z = -0.2;
    // T-Tail
    const finGeo = createExtrudedVerticalFin(
      [
        [-2.8, 0],
        [1.8, 0],
        [3.4, 5.8],
        [0.4, 5.8],
      ],
      0.32,
      track,
    );
    const fin = new THREE.Mesh(finGeo, hullMat);
    fin.position.set(0, 1.15, 11.4);
    const tStabGeo = createExtrudedAirfoil(
      [
        [0, 1.4],
        [6.4, -1.2],
        [6.4, -2.4],
        [0, -1.2],
      ],
      0.22,
      track,
    );
    const tR = new THREE.Mesh(tStabGeo, hullMat);
    tR.position.set(0, 6.75, 13.0);
    const tL = tR.clone();
    tL.scale.x = -1;
    // 4 high-bypass turbofans
    for (const ex of [-9.4, -5.2, 5.2, 9.4]) {
      const ez = -0.4 + Math.abs(ex) * 0.28;
      const eng = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.68, 0.56, 2.9, 14).rotateX(Math.PI / 2)),
        titaniumMat,
      );
      eng.position.set(ex, 0.32, ez);
      const fan = new THREE.Mesh(track(new THREE.CircleGeometry(0.6, 12)), darkMetalMat);
      fan.position.set(ex, 0.32, ez - 1.46);
      fan.rotation.y = Math.PI;
      const pylon = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 1.0, 1.6)), hullMat);
      pylon.position.set(ex, 0.95, ez + 0.3);
      root.add(eng, fan, pylon);
    }
    const cp = addDetailedCockpitAssembly(
      {
        root,
        center: [0, 0.85, -9.8],
        length: 2.2,
        width: 2.0,
        height: 0.72,
        sideBySide: true,
        style: 'BOMBER_DECK',
        isSoftwareGl,
      },
      track,
    );
    canopyMesh = cp.canopyMesh;
    pilotGroup = cp.pilotGroup;

    root.add(fuse, nose, tail, rw, lw, wlL, wlR, fin, tR, tL);
    addWingtipNavLights(root, [-16.2, 1.65, 5.2], [16.2, 1.65, 5.2], track, 0.12);
    gearGroup.add(
      buildGearStrut(0, -1.0, -1.56, -8.5, 0.28, true, track, strutMat, tireMat),
      buildGearStrut(-2.1, -0.7, -1.56, 1.2, 0.34, true, track, strutMat, tireMat),
      buildGearStrut(2.1, -0.7, -1.56, 1.2, 0.34, true, track, strutMat, tireMat),
    );
    leftWingtipLocal.set(-16.2, 1.65, 5.4);
    rightWingtipLocal.set(16.2, 1.65, 5.4);
    muzzleLocal.set(0, -0.4, -11.5);
    exhaustLocal.set(0, 0.4, 13.0);
    cockpitEyeLocal.set(0, 1.35, -10.0);
    chaseDistance = 42;
    chaseHeight = 11.4;
  } else if (unitType === 'C130') {
    const fuse = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.18, 1.18, 14.2, 14).rotateX(Math.PI / 2)),
      hullMat,
    );
    const nose = new THREE.Mesh(track(new THREE.SphereGeometry(1.16, 12, 10)), hullMat);
    nose.scale.set(1, 0.9, 1.35);
    nose.position.set(0, -0.1, -7.2);
    const tail = new THREE.Mesh(track(new THREE.ConeGeometry(1.18, 4.8, 14).rotateX(Math.PI / 2)), hullMat);
    tail.position.set(0, 0.35, 9.4);
    const wingGeo = createExtrudedAirfoil(
      [
        [1.0, 1.6],
        [12.4, 0.3],
        [12.4, -1.2],
        [1.0, -1.5],
      ],
      0.3,
      track,
    );
    const rw = new THREE.Mesh(wingGeo, hullMat);
    rw.position.y = 1.05;
    const lw = rw.clone();
    lw.scale.x = -1;
    const finGeo = createExtrudedVerticalFin(
      [
        [-2.0, 0],
        [1.6, 0],
        [2.0, 4.2],
        [0.4, 4.2],
      ],
      0.22,
      track,
    );
    const fin = new THREE.Mesh(finGeo, hullMat);
    fin.position.set(0, 0.85, 8.8);
    const hStabGeo = createExtrudedAirfoil(
      [
        [0.5, 0.8],
        [4.8, -0.4],
        [4.8, -1.3],
        [0.5, -0.8],
      ],
      0.16,
      track,
    );
    const rs = new THREE.Mesh(hStabGeo, hullMat);
    rs.position.set(0, 0.65, 9.4);
    const ls = rs.clone();
    ls.scale.x = -1;
    for (const px of [-6.8, -3.6, 3.6, 6.8]) {
      const nac = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.36, 0.32, 2.4, 10).rotateX(Math.PI / 2)),
        hullMat,
      );
      nac.position.set(px, 0.88, -1.2);
      const prop = buildPropeller(6, 1.28, track);
      prop.position.set(px, 0.88, -2.5);
      root.add(nac, prop);
      propellers.push(prop);
    }
    const cp = addDetailedCockpitAssembly(
      {
        root,
        center: [0, 0.62, -7.2],
        length: 1.9,
        width: 1.5,
        height: 0.62,
        sideBySide: true,
        style: 'BOMBER_DECK',
        isSoftwareGl,
      },
      track,
    );
    canopyMesh = cp.canopyMesh;
    pilotGroup = cp.pilotGroup;

    root.add(fuse, nose, tail, rw, lw, fin, rs, ls);
    addWingtipNavLights(root, [-12.4, 1.2, 0.5], [12.4, 1.2, 0.5], track, 0.1);
    gearGroup.add(
      buildGearStrut(0, -0.7, -1.56, -6.4, 0.24, true, track, strutMat, tireMat),
      buildGearStrut(-1.6, -0.5, -1.56, 0.8, 0.3, true, track, strutMat, tireMat),
      buildGearStrut(1.6, -0.5, -1.56, 0.8, 0.3, true, track, strutMat, tireMat),
    );
    leftWingtipLocal.set(-12.4, 1.2, 0.6);
    rightWingtipLocal.set(12.4, 1.2, 0.6);
    muzzleLocal.set(-1.3, 0.1, -3.5);
    exhaustLocal.set(0, 0.2, 10.5);
    cockpitEyeLocal.set(0, 1.05, -7.4);
    chaseDistance = 36;
    chaseHeight = 9.4;
  } else if (unitType === 'P51') {
    const fuse = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.46, 0.58, 7.6, 12).rotateX(Math.PI / 2)),
      hullMat,
    );
    const nose = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.48, 2.2, 12).rotateX(-Math.PI / 2)),
      accentMat,
    );
    nose.position.z = -4.9;
    const scoop = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.42, 2.2)), hullMat);
    scoop.position.set(0, -0.58, 0.6);
    const wingGeo = createExtrudedAirfoil(
      [
        [0.45, 1.1],
        [4.95, 0.15],
        [4.95, -0.85],
        [0.45, -1.35],
      ],
      0.14,
      track,
    );
    const rw = new THREE.Mesh(wingGeo, hullMat);
    rw.position.y = -0.22;
    const lw = rw.clone();
    lw.scale.x = -1;
    const hStabGeo = createExtrudedAirfoil(
      [
        [0.2, 0.55],
        [1.95, 0.0],
        [1.95, -0.6],
        [0.2, -0.6],
      ],
      0.08,
      track,
    );
    const rs = new THREE.Mesh(hStabGeo, hullMat);
    rs.position.set(0, 0.1, 3.2);
    const ls = rs.clone();
    ls.scale.x = -1;
    const finGeo = createExtrudedVerticalFin(
      [
        [-0.8, 0],
        [0.7, 0],
        [0.95, 1.65],
        [0.0, 1.65],
      ],
      0.1,
      track,
    );
    const fin = new THREE.Mesh(finGeo, hullMat);
    fin.position.set(0, 0.25, 3.1);
    const prop = buildPropeller(4, 1.48, track, team === 'BLUE' ? 0x2563eb : 0xdc2626);
    prop.position.set(0, 0, -5.95);
    propellers.push(prop);
    const cp = addDetailedCockpitAssembly(
      {
        root,
        center: [0, 0.52, -0.35],
        length: 2.0,
        width: 0.68,
        height: 0.58,
        style: 'BUBBLE',
        isSoftwareGl,
      },
      track,
    );
    canopyMesh = cp.canopyMesh;
    pilotGroup = cp.pilotGroup;

    root.add(fuse, nose, scoop, rw, lw, rs, ls, fin, prop);
    addWingtipNavLights(root, [-4.95, -0.15, 0.3], [4.95, -0.15, 0.3], track, 0.06);
    addUnderwingOrdnance(
      [
        [-2.2, -0.45, -0.1],
        [2.2, -0.45, -0.1],
      ],
      true,
      0.75,
    );
    gearGroup.add(
      buildGearStrut(-1.45, -0.25, -1.56, -0.6, 0.24, false, track, strutMat, tireMat),
      buildGearStrut(1.45, -0.25, -1.56, -0.6, 0.24, false, track, strutMat, tireMat),
      buildGearStrut(0, -0.35, -1.1, 3.1, 0.12, false, track, strutMat, tireMat),
    );
    leftWingtipLocal.set(-4.95, -0.15, 0.3);
    rightWingtipLocal.set(4.95, -0.15, 0.3);
    muzzleLocal.set(1.6, -0.18, -1.2);
    exhaustLocal.set(0, 0, 3.8);
    cockpitEyeLocal.set(0, 0.85, -0.6);
    chaseDistance = 19;
    chaseHeight = 4.6;
  } else if (unitType === 'V22') {
    const fuse = new THREE.Mesh(track(new THREE.BoxGeometry(1.9, 1.65, 10.6)), hullMat);
    const nose = new THREE.Mesh(track(new THREE.SphereGeometry(0.95, 12, 10)), hullMat);
    nose.scale.set(1.0, 0.85, 1.45);
    nose.position.set(0, -0.15, -5.4);
    const tail = new THREE.Mesh(track(new THREE.ConeGeometry(1.05, 4.2, 12).rotateX(Math.PI / 2)), hullMat);
    tail.position.set(0, 0.25, 7.2);
    const wing = new THREE.Mesh(track(new THREE.BoxGeometry(11.6, 0.36, 1.85)), hullMat);
    wing.position.set(0, 0.95, -0.4);
    const hTail = new THREE.Mesh(track(new THREE.BoxGeometry(4.8, 0.18, 1.15)), hullMat);
    hTail.position.set(0, 0.45, 7.8);
    const finGeo = createExtrudedVerticalFin(
      [
        [-1.0, 0],
        [0.9, 0],
        [1.1, 2.6],
        [-0.2, 2.6],
      ],
      0.16,
      track,
    );
    const finL = new THREE.Mesh(finGeo, hullMat);
    finL.position.set(-2.35, 0.45, 7.8);
    const finR = finL.clone();
    finR.position.x = 2.35;

    // Twin tiltrotor wingtip nacelles
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 5.85, 0.95, -0.4);
      const pod = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.55, 0.48, 3.6, 12).rotateX(Math.PI / 2)),
        titaniumMat,
      );
      pod.position.z = 0.2;
      const prop = buildPropeller(3, 3.45, track);
      prop.position.z = -1.7;
      pivot.add(pod, prop);
      root.add(pivot);
      tiltNacelles.push(pivot);
      propellers.push(prop);
    }

    const cp = addDetailedCockpitAssembly(
      {
        root,
        center: [0, 0.42, -5.2],
        length: 1.8,
        width: 1.65,
        height: 0.65,
        sideBySide: true,
        style: 'BOMBER_DECK',
        isSoftwareGl,
      },
      track,
    );
    canopyMesh = cp.canopyMesh;
    pilotGroup = cp.pilotGroup;

    root.add(fuse, nose, tail, wing, hTail, finL, finR);
    addWingtipNavLights(root, [-6.0, 1.0, -0.4], [6.0, 1.0, -0.4], track, 0.09);
    gearGroup.add(
      buildGearStrut(0, -0.65, -1.56, -4.6, 0.22, true, track, strutMat, tireMat),
      buildGearStrut(-1.45, -0.65, -1.56, 1.6, 0.26, true, track, strutMat, tireMat),
      buildGearStrut(1.45, -0.65, -1.56, 1.6, 0.26, true, track, strutMat, tireMat),
    );
    leftWingtipLocal.set(-6.0, 1.0, -0.4);
    rightWingtipLocal.set(6.0, 1.0, -0.4);
    muzzleLocal.set(0, -0.95, -2.5);
    exhaustLocal.set(0, 0.3, 8.2);
    cockpitEyeLocal.set(0, 0.9, -5.5);
    chaseDistance = 28;
    chaseHeight = 7.4;
  } else if (unitType === 'AH64') {
    const fuse = new THREE.Mesh(track(new THREE.BoxGeometry(1.18, 1.38, 6.2)), hullMat);
    const noseTurret = new THREE.Mesh(track(new THREE.BoxGeometry(0.82, 0.68, 1.15)), darkMetalMat);
    noseTurret.position.set(0, -0.22, -3.55);
    const gunBarrel = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.05, 0.05, 1.45, 8).rotateX(Math.PI / 2)),
      darkMetalMat,
    );
    gunBarrel.position.set(0, -0.82, -3.1);
    const boom = new THREE.Mesh(track(new THREE.BoxGeometry(0.54, 0.62, 6.2)), hullMat);
    boom.position.set(0, 0.28, 5.8);
    const finGeo = createExtrudedVerticalFin(
      [
        [-0.7, 0],
        [0.6, 0],
        [0.95, 2.1],
        [0.15, 2.1],
      ],
      0.16,
      track,
    );
    const fin = new THREE.Mesh(finGeo, hullMat);
    fin.position.set(0, 0.45, 8.5);
    const hStab = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 0.1, 0.72)), hullMat);
    hStab.position.set(0, 0.25, 8.2);
    const stubWing = new THREE.Mesh(track(new THREE.BoxGeometry(5.2, 0.22, 1.05)), hullMat);
    stubWing.position.set(0, -0.1, -0.2);
    // Twin side engine pods
    const engGeo = track(new THREE.CylinderGeometry(0.36, 0.32, 2.8, 10).rotateX(Math.PI / 2));
    const eL = new THREE.Mesh(engGeo, titaniumMat);
    eL.position.set(-0.92, 0.48, 0.1);
    const eR = eL.clone();
    eR.position.x = 0.92;
    // Mast + Longbow radar dome
    const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.2, 0.95, 10)), darkMetalMat);
    mast.position.set(0, 1.15, -0.2);
    const radome = new THREE.Mesh(track(new THREE.CylinderGeometry(0.75, 0.75, 0.38, 14)), darkMetalMat);
    radome.position.set(0, 1.82, -0.2);
    // Main rotor
    mainRotor = new THREE.Group();
    mainRotor.position.set(0, 1.56, -0.2);
    const mBladeGeo = track(new THREE.BoxGeometry(10.8, 0.04, 0.34));
    const mBladeMat = track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 }));
    const b1 = new THREE.Mesh(mBladeGeo, mBladeMat);
    const b2 = new THREE.Mesh(mBladeGeo, mBladeMat);
    b2.rotation.y = Math.PI / 2;
    mainRotor.add(b1, b2);
    // Tail rotor
    tailRotor = new THREE.Group();
    tailRotor.position.set(0.3, 1.85, 9.0);
    const tBladeGeo = track(new THREE.BoxGeometry(0.04, 2.1, 0.16));
    const tb1 = new THREE.Mesh(tBladeGeo, mBladeMat);
    const tb2 = new THREE.Mesh(tBladeGeo, mBladeMat);
    tb2.rotation.x = Math.PI / 2;
    tailRotor.add(tb1, tb2);

    const cp = addDetailedCockpitAssembly(
      {
        root,
        center: [0, 0.58, -1.65],
        length: 2.8,
        width: 0.88,
        height: 0.65,
        tandem: true,
        style: 'FRAMED',
        isSoftwareGl,
      },
      track,
    );
    canopyMesh = cp.canopyMesh;
    pilotGroup = cp.pilotGroup;

    root.add(fuse, noseTurret, gunBarrel, boom, fin, hStab, stubWing, eL, eR, mast, radome, mainRotor, tailRotor);
    addUnderwingOrdnance(
      [
        [-1.8, -0.45, -0.2],
        [1.8, -0.45, -0.2],
        [-2.5, -0.45, -0.2],
        [2.5, -0.45, -0.2],
      ],
      true,
      0.85,
    );
    gearGroup.add(
      buildGearStrut(-1.15, -0.5, -1.56, -0.8, 0.24, false, track, strutMat, tireMat),
      buildGearStrut(1.15, -0.5, -1.56, -0.8, 0.24, false, track, strutMat, tireMat),
      buildGearStrut(0, -0.1, -1.15, 8.2, 0.14, false, track, strutMat, tireMat),
    );
    leftWingtipLocal.set(-2.6, -0.1, 0);
    rightWingtipLocal.set(2.6, -0.1, 0);
    muzzleLocal.set(0, -0.82, -3.8);
    exhaustLocal.set(0, 0.45, 2.2);
    cockpitEyeLocal.set(0, 0.82, -2.0);
    chaseDistance = 21;
    chaseHeight = 5.4;
  } else if (unitType === 'SU25') {
    const fuse = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.68, 0.62, 10.6, 12).rotateX(Math.PI / 2)),
      hullMat,
    );
    const nose = new THREE.Mesh(track(new THREE.ConeGeometry(0.68, 2.6, 12).rotateX(-Math.PI / 2)), hullMat);
    nose.position.z = -6.6;
    const wingGeo = createExtrudedAirfoil(
      [
        [0.7, 1.3],
        [7.1, -0.6],
        [7.1, -1.5],
        [0.7, -1.4],
      ],
      0.2,
      track,
    );
    const rw = new THREE.Mesh(wingGeo, hullMat);
    rw.position.y = 0.25;
    const lw = rw.clone();
    lw.scale.x = -1;
    const hStab = createExtrudedAirfoil(
      [
        [0.3, 0.7],
        [2.9, -0.4],
        [2.9, -1.1],
        [0.3, -0.9],
      ],
      0.12,
      track,
    );
    const rs = new THREE.Mesh(hStab, hullMat);
    rs.position.set(0, 0.25, 4.6);
    const ls = rs.clone();
    ls.scale.x = -1;
    const finGeo = createExtrudedVerticalFin(
      [
        [-1.3, 0],
        [1.1, 0],
        [1.6, 2.4],
        [0.3, 2.4],
      ],
      0.16,
      track,
    );
    const fin = new THREE.Mesh(finGeo, hullMat);
    fin.position.set(0, 0.52, 4.4);
    const engGeo = track(new THREE.CylinderGeometry(0.42, 0.36, 4.8, 12).rotateX(Math.PI / 2));
    const eL = new THREE.Mesh(engGeo, titaniumMat);
    eL.position.set(-0.92, -0.05, 1.1);
    const eR = eL.clone();
    eR.position.x = 0.92;
    const podGeo = track(new THREE.CylinderGeometry(0.18, 0.18, 2.2, 8).rotateX(Math.PI / 2));
    const pL = new THREE.Mesh(podGeo, darkMetalMat);
    pL.position.set(-7.1, 0.28, 1.0);
    const pR = pL.clone();
    pR.position.x = 7.1;

    const cp = addDetailedCockpitAssembly(
      {
        root,
        center: [0, 0.75, -3.5],
        length: 2.3,
        width: 0.78,
        height: 0.62,
        style: 'FRAMED',
        isSoftwareGl,
      },
      track,
    );
    canopyMesh = cp.canopyMesh;
    pilotGroup = cp.pilotGroup;

    root.add(fuse, nose, rw, lw, rs, ls, fin, eL, eR, pL, pR);
    addWingtipNavLights(root, [-7.1, 0.32, 1.0], [7.1, 0.32, 1.0], track);
    addUnderwingOrdnance(
      [
        [-2.8, -0.15, 0.4],
        [2.8, -0.15, 0.4],
        [-4.5, -0.15, 0.7],
        [4.5, -0.15, 0.7],
      ],
      true,
      0.95,
    );
    addUnderwingOrdnance(
      [
        [-5.8, -0.1, 0.9],
        [5.8, -0.1, 0.9],
      ],
      false,
    );
    gearGroup.add(
      buildGearStrut(0, -0.5, -1.56, -4.1, 0.22, false, track, strutMat, tireMat),
      buildGearStrut(-1.45, -0.35, -1.56, 0.9, 0.28, false, track, strutMat, tireMat),
      buildGearStrut(1.45, -0.35, -1.56, 0.9, 0.28, false, track, strutMat, tireMat),
    );
    leftWingtipLocal.set(-7.1, 0.32, 1.0);
    rightWingtipLocal.set(7.1, 0.32, 1.0);
    muzzleLocal.set(-0.35, -0.45, -5.6);
    exhaustLocal.set(0, -0.05, 3.8);
    cockpitEyeLocal.set(0, 1.05, -3.7);
    chaseDistance = 22;
    chaseHeight = 5.4;
  } else if (unitType === 'MIG21') {
    const fuse = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.62, 0.52, 11.4, 14).rotateX(Math.PI / 2)),
      hullMat,
    );
    const shockCone = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.32, 1.4, 12).rotateX(-Math.PI / 2)),
      accentMat,
    );
    shockCone.position.z = -6.2;
    const intakeLip = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.56, 0.08, 8, 16)),
      darkMetalMat,
    );
    intakeLip.position.z = -5.7;
    const wingGeo = createExtrudedAirfoil(
      [
        [0.5, 2.2],
        [4.1, -2.0],
        [4.1, -2.9],
        [0.5, -2.9],
      ],
      0.12,
      track,
    );
    const rw = new THREE.Mesh(wingGeo, hullMat);
    rw.position.y = -0.02;
    const lw = rw.clone();
    lw.scale.x = -1;
    const hStab = createExtrudedAirfoil(
      [
        [0.4, 0.9],
        [2.2, -0.8],
        [2.2, -1.4],
        [0.4, -1.3],
      ],
      0.08,
      track,
    );
    const rs = new THREE.Mesh(hStab, hullMat);
    rs.position.set(0, -0.08, 4.9);
    const ls = rs.clone();
    ls.scale.x = -1;
    const finGeo = createExtrudedVerticalFin(
      [
        [-1.6, 0],
        [1.1, 0],
        [1.8, 2.55],
        [0.3, 2.55],
      ],
      0.14,
      track,
    );
    const fin = new THREE.Mesh(finGeo, hullMat);
    fin.position.set(0, 0.45, 4.4);
    const spine = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.38, 6.2)), hullMat);
    spine.position.set(0, 0.62, 0.6);
    const noz = createFeatheredNozzleGroup(0.46, 1.0, track, darkMetalMat, titaniumMat);
    noz.position.set(0, 0, 5.75);
    addBurnerPair(0, 0, 6.2, 0.42, 4.4);
    const cp = addDetailedCockpitAssembly(
      {
        root,
        center: [0, 0.68, -2.75],
        length: 2.3,
        width: 0.72,
        height: 0.56,
        style: 'BUBBLE',
        isSoftwareGl,
      },
      track,
    );
    canopyMesh = cp.canopyMesh;
    pilotGroup = cp.pilotGroup;

    root.add(fuse, shockCone, intakeLip, rw, lw, rs, ls, fin, spine, noz);
    addWingtipNavLights(root, [-4.1, 0.05, 2.4], [4.1, 0.05, 2.4], track);
    addUnderwingOrdnance(
      [
        [-2.1, -0.25, 1.1],
        [2.1, -0.25, 1.1],
        [-3.2, -0.25, 1.8],
        [3.2, -0.25, 1.8],
      ],
      false,
      0.9,
    );
    gearGroup.add(
      buildGearStrut(0, -0.45, -1.56, -3.4, 0.2, false, track, strutMat, tireMat),
      buildGearStrut(-1.4, -0.3, -1.56, 1.2, 0.25, false, track, strutMat, tireMat),
      buildGearStrut(1.4, -0.3, -1.56, 1.2, 0.25, false, track, strutMat, tireMat),
    );
    leftWingtipLocal.set(-4.1, 0.05, 2.4);
    rightWingtipLocal.set(4.1, 0.05, 2.4);
    muzzleLocal.set(0, -0.48, -3.6);
    exhaustLocal.set(0, 0, 6.2);
    cockpitEyeLocal.set(0, 0.96, -3.0);
    chaseDistance = 20;
    chaseHeight = 4.9;
  } else {
    // MQ9 Reaper UCAV
    const fuse = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.42, 0.34, 8.8, 12).rotateX(Math.PI / 2)),
      hullMat,
    );
    const dome = new THREE.Mesh(track(new THREE.SphereGeometry(0.62, 12, 10)), hullMat);
    dome.scale.set(0.95, 0.65, 2.2);
    dome.position.set(0, 0.28, -3.8);
    const sensorBall = new THREE.Mesh(track(new THREE.SphereGeometry(0.24, 10, 10)), darkMetalMat);
    sensorBall.position.set(0, -0.48, -3.6);
    const wingGeo = createExtrudedAirfoil(
      [
        [0.4, 0.8],
        [9.8, -0.25],
        [9.8, -0.82],
        [0.4, -0.6],
      ],
      0.14,
      track,
    );
    const rw = new THREE.Mesh(wingGeo, hullMat);
    rw.position.y = 0.06;
    const lw = rw.clone();
    lw.scale.x = -1;
    // Distinctive V-tail
    const vGeo = track(new THREE.BoxGeometry(0.1, 2.35, 0.85));
    const vL = new THREE.Mesh(vGeo, hullMat);
    vL.position.set(-0.95, 0.82, 4.1);
    vL.rotation.z = 0.65;
    const vR = vL.clone();
    vR.position.x = 0.95;
    vR.rotation.z = -0.65;
    const prop = buildPropeller(3, 1.15, track);
    prop.position.set(0, 0, 4.6);
    prop.rotation.y = Math.PI;
    propellers.push(prop);
    root.add(fuse, dome, sensorBall, rw, lw, vL, vR, prop);
    addWingtipNavLights(root, [-9.8, 0.12, 0.5], [9.8, 0.12, 0.5], track, 0.06);
    addUnderwingOrdnance(
      [
        [-2.2, -0.25, 0.1],
        [2.2, -0.25, 0.1],
        [-3.6, -0.25, 0.3],
        [3.6, -0.25, 0.3],
      ],
      true,
      0.72,
    );
    gearGroup.add(
      buildGearStrut(0, -0.35, -1.56, -3.1, 0.16, false, track, strutMat, tireMat),
      buildGearStrut(-1.1, -0.2, -1.56, 1.2, 0.18, false, track, strutMat, tireMat),
      buildGearStrut(1.1, -0.2, -1.56, 1.2, 0.18, false, track, strutMat, tireMat),
    );
    leftWingtipLocal.set(-9.8, 0.12, 0.5);
    rightWingtipLocal.set(9.8, 0.12, 0.5);
    muzzleLocal.set(0, -0.42, -4.8);
    exhaustLocal.set(0, 0, 4.8);
    cockpitEyeLocal.set(0, 0.25, -4.8);
    chaseDistance = 24;
    chaseHeight = 5.8;
  }

  root.add(gearGroup);

  return {
    unitType,
    root,
    propellers,
    mainRotor,
    tailRotor,
    tiltNacelles,
    afterburnerCones,
    afterburnerCores,
    canopyMesh,
    pilotGroup,
    gearGroup,
    ordnanceMeshes,
    bombMeshes,
    leftWingtipLocal,
    rightWingtipLocal,
    muzzleLocal,
    exhaustLocal,
    cockpitEyeLocal,
    chaseDistance,
    chaseHeight,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function updateNewFleetRigAnimation(
  rig: NewFleetRig,
  throttle: number,
  afterburner: boolean,
  missilesRemaining: number,
  bombsRemaining: number,
  time: number,
  isCockpitView: boolean,
  gearAmount: number,
  vtolHover: boolean,
): void {
  const abCapable = isAfterburnerCapableUnit(rig.unitType);
  const abActive = abCapable && afterburner && throttle > 0.72;
  for (let i = 0; i < rig.afterburnerCones.length; i++) {
    const outer = rig.afterburnerCones[i];
    const core = rig.afterburnerCores[i];
    outer.visible = abActive;
    core.visible = abActive;
    if (abActive) {
      const flicker = 0.88 + Math.sin(time * 42 + i) * 0.16;
      outer.scale.set(1, 1, flicker * (0.85 + throttle * 0.4));
      core.scale.set(1, 1, flicker * 0.9);
    }
  }

  const propSpin = 18 + throttle * 46;
  for (const prop of rig.propellers) {
    prop.rotation.z = time * propSpin;
  }
  if (rig.mainRotor) {
    rig.mainRotor.rotation.y = time * (22 + throttle * 16);
  }
  if (rig.tailRotor) {
    rig.tailRotor.rotation.x = time * (32 + throttle * 20);
  }
  if (rig.tiltNacelles.length > 0) {
    const targetRot = vtolHover ? Math.PI * 0.48 : 0;
    for (const nac of rig.tiltNacelles) {
      nac.rotation.x += (targetRot - nac.rotation.x) * 0.12;
    }
  }

  rig.gearGroup.visible = gearAmount > 0.08;
  rig.gearGroup.scale.y = Math.max(0.05, gearAmount);
  rig.canopyMesh.visible = !isCockpitView;
  rig.pilotGroup.visible = !isCockpitView;

  rig.ordnanceMeshes.forEach((m, i) => {
    m.visible = i < missilesRemaining;
  });
  rig.bombMeshes.forEach((b, i) => {
    b.visible = i < bombsRemaining;
  });
}
