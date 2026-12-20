import * as THREE from 'three';
import { isAfterburnerCapableUnit, type TeamId, type UnitType } from '../shared/protocol';
import {
  addDetailedCockpitAssembly,
  addWingtipNavLights,
  createCompressorFanTexture,
  createDetailedBombMesh,
  createDetailedLiveryTexture,
  createDetailedMissileMesh,
  createExtrudedAirfoil,
  createExtrudedVerticalFin,
  createFeatheredNozzleGroup,
} from './aircraftPartHelpers';

export type ExpandedAircraftType =
  | 'F35'
  | 'J20'
  | 'B2'
  | 'B1B'
  | 'TU160'
  | 'AC130'
  | 'F4E'
  | 'SR71';

export function isExpandedAircraftType(unitType: UnitType): unitType is ExpandedAircraftType {
  return (
    unitType === 'F35' ||
    unitType === 'J20' ||
    unitType === 'B2' ||
    unitType === 'B1B' ||
    unitType === 'TU160' ||
    unitType === 'AC130' ||
    unitType === 'F4E' ||
    unitType === 'SR71'
  );
}

export interface ExpandedAircraftRig {
  unitType: ExpandedAircraftType;
  root: THREE.Group;
  leftFlaperon?: THREE.Mesh;
  rightFlaperon?: THREE.Mesh;
  leftStab?: THREE.Mesh;
  rightStab?: THREE.Mesh;
  rudders: THREE.Mesh[];
  canards: THREE.Mesh[];
  propellers: THREE.Group[];
  leftWingPivot?: THREE.Group;
  rightWingPivot?: THREE.Group;
  swingTipBaseLocal?: THREE.Vector3;
  afterburnerCones: THREE.Mesh[];
  afterburnerCores: THREE.Mesh[];
  canopyMesh: THREE.Mesh;
  pilotGroup: THREE.Group;
  gearGroup: THREE.Group;
  noseGearPivot: THREE.Group;
  leftMainGearPivot: THREE.Group;
  rightMainGearPivot: THREE.Group;
  ordnanceMeshes: THREE.Group[];
  bombMeshes: THREE.Group[];
  leftWingtipLocal: THREE.Vector3;
  rightWingtipLocal: THREE.Vector3;
  muzzleLocal: THREE.Vector3;
  exhaustLocal: THREE.Vector3;
  cockpitEyeLocal: THREE.Vector3;
  dispose: () => void;
}

export function createExpandedAircraftModel(
  unitType: ExpandedAircraftType,
  team: TeamId,
  isSoftwareGl: boolean,
  maxAnisotropy: number,
): ExpandedAircraftRig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const accentHex = team === 'BLUE' ? '#2563eb' : '#dc2626';

  let hullHex = '#6c7785';
  let camoHex = '#535e6b';
  let liveryStyle: 'SPLINTER' | 'CAMO' | 'TACTICAL' | 'AIRLIFTER' = 'TACTICAL';
  if (unitType === 'F35') {
    hullHex = team === 'BLUE' ? '#515a66' : '#635357';
    camoHex = '#3e4650';
  } else if (unitType === 'J20') {
    hullHex = team === 'BLUE' ? '#495360' : '#4a515a';
    camoHex = '#353e48';
    liveryStyle = 'SPLINTER';
  } else if (unitType === 'B2') {
    hullHex = '#232830';
    camoHex = '#191d24';
  } else if (unitType === 'B1B') {
    hullHex = team === 'BLUE' ? '#47505c' : '#575054';
    camoHex = '#363e47';
  } else if (unitType === 'TU160') {
    hullHex = '#eef2f6';
    camoHex = '#dce4ec';
    liveryStyle = 'AIRLIFTER';
  } else if (unitType === 'AC130') {
    hullHex = team === 'BLUE' ? '#5b6672' : '#665b5b';
    camoHex = '#48525d';
    liveryStyle = 'AIRLIFTER';
  } else if (unitType === 'F4E') {
    hullHex = team === 'BLUE' ? '#7b8794' : '#85706d';
    camoHex = '#526256';
    liveryStyle = 'CAMO';
  } else if (unitType === 'SR71') {
    hullHex = '#14171d';
    camoHex = '#0e1116';
  }

  const hullTex = createDetailedLiveryTexture(
    {
      baseHex: hullHex,
      camoHex,
      stripeHex: accentHex,
      style: liveryStyle,
      maxAnisotropy,
    },
    track,
  );

  const hullMat = track(
    new THREE.MeshStandardMaterial({
      map: hullTex,
      roughness: unitType === 'B2' || unitType === 'SR71' ? 0.62 : unitType === 'TU160' ? 0.34 : 0.44,
      metalness: unitType === 'SR71' ? 0.42 : unitType === 'B2' ? 0.22 : 0.38,
    }),
  );

  const darkMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e252e, roughness: 0.48, metalness: 0.62 }),
  );
  const steelMat = track(
    new THREE.MeshStandardMaterial({ color: 0x8794a3, roughness: 0.34, metalness: 0.8 }),
  );
  const intakeInnerMat = track(
    new THREE.MeshStandardMaterial({ color: 0x090d12, roughness: 0.9, metalness: 0.1 }),
  );
  const fanTex = createCompressorFanTexture(track);
  const fanMat = track(
    new THREE.MeshStandardMaterial({ map: fanTex, roughness: 0.36, metalness: 0.78 }),
  );
  const eotsMat = track(
    new THREE.MeshStandardMaterial({ color: 0xd9a84e, roughness: 0.12, metalness: 0.65 }),
  );
  const abMat = track(
    new THREE.MeshBasicMaterial({
      color: unitType === 'SR71' ? 0x818cf8 : 0xff7b24,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const abCoreMat = track(
    new THREE.MeshBasicMaterial({
      color: unitType === 'SR71' ? 0xc4b5fd : 0xcfefff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  const shadowMeshes: THREE.Mesh[] = [];
  const rudders: THREE.Mesh[] = [];
  const canards: THREE.Mesh[] = [];
  const propellers: THREE.Group[] = [];
  const afterburnerCones: THREE.Mesh[] = [];
  const afterburnerCores: THREE.Mesh[] = [];
  const ordnanceMeshes: THREE.Group[] = [];
  const bombMeshes: THREE.Group[] = [];

  let leftFlaperon: THREE.Mesh | undefined;
  let rightFlaperon: THREE.Mesh | undefined;
  let leftStab: THREE.Mesh | undefined;
  let rightStab: THREE.Mesh | undefined;
  let leftWingPivot: THREE.Group | undefined;
  let rightWingPivot: THREE.Group | undefined;

  let leftWingtipLocal = new THREE.Vector3(-5.6, 0, 2.0);
  let rightWingtipLocal = new THREE.Vector3(5.6, 0, 2.0);
  let muzzleLocal = new THREE.Vector3(0.45, -0.1, -6.2);
  let exhaustLocal = new THREE.Vector3(0, 0, 6.8);
  let cockpitEyeLocal = new THREE.Vector3(0, 1.08, -4.1);
  let canopyPos = new THREE.Vector3(0, 0.72, -3.5);
  let canopyScale = new THREE.Vector3(0.46, 0.42, 1.8);
  let gearSpec: {
    noseY: number;
    noseZ: number;
    noseStrutLen: number;
    mainX: number;
    mainY: number;
    mainZ: number;
    mainStrutLen: number;
    wheelRadius: number;
    dualNose?: boolean;
    bogieMain?: boolean;
  } = {
    noseY: -0.38,
    noseZ: -4.6,
    noseStrutLen: 1.05,
    mainX: 1.55,
    mainY: -0.1,
    mainZ: 1.3,
    mainStrutLen: 1.28,
    wheelRadius: 0.3,
  };

  const addBurnerPair = (xPos: number, yPos: number, zPos: number, radius: number) => {
    const noz = createFeatheredNozzleGroup(radius, radius * 1.16, track, darkMat, steelMat);
    noz.position.set(xPos, yPos, zPos);
    root.add(noz);

    const flameGeo = track(new THREE.ConeGeometry(radius * 0.76, radius * 6.8, 12, 1, true));
    flameGeo.rotateX(Math.PI / 2);
    flameGeo.translate(0, 0, radius * 3.4);
    const cone = new THREE.Mesh(flameGeo, abMat);
    cone.position.set(xPos, yPos, zPos + 0.55);
    cone.visible = false;
    root.add(cone);
    afterburnerCones.push(cone);

    const coreGeo = track(new THREE.ConeGeometry(radius * 0.42, radius * 3.8, 10));
    coreGeo.rotateX(Math.PI / 2);
    coreGeo.translate(0, 0, radius * 1.9);
    const core = new THREE.Mesh(coreGeo, abCoreMat);
    core.position.set(xPos, yPos, zPos + 0.55);
    core.visible = false;
    root.add(core);
    afterburnerCores.push(core);
  };

  if (unitType === 'F35') {
    // F-35A Lightning II: chined stealth body, DSI side intakes, thick blended wing, twin canted tails, single large nozzle
    const fuseGeo = track(new THREE.CylinderGeometry(0.66, 0.74, 10.6, 12).rotateX(Math.PI / 2));
    const fuse = new THREE.Mesh(fuseGeo, hullMat);
    fuse.scale.set(1.36, 0.76, 1.0);
    shadowMeshes.push(fuse);

    const noseGeo = track(new THREE.ConeGeometry(0.64, 3.8, 8).rotateX(-Math.PI / 2));
    const nose = new THREE.Mesh(noseGeo, hullMat);
    nose.scale.set(1.22, 0.68, 1.0);
    nose.position.set(0, -0.02, -7.1);

    const spineGeo = track(new THREE.BoxGeometry(0.95, 0.52, 8.6));
    const spine = new THREE.Mesh(spineGeo, hullMat);
    spine.position.set(0, 0.44, -0.2);

    // EOTS Electro-Optical Targeting chin prism
    const eots = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.24, 0)), eotsMat);
    eots.position.set(0, -0.44, -5.6);

    // Side DSI air intakes
    for (const side of [-1, 1]) {
      const intake = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.66, 6.2)), hullMat);
      intake.position.set(side * 1.02, -0.04, -0.8);
      const lip = new THREE.Mesh(track(new THREE.BoxGeometry(0.54, 0.5, 0.25)), intakeInnerMat);
      lip.position.set(side * 1.02, -0.04, -3.95);
      root.add(intake, lip);
    }

    // Thick stealth trapezoidal wings
    const wGeo = createExtrudedAirfoil(
      [
        [0.85, 2.3],
        [5.35, -0.4],
        [5.35, -1.65],
        [0.95, -2.55],
      ],
      0.17,
      track,
    );
    const rw = new THREE.Mesh(wGeo, hullMat);
    const lw = rw.clone();
    lw.scale.x = -1;
    shadowMeshes.push(rw, lw);

    // All-moving horizontal stabilators
    const stGeo = createExtrudedAirfoil(
      [
        [0.65, 0.75],
        [2.9, -0.45],
        [2.9, -1.25],
        [0.7, -1.15],
      ],
      0.1,
      track,
    );
    rightStab = new THREE.Mesh(stGeo, hullMat);
    rightStab.position.set(0, -0.04, 4.75);
    leftStab = rightStab.clone();
    leftStab.scale.x = -1;

    // Outward-canted twin tails
    const finGeo = createExtrudedVerticalFin(
      [
        [0, 0],
        [1.75, 0],
        [2.55, 2.25],
        [1.6, 2.25],
      ],
      0.1,
      track,
    );
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(finGeo, hullMat);
      fin.position.set(side * 0.85, 0.34, 3.6);
      fin.rotation.z = -side * 0.28;
      root.add(fin);
      rudders.push(fin);
    }

    const flpGeo = track(new THREE.BoxGeometry(2.6, 0.08, 0.55));
    rightFlaperon = new THREE.Mesh(flpGeo, darkMat);
    rightFlaperon.position.set(3.2, -0.03, 2.2);
    leftFlaperon = rightFlaperon.clone();
    leftFlaperon.position.x = -3.2;

    addBurnerPair(0, 0, 5.2, 0.58);
    root.add(fuse, nose, spine, eots, rw, lw, rightStab, leftStab, rightFlaperon, leftFlaperon);

    leftWingtipLocal = new THREE.Vector3(-5.35, 0, 0.9);
    rightWingtipLocal = new THREE.Vector3(5.35, 0, 0.9);
    muzzleLocal = new THREE.Vector3(-0.78, 0.16, -4.1);
    exhaustLocal = new THREE.Vector3(0, 0, 6.2);
    canopyPos = new THREE.Vector3(0, 0.52, -4.2);
    canopyScale = new THREE.Vector3(0.4, 0.28, 1.4);
    cockpitEyeLocal = new THREE.Vector3(0, 0.9, -4.2);
    gearSpec = {
      noseY: -0.36,
      noseZ: -4.55,
      noseStrutLen: 1.05,
      mainX: 1.48,
      mainY: -0.06,
      mainZ: 1.35,
      mainStrutLen: 1.28,
      wheelRadius: 0.3,
    };

    for (const x of [-2.4, 2.4, -3.5, 3.5]) {
      const m = createDetailedMissileMesh(x < 0, team, track);
      m.position.set(x, -0.22, 0.5);
      root.add(m);
      ordnanceMeshes.push(m);
    }
    for (const x of [-1.45, 1.45]) {
      const b = createDetailedBombMesh('GBU', team, track);
      b.position.set(x, -0.3, 0.4);
      root.add(b);
      bombMeshes.push(b);
    }
  } else if (unitType === 'J20') {
    // J-20 Mighty Dragon: long slender stealth nose, close-coupled canards, cranked delta, twin canted V-tails
    const fuseGeo = track(new THREE.CylinderGeometry(0.68, 0.78, 13.8, 12).rotateX(Math.PI / 2));
    const fuse = new THREE.Mesh(fuseGeo, hullMat);
    fuse.scale.set(1.42, 0.72, 1.0);
    shadowMeshes.push(fuse);

    const noseGeo = track(new THREE.ConeGeometry(0.66, 4.6, 8).rotateX(-Math.PI / 2));
    const nose = new THREE.Mesh(noseGeo, hullMat);
    nose.scale.set(1.24, 0.64, 1.0);
    nose.position.set(0, -0.02, -9.1);

    for (const side of [-1, 1]) {
      const intake = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.72, 7.6)), hullMat);
      intake.position.set(side * 1.12, -0.02, -1.6);
      const lip = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 0.54, 0.25)), intakeInnerMat);
      lip.position.set(side * 1.12, -0.02, -5.45);
      // Ventral strakes
      const strake = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.78, 2.2)), darkMat);
      strake.position.set(side * 1.05, -0.62, 5.4);
      strake.rotation.z = side * 0.22;
      root.add(intake, lip, strake);
    }

    // Close-coupled forward canards
    const canGeo = createExtrudedAirfoil(
      [
        [0, 0.9],
        [2.15, -0.35],
        [2.15, -1.1],
        [0, -1.0],
      ],
      0.08,
      track,
    );
    for (const side of [-1, 1]) {
      const can = new THREE.Mesh(canGeo, hullMat);
      can.position.set(side * 0.96, 0.14, -4.4);
      can.scale.x = side;
      root.add(can);
      canards.push(can);
    }

    // Cranked-delta main wing
    const wGeo = createExtrudedAirfoil(
      [
        [0.95, 2.4],
        [6.35, -1.8],
        [6.35, -3.15],
        [1.05, -3.6],
      ],
      0.16,
      track,
    );
    const rw = new THREE.Mesh(wGeo, hullMat);
    rw.position.z = 1.6;
    const lw = rw.clone();
    lw.scale.x = -1;
    shadowMeshes.push(rw, lw);

    // Twin canted all-moving V-tails
    const finGeo = createExtrudedVerticalFin(
      [
        [0, 0],
        [2.05, 0],
        [2.9, 2.15],
        [1.85, 2.15],
      ],
      0.1,
      track,
    );
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(finGeo, hullMat);
      fin.position.set(side * 1.15, 0.25, 4.9);
      fin.rotation.z = -side * 0.42;
      root.add(fin);
      rudders.push(fin);
    }

    const flpGeo = track(new THREE.BoxGeometry(3.2, 0.08, 0.65));
    rightFlaperon = new THREE.Mesh(flpGeo, darkMat);
    rightFlaperon.position.set(3.6, -0.02, 4.65);
    leftFlaperon = rightFlaperon.clone();
    leftFlaperon.position.x = -3.6;

    addBurnerPair(-0.56, 0, 6.9, 0.44);
    addBurnerPair(0.56, 0, 6.9, 0.44);
    root.add(fuse, nose, rw, lw, rightFlaperon, leftFlaperon);

    leftWingtipLocal = new THREE.Vector3(-6.35, 0, 4.1);
    rightWingtipLocal = new THREE.Vector3(6.35, 0, 4.1);
    muzzleLocal = new THREE.Vector3(0.58, -0.1, -6.4);
    exhaustLocal = new THREE.Vector3(0, 0, 7.6);
    canopyPos = new THREE.Vector3(0, 0.48, -6.1);
    canopyScale = new THREE.Vector3(0.4, 0.28, 1.45);
    cockpitEyeLocal = new THREE.Vector3(0, 0.88, -6.0);
    gearSpec = {
      noseY: -0.38,
      noseZ: -5.85,
      noseStrutLen: 1.08,
      mainX: 1.58,
      mainY: -0.06,
      mainZ: 1.95,
      mainStrutLen: 1.32,
      wheelRadius: 0.32,
    };

    for (const x of [-2.4, 2.4, -3.7, 3.7]) {
      const m = createDetailedMissileMesh(x < 0, team, track);
      m.position.set(x, -0.25, 1.8);
      root.add(m);
      ordnanceMeshes.push(m);
    }
    for (const x of [-1.5, 1.5]) {
      const b = createDetailedBombMesh('GBU', team, track);
      b.position.set(x, -0.32, 1.6);
      root.add(b);
      bombMeshes.push(b);
    }
  } else if (unitType === 'B2') {
    // === B-2A Spirit Flying Wing (matching both side profile & front 3/4 reference photos!) ===
    const wingOuterMat = track(
      new THREE.MeshStandardMaterial({
        map: hullTex,
        color: 0x3b424d,
        roughness: 0.64,
        metalness: 0.2,
      }),
    );
    const windowMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x0b1018,
        roughness: 0.08,
        metalness: 0.85,
        clearcoat: 1.0,
        side: THREE.DoubleSide,
      }),
    );

    // 1. Ultra-flat razor-sleek flying-wing planform (matches side profile flatness in photo 4!)
    const wingGeo = createExtrudedAirfoil(
      [
        [0.0, 6.85], // Hawk-beak center nose tip
        [14.4, -1.65], // Swept 33.3° continuous leading edge
        [14.4, -3.15], // Narrow clean wingtip
        [9.8, -0.9], // Outer W sawtooth trailing notch
        [6.1, -4.15], // Inner trailing chevron
        [2.65, -1.75], // Exhaust notch
        [0.0, -4.65], // Center beaver point
      ],
      0.24,
      track,
      0.03,
    );
    const rWing = new THREE.Mesh(wingGeo, wingOuterMat);
    rWing.position.set(0, -0.06, 0);
    const lWing = rWing.clone();
    lWing.scale.x = -1;
    shadowMeshes.push(rWing, lWing);

    // 2. Smoothly Blended Aerodynamic Center Cockpit Hump (teardrop crest curving smoothly to hawk-beak!)
    const humpPos: number[] = [];
    const segZ = 14;
    const segX = 12;
    const humpLen = 10.6;
    const humpW = 2.65;
    const humpAt = (t: number, u: number): [number, number, number] => {
      // t: 0 (front nose tip z=-6.65) -> 1 (rear blend z=+3.95)
      // u: -1 (left root) -> +1 (right root)
      const z = -6.65 + t * humpLen;
      const halfW = humpW * (0.18 + 0.82 * Math.sin(Math.pow(t, 0.72) * Math.PI * 0.92));
      const x = u * halfW;
      const longH =
        t < 0.3
          ? Math.sin((t / 0.3) * Math.PI * 0.5) ** 0.75
          : Math.cos(((t - 0.3) / 0.7) * Math.PI * 0.5) ** 1.28;
      const crossH = Math.cos(u * Math.PI * 0.5) ** 1.45;
      const y = 0.08 + 1.06 * longH * crossH;
      return [x, y, z];
    };
    const humpIdx: number[] = [];
    for (let iz = 0; iz <= segZ; iz++) {
      for (let ix = 0; ix <= segX; ix++) {
        const p = humpAt(iz / segZ, (ix / segX) * 2 - 1);
        humpPos.push(...p);
      }
    }
    const stride = segX + 1;
    for (let iz = 0; iz < segZ; iz++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = iz * stride + ix;
        const b = a + 1;
        const c = (iz + 1) * stride + ix;
        const d = c + 1;
        humpIdx.push(a, c, b, b, c, d);
      }
    }
    const humpGeo = track(new THREE.BufferGeometry());
    humpGeo.setAttribute('position', new THREE.Float32BufferAttribute(humpPos, 3));
    humpGeo.setIndex(humpIdx);
    humpGeo.computeVertexNormals();
    const hump = new THREE.Mesh(humpGeo, wingOuterMat);
    shadowMeshes.push(hump);

    // 3. Signature 4-Pane Dark Wraparound Windshield inset onto Hump Brow (matches photo 5!)
    const paneVerts: number[] = [];
    const pushQuad = (a: number[], b: number[], c: number[], d: number[]) => {
      paneVerts.push(...a, ...b, ...c, ...a, ...c, ...d);
    };
    // Center pair of flat angled panes + outer cheek side panes wrapping the crest
    const ws = [
      // Center-left & center-right forward panes
      [[-0.05, 0.96, -4.65], [-0.56, 0.88, -4.52], [-0.62, 0.56, -5.22], [-0.05, 0.62, -5.36]],
      [[0.05, 0.96, -4.65], [0.05, 0.62, -5.36], [0.62, 0.56, -5.22], [0.56, 0.88, -4.52]],
      // Outer left & outer right angled cheek panes
      [[-0.64, 0.84, -4.45], [-1.06, 0.64, -3.95], [-1.14, 0.4, -4.45], [-0.7, 0.54, -5.12]],
      [[0.64, 0.84, -4.45], [0.7, 0.54, -5.12], [1.14, 0.4, -4.45], [1.06, 0.64, -3.95]],
    ];
    for (const q of ws) pushQuad(q[0], q[1], q[2], q[3]);
    const wsGeo = track(new THREE.BufferGeometry());
    wsGeo.setAttribute('position', new THREE.Float32BufferAttribute(paneVerts, 3));
    wsGeo.computeVertexNormals();
    const windshield = new THREE.Mesh(wsGeo, windowMat);
    windshield.renderOrder = 4;
    root.add(windshield);

    // 4. Sculpted Twin Recessed Sawtooth Dorsal S-Duct Engine Intakes flanking the Hump (photo 5!)
    const cowlGeo = track(new THREE.CylinderGeometry(0.95, 1.05, 4.6, 14, 1, false, 0, Math.PI));
    cowlGeo.rotateZ(Math.PI / 2);
    cowlGeo.rotateY(Math.PI / 2);
    cowlGeo.scale(1.18, 0.64, 1.0);
    for (const side of [-1, 1]) {
      const cowl = new THREE.Mesh(cowlGeo, wingOuterMat);
      cowl.position.set(side * 2.55, 0.14, -0.65);
      cowl.rotation.y = side * -0.14;
      // Dark curved recessed mouth + serrated splitter rib
      const mouth = new THREE.Mesh(
        track(new THREE.CircleGeometry(0.86, 12, 0, Math.PI)),
        intakeInnerMat,
      );
      mouth.scale.set(1.12, 0.6, 1.0);
      mouth.position.set(side * 2.48, 0.14, -2.92);
      mouth.rotation.y = Math.PI + side * -0.14;
      const divider = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.48, 0.85)), wingOuterMat);
      divider.position.set(side * 2.5, 0.34, -2.62);
      divider.rotation.y = side * -0.14;
      // Flush recessed rear exhaust trough along inner trailing V-notch
      const trough = new THREE.Mesh(track(new THREE.BoxGeometry(1.75, 0.12, 1.65)), darkMat);
      trough.position.set(side * 2.75, 0.18, 2.38);
      root.add(cowl, mouth, divider, trough);
    }

    // 5. Split Clamshell Drag Rudders at Wingtips (iconic open twin-flap silhouette in photo 4!)
    const flpGeo = track(new THREE.BoxGeometry(3.25, 0.08, 0.62));
    rightFlaperon = new THREE.Mesh(flpGeo, darkMat);
    rightFlaperon.position.set(12.0, 0.12, 2.35);
    rightFlaperon.rotation.y = 0.5;
    rightFlaperon.rotation.x = 0.22;
    const rightDragBot = rightFlaperon.clone();
    rightDragBot.position.y = -0.14;
    rightDragBot.rotation.x = -0.22;

    leftFlaperon = rightFlaperon.clone();
    leftFlaperon.position.x = -12.0;
    leftFlaperon.rotation.y = -0.5;
    const leftDragBot = leftFlaperon.clone();
    leftDragBot.position.y = -0.14;
    leftDragBot.rotation.x = -0.22;

    root.add(rWing, lWing, hump, rightFlaperon, leftFlaperon, rightDragBot, leftDragBot);

    leftWingtipLocal = new THREE.Vector3(-14.4, 0.08, 2.45);
    rightWingtipLocal = new THREE.Vector3(14.4, 0.08, 2.45);
    muzzleLocal = new THREE.Vector3(0, -0.18, -6.7);
    exhaustLocal = new THREE.Vector3(0, 0.18, 3.6);
    canopyPos = new THREE.Vector3(0, 0.42, -4.15);
    canopyScale = new THREE.Vector3(0.42, 0.08, 0.45);
    cockpitEyeLocal = new THREE.Vector3(0, 1.18, -4.25);
    gearSpec = {
      noseY: -0.1,
      noseZ: -4.65,
      noseStrutLen: 1.42,
      mainX: 2.85,
      mainY: -0.1,
      mainZ: 0.65,
      mainStrutLen: 1.38,
      wheelRadius: 0.32,
      dualNose: true,
      bogieMain: true,
    };

    for (const bx of [-1.2, 1.2]) {
      for (const bz of [-0.5, 1.2]) {
        const b = createDetailedBombMesh('GBU', team, track);
        b.position.set(bx, -0.45, bz);
        root.add(b);
        bombMeshes.push(b);
      }
    }
  } else if (unitType === 'B1B' || unitType === 'TU160') {
    // Variable-sweep Strategic Supersonic Heavy Bomber (B-1B Lancer / Tu-160 Blackjack)
    const isWhiteSwan = unitType === 'TU160';
    const fuseLen = isWhiteSwan ? 23.0 : 21.6;
    const bomberProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.32, 1.1),
      new THREE.Vector2(0.76, 3.2),
      new THREE.Vector2(1.04, 6.2),
      new THREE.Vector2(1.12, 10.5),
      new THREE.Vector2(1.08, 16.5),
      new THREE.Vector2(0.82, 20.4),
      new THREE.Vector2(0.38, fuseLen),
    ];
    const fuseGeo = track(new THREE.LatheGeometry(bomberProfile, 22));
    fuseGeo.rotateX(Math.PI / 2);
    fuseGeo.translate(0, 0.0, -fuseLen * 0.56);
    fuseGeo.scale(1.18, 0.88, 1.0);
    fuseGeo.computeVertexNormals();
    const fuse = new THREE.Mesh(fuseGeo, hullMat);
    shadowMeshes.push(fuse);

    // Dorsal blended fuselage spine
    const spineGeo = track(new THREE.CapsuleGeometry(0.46, fuseLen * 0.48, 6, 12).rotateX(Math.PI / 2));
    spineGeo.scale(1.1, 0.68, 1.0);
    const spine = new THREE.Mesh(spineGeo, hullMat);
    spine.position.set(0, 0.52, -0.4);
    root.add(spine);

    // Nose SMCS active ride-control vanes (signature B-1B Lancer nose canards)
    if (!isWhiteSwan) {
      const vaneGeo = createExtrudedAirfoil(
        [
          [0, 0.25],
          [0.95, -0.18],
          [0.95, -0.48],
          [0, -0.25],
        ],
        0.06,
        track,
        0.01,
      );
      const rVane = new THREE.Mesh(vaneGeo, hullMat);
      rVane.position.set(0.54, 0.06, -fuseLen * 0.56 + 2.35);
      const lVane = rVane.clone();
      lVane.scale.x = -1;
      lVane.position.x = -0.54;
      root.add(lVane, rVane);
    }

    // Tapered Blended Wing-Body Shoulder Gloves (swept strakes flowing from forward hull to wing pivots)
    const pivX = 2.65;
    const pivZ = -0.8;
    const gloveGeo = createExtrudedAirfoil(
      [
        [0.72, 6.2],
        [1.45, 3.4],
        [pivX + 0.52, 0.75],
        [pivX + 0.52, -2.0],
        [0.75, -2.8],
      ],
      0.34,
      track,
      0.03,
    );
    const rGlove = new THREE.Mesh(gloveGeo, hullMat);
    rGlove.position.set(0, 0.04, pivZ + 0.25);
    const lGlove = rGlove.clone();
    lGlove.scale.x = -1;
    root.add(rGlove, lGlove);

    // Sculpted Twin-Engine Underwing Nacelle Pods with Dark Recessed Inlets & Fan Faces
    const podGeo = track(new THREE.BoxGeometry(1.72, 0.88, 8.6));
    const intakeFaceGeo = track(new THREE.BoxGeometry(1.52, 0.72, 0.28));
    const splitVaneGeo = track(new THREE.BoxGeometry(0.1, 0.76, 0.45));
    const fanGeo = track(new THREE.CircleGeometry(0.32, 14));
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(podGeo, hullMat);
      pod.position.set(side * 2.08, -0.56, 2.35);
      const intakeFace = new THREE.Mesh(intakeFaceGeo, intakeInnerMat);
      intakeFace.position.set(side * 2.08, -0.56, -2.0);
      const splitVane = new THREE.Mesh(splitVaneGeo, steelMat);
      splitVane.position.set(side * 2.08, -0.56, -1.96);
      const f1 = new THREE.Mesh(fanGeo, fanMat);
      f1.position.set(side * 1.68, -0.56, -1.85);
      const f2 = new THREE.Mesh(fanGeo, fanMat);
      f2.position.set(side * 2.48, -0.56, -1.85);
      root.add(pod, intakeFace, splitVane, f1, f2);
      addBurnerPair(side * 1.66, -0.56, 6.72, 0.39);
      addBurnerPair(side * 2.5, -0.56, 6.72, 0.39);
    }

    // Animated Variable Swing Wings (15 deg unswept -> 67.5 deg swept aft!)
    const spanLen = 10.6;
    const wingGeo = createExtrudedAirfoil(
      [
        [-0.45, 0.92],
        [spanLen, -1.2],
        [spanLen, -2.18],
        [-0.45, -1.25],
      ],
      0.2,
      track,
      0.025,
    );

    rightWingPivot = new THREE.Group();
    rightWingPivot.position.set(pivX, 0.04, pivZ);
    const rw = new THREE.Mesh(wingGeo, hullMat);
    rightWingPivot.add(rw);
    leftWingPivot = new THREE.Group();
    leftWingPivot.position.set(-pivX, 0.04, pivZ);
    const lw = rw.clone();
    lw.scale.x = -1;
    leftWingPivot.add(lw);
    shadowMeshes.push(rw, lw);

    // Trailing-edge Flaperons aligned cleanly on the AFT trailing edge (+Z)
    const flpGeo = track(new THREE.BoxGeometry(4.4, 0.1, 0.56));
    rightFlaperon = new THREE.Mesh(flpGeo, darkMat);
    rightFlaperon.position.set(5.1, 0, 1.48);
    rightFlaperon.rotation.y = -0.11;
    rightWingPivot.add(rightFlaperon);
    leftFlaperon = new THREE.Mesh(flpGeo, darkMat);
    leftFlaperon.position.set(-5.1, 0, 1.48);
    leftFlaperon.rotation.y = 0.11;
    leftWingPivot.add(leftFlaperon);

    // Wingtip nav lights mounted inside wing pivots so they move with wing sweep
    const navGeo = track(new THREE.SphereGeometry(0.11, 8, 8));
    const portLight = new THREE.Mesh(navGeo, track(new THREE.MeshBasicMaterial({ color: 0xff3b30 })));
    portLight.position.set(-spanLen, 0.04, 1.65);
    leftWingPivot.add(portLight);
    const stbdLight = new THREE.Mesh(navGeo, track(new THREE.MeshBasicMaterial({ color: 0x22c55e })));
    stbdLight.position.set(spanLen, 0.04, 1.65);
    rightWingPivot.add(stbdLight);

    // Tall swept vertical fin + cruciform high-set all-moving tailplane
    const finGeo = createExtrudedVerticalFin(
      [
        [0, 0],
        [3.3, 0],
        [5.2, 4.4],
        [3.4, 4.4],
        [0.45, 0.55],
      ],
      0.18,
      track,
    );
    const fin = new THREE.Mesh(finGeo, hullMat);
    fin.position.set(0, 0.72, fuseLen * 0.44 - 3.6);
    rudders.push(fin);

    const hGeo = createExtrudedAirfoil(
      [
        [0, 0.9],
        [4.6, -1.1],
        [4.6, -2.0],
        [0, -1.3],
      ],
      0.14,
      track,
    );
    rightStab = new THREE.Mesh(hGeo, hullMat);
    rightStab.position.set(0, isWhiteSwan ? 2.45 : 2.85, fuseLen * 0.44 - 0.8);
    leftStab = rightStab.clone();
    leftStab.scale.x = -1;

    root.add(fuse, rightWingPivot, leftWingPivot, fin, rightStab, leftStab);

    leftWingtipLocal = new THREE.Vector3(-(pivX + spanLen), 0.04, pivZ + 1.65);
    rightWingtipLocal = new THREE.Vector3(pivX + spanLen, 0.04, pivZ + 1.65);
    muzzleLocal = new THREE.Vector3(0, -0.4, -fuseLen * 0.56 + 1.0);
    exhaustLocal = new THREE.Vector3(0, -0.56, 7.6);
    canopyPos = new THREE.Vector3(0, 0.58, -fuseLen * 0.56 + 3.4);
    canopyScale = new THREE.Vector3(0.76, 0.34, 1.3);
    cockpitEyeLocal = new THREE.Vector3(0, 1.15, -fuseLen * 0.56 + 3.35);
    gearSpec = {
      noseY: -0.72,
      noseZ: isWhiteSwan ? -8.4 : -7.9,
      noseStrutLen: 1.08,
      mainX: 2.08,
      mainY: -0.96,
      mainZ: 1.65,
      mainStrutLen: 0.8,
      wheelRadius: 0.34,
      dualNose: true,
      bogieMain: true,
    };

    for (const bx of [-0.7, 0.7]) {
      for (const bz of [-2.2, 0.4, 3.0]) {
        const b = createDetailedBombMesh('AGM', team, track);
        b.position.set(bx, -0.92, bz);
        root.add(b);
        bombMeshes.push(b);
      }
    }
  } else if (unitType === 'AC130') {
    // AC-130J Ghostrider Gunship: high-wing C-130 airframe, 4 spinning turboprops, side cannon barrels
    const fuseGeo = track(new THREE.CylinderGeometry(1.45, 1.48, 16.5, 16).rotateX(Math.PI / 2));
    const fuse = new THREE.Mesh(fuseGeo, hullMat);
    shadowMeshes.push(fuse);

    const noseGeo = track(new THREE.SphereGeometry(1.44, 14, 12));
    const nose = new THREE.Mesh(noseGeo, hullMat);
    nose.scale.set(1.0, 0.92, 2.2);
    nose.position.set(0, -0.1, -8.3);

    const tailConeGeo = track(new THREE.ConeGeometry(1.42, 5.2, 12).rotateX(Math.PI / 2));
    const tailCone = new THREE.Mesh(tailConeGeo, hullMat);
    tailCone.scale.set(0.9, 0.85, 1.0);
    tailCone.position.set(0, 0.35, 10.6);

    // High straight tactical wings
    const wGeo = createExtrudedAirfoil(
      [
        [0, 1.75],
        [12.6, 1.15],
        [12.6, -0.8],
        [0, -1.75],
      ],
      0.28,
      track,
    );
    const rw = new THREE.Mesh(wGeo, hullMat);
    rw.position.set(0, 1.25, -1.0);
    const lw = rw.clone();
    lw.scale.x = -1;
    shadowMeshes.push(rw, lw);

    // 4 Turboprop Nacelles + Animated 6-blade Propellers
    const bladeGeo = track(new THREE.BoxGeometry(0.18, 2.2, 0.04));
    for (const px of [-7.4, -3.9, 3.9, 7.4]) {
      const nac = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.38, 3.4, 10).rotateX(Math.PI / 2)), darkMat);
      nac.position.set(px, 1.1, -2.1);
      const spinnerCone = new THREE.Mesh(track(new THREE.ConeGeometry(0.28, 0.65, 10).rotateX(-Math.PI / 2)), steelMat);
      spinnerCone.position.set(px, 1.1, -4.0);
      root.add(nac, spinnerCone);

      const propGrp = new THREE.Group();
      propGrp.position.set(px, 1.1, -3.82);
      for (let b = 0; b < 6; b++) {
        const blade = new THREE.Mesh(bladeGeo, darkMat);
        blade.rotation.z = (b * Math.PI) / 3;
        propGrp.add(blade);
      }
      root.add(propGrp);
      propellers.push(propGrp);
    }

    // Gunship port-side heavy cannons (30mm Bushmaster & 105mm Howitzer!)
    const cannon30 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.11, 2.4, 8).rotateZ(Math.PI / 2)), steelMat);
    cannon30.position.set(-2.1, -0.35, -1.8);
    cannon30.rotation.z = 0.18;
    const howitzer105 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.2, 2.8, 8).rotateZ(Math.PI / 2)), darkMat);
    howitzer105.position.set(-2.2, -0.45, 1.6);
    howitzer105.rotation.z = 0.18;
    root.add(cannon30, howitzer105);

    // Tall C-130 vertical fin & high straight stabilizers
    const finGeo = createExtrudedVerticalFin(
      [
        [0, 0],
        [3.2, 0],
        [2.9, 4.8],
        [1.3, 4.8],
      ],
      0.2,
      track,
    );
    const fin = new THREE.Mesh(finGeo, hullMat);
    fin.position.set(0, 1.15, 7.2);
    rudders.push(fin);

    const hGeo = createExtrudedAirfoil(
      [
        [0, 0.9],
        [4.6, 0.45],
        [4.6, -0.7],
        [0, -1.1],
      ],
      0.16,
      track,
    );
    rightStab = new THREE.Mesh(hGeo, hullMat);
    rightStab.position.set(0, 1.25, 9.2);
    leftStab = rightStab.clone();
    leftStab.scale.x = -1;

    const flpGeo = track(new THREE.BoxGeometry(4.4, 0.12, 0.7));
    rightFlaperon = new THREE.Mesh(flpGeo, darkMat);
    rightFlaperon.position.set(8.6, 1.22, 0.2);
    leftFlaperon = rightFlaperon.clone();
    leftFlaperon.position.x = -8.6;

    root.add(fuse, nose, tailCone, rw, lw, fin, rightStab, leftStab, rightFlaperon, leftFlaperon);

    // Signature C-130/AC-130J lower-fuselage wheel sponson fairings housing tandem main gear
    const sponsonGeo = track(new THREE.BoxGeometry(0.84, 0.96, 4.9));
    const sponsonNoseGeo = track(new THREE.ConeGeometry(0.46, 1.3, 8).rotateX(-Math.PI / 2));
    for (const side of [-1, 1]) {
      const sp = new THREE.Mesh(sponsonGeo, hullMat);
      sp.position.set(side * 1.44, -0.86, 0.3);
      const spNose = new THREE.Mesh(sponsonNoseGeo, hullMat);
      spNose.scale.set(0.9, 1.02, 1.0);
      spNose.position.set(side * 1.44, -0.86, -2.78);
      root.add(sp, spNose);
      shadowMeshes.push(sp);
    }

    leftWingtipLocal = new THREE.Vector3(-12.6, 1.25, -0.8);
    rightWingtipLocal = new THREE.Vector3(12.6, 1.25, -0.8);
    muzzleLocal = new THREE.Vector3(-2.3, -0.4, -2.5);
    exhaustLocal = new THREE.Vector3(0, 0.8, 12.0);
    canopyPos = new THREE.Vector3(0, 0.82, -7.85);
    canopyScale = new THREE.Vector3(0.95, 0.38, 1.15);
    cockpitEyeLocal = new THREE.Vector3(0, 1.45, -7.85);
    gearSpec = {
      noseY: -1.16,
      noseZ: -7.25,
      noseStrutLen: 0.7,
      mainX: 1.56,
      mainY: -1.24,
      mainZ: 0.35,
      mainStrutLen: 0.56,
      wheelRadius: 0.34,
      dualNose: true,
      bogieMain: true,
    };

    for (const bx of [-5.6, 5.6, -9.2, 9.2]) {
      const b = createDetailedBombMesh('GBU', team, track);
      b.position.set(bx, 0.75, -0.8);
      root.add(b);
      bombMeshes.push(b);
    }
  } else if (unitType === 'F4E') {
    // F-4E Phantom II: long gun nose, side box splitter-plate intakes, upturned outer wing dihedral, sharply drooped anhedral tailplane
    const fuseGeo = track(new THREE.CylinderGeometry(0.64, 0.68, 11.4, 12).rotateX(Math.PI / 2));
    const fuse = new THREE.Mesh(fuseGeo, hullMat);
    fuse.scale.set(1.12, 0.94, 1.0);
    shadowMeshes.push(fuse);

    const noseGeo = track(new THREE.ConeGeometry(0.62, 4.1, 10).rotateX(-Math.PI / 2));
    const nose = new THREE.Mesh(noseGeo, hullMat);
    nose.position.set(0, -0.04, -7.7);

    // Underslung M61A1 chin gun fairing
    const gunPod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.18, 2.2, 8).rotateX(Math.PI / 2)), darkMat);
    gunPod.position.set(0, -0.52, -7.1);

    for (const side of [-1, 1]) {
      const intake = new THREE.Mesh(track(new THREE.BoxGeometry(0.66, 0.84, 5.6)), hullMat);
      intake.position.set(side * 0.9, 0.04, -1.2);
      const lip = new THREE.Mesh(track(new THREE.BoxGeometry(0.52, 0.72, 0.2)), intakeInnerMat);
      lip.position.set(side * 0.9, 0.04, -4.05);
      const fan = new THREE.Mesh(track(new THREE.CircleGeometry(0.28, 12)), fanMat);
      fan.position.set(side * 0.9, 0.04, -3.9);
      root.add(intake, lip, fan);
    }

    // Inner flat wing + signature +12deg upturned outer wing panels
    const inGeo = createExtrudedAirfoil(
      [
        [0.85, 2.2],
        [3.8, -0.2],
        [3.8, -1.6],
        [0.95, -2.0],
      ],
      0.16,
      track,
    );
    const rwIn = new THREE.Mesh(inGeo, hullMat);
    const lwIn = rwIn.clone();
    lwIn.scale.x = -1;

    const outGeo = createExtrudedAirfoil(
      [
        [0, -0.2],
        [2.15, -1.2],
        [2.15, -2.05],
        [0, -1.6],
      ],
      0.13,
      track,
    );
    const rwOut = new THREE.Mesh(outGeo, hullMat);
    rwOut.position.set(3.78, 0, 0);
    rwOut.rotation.z = 0.22; // upturned F-4 dihedral wingtip
    const lwOut = new THREE.Mesh(outGeo, hullMat);
    lwOut.scale.x = -1;
    lwOut.position.set(-3.78, 0, 0);
    lwOut.rotation.z = -0.22;

    // Signature -23deg anhedral downward-drooped tailplane
    const stGeo = createExtrudedAirfoil(
      [
        [0.55, 0.65],
        [2.85, -0.55],
        [2.85, -1.3],
        [0.6, -1.1],
      ],
      0.1,
      track,
    );
    rightStab = new THREE.Mesh(stGeo, hullMat);
    rightStab.position.set(0, 0.25, 5.05);
    rightStab.rotation.z = -0.38; // signature Phantom anhedral
    leftStab = new THREE.Mesh(stGeo, hullMat);
    leftStab.scale.x = -1;
    leftStab.position.set(0, 0.25, 5.05);
    leftStab.rotation.z = 0.38;

    // Tall single swept fin
    const finGeo = createExtrudedVerticalFin(
      [
        [0, 0],
        [2.3, 0],
        [3.1, 2.55],
        [1.9, 2.55],
      ],
      0.12,
      track,
    );
    const fin = new THREE.Mesh(finGeo, hullMat);
    fin.position.set(0, 0.45, 3.35);
    rudders.push(fin);

    const flpGeo = track(new THREE.BoxGeometry(2.5, 0.08, 0.52));
    rightFlaperon = new THREE.Mesh(flpGeo, darkMat);
    rightFlaperon.position.set(2.4, -0.02, 1.8);
    leftFlaperon = rightFlaperon.clone();
    leftFlaperon.position.x = -2.4;

    addBurnerPair(-0.46, -0.08, 5.6, 0.42);
    addBurnerPair(0.46, -0.08, 5.6, 0.42);
    root.add(fuse, nose, gunPod, rwIn, lwIn, rwOut, lwOut, rightStab, leftStab, fin, rightFlaperon, leftFlaperon);

    leftWingtipLocal = new THREE.Vector3(-5.8, 0.45, 1.6);
    rightWingtipLocal = new THREE.Vector3(5.8, 0.45, 1.6);
    muzzleLocal = new THREE.Vector3(0, -0.52, -8.3);
    exhaustLocal = new THREE.Vector3(0, -0.08, 6.4);
    canopyPos = new THREE.Vector3(0, 0.46, -4.1);
    canopyScale = new THREE.Vector3(0.4, 0.29, 1.65);
    cockpitEyeLocal = new THREE.Vector3(0, 0.9, -4.3);
    gearSpec = {
      noseY: -0.45,
      noseZ: -5.1,
      noseStrutLen: 0.98,
      mainX: 1.95,
      mainY: -0.04,
      mainZ: 0.85,
      mainStrutLen: 1.33,
      wheelRadius: 0.32,
    };

    for (const x of [-2.3, 2.3, -3.5, 3.5]) {
      const m = createDetailedMissileMesh(x < 0, team, track);
      m.position.set(x, -0.26, 0.4);
      root.add(m);
      ordnanceMeshes.push(m);
    }
    for (const x of [-1.5, 1.5]) {
      const b = createDetailedBombMesh('MK82', team, track);
      b.position.set(x, -0.34, 0.2);
      root.add(b);
      bombMeshes.push(b);
    }
  } else {
    // SR-71A / YF-12 Blackbird: black titanium chined fuselage + twin massive J58 shock-cone engine nacelles + inward-canted fins
    const fuseGeo = track(new THREE.CylinderGeometry(0.62, 0.85, 17.5, 12).rotateX(Math.PI / 2));
    const fuse = new THREE.Mesh(fuseGeo, hullMat);
    fuse.scale.set(1.25, 0.82, 1.0);
    shadowMeshes.push(fuse);

    const noseGeo = track(new THREE.ConeGeometry(0.6, 5.4, 10).rotateX(-Math.PI / 2));
    const nose = new THREE.Mesh(noseGeo, hullMat);
    nose.scale.set(1.22, 0.72, 1.0);
    nose.position.set(0, -0.04, -11.4);

    // Signature lateral stealth chines running from nose tip along fuselage
    const wGeo = createExtrudedAirfoil(
      [
        [0, 11.4],
        [1.15, 7.2],
        [1.45, 0.5],
        [5.85, -5.8],
        [5.85, -8.4],
        [0.85, -8.4],
      ],
      0.16,
      track,
    );
    const rw = new THREE.Mesh(wGeo, hullMat);
    const lw = rw.clone();
    lw.scale.x = -1;
    shadowMeshes.push(rw, lw);

    // Twin massive J58 engine nacelles + conical supersonic shock inlet spikes + inward-canted fins
    const finGeo = createExtrudedVerticalFin(
      [
        [0, 0],
        [2.4, 0],
        [3.2, 2.5],
        [1.85, 2.5],
      ],
      0.12,
      track,
    );

    for (const side of [-1, 1]) {
      const nac = new THREE.Mesh(track(new THREE.CylinderGeometry(0.86, 0.9, 10.4, 16).rotateX(Math.PI / 2)), hullMat);
      nac.position.set(side * 2.85, 0.04, 3.6);
      const spike = new THREE.Mesh(track(new THREE.ConeGeometry(0.56, 2.4, 12).rotateX(-Math.PI / 2)), steelMat);
      spike.position.set(side * 2.85, 0.04, -2.1);
      const intakeDark = new THREE.Mesh(track(new THREE.RingGeometry(0.5, 0.82, 16)), intakeInnerMat);
      intakeDark.rotation.y = Math.PI;
      intakeDark.position.set(side * 2.85, 0.04, -1.62);

      const fin = new THREE.Mesh(finGeo, hullMat);
      fin.position.set(side * 2.85, 0.72, 5.4);
      fin.rotation.z = side * 0.26; // inward canted twin tails atop nacelles
      rudders.push(fin);

      root.add(nac, spike, intakeDark, fin);
      addBurnerPair(side * 2.85, 0.04, 8.85, 0.72);
    }

    const flpGeo = track(new THREE.BoxGeometry(2.4, 0.08, 0.55));
    rightFlaperon = new THREE.Mesh(flpGeo, darkMat);
    rightFlaperon.position.set(4.3, -0.02, 8.2);
    leftFlaperon = rightFlaperon.clone();
    leftFlaperon.position.x = -4.3;

    root.add(fuse, nose, rw, lw, rightFlaperon, leftFlaperon);

    leftWingtipLocal = new THREE.Vector3(-5.85, 0, 7.2);
    rightWingtipLocal = new THREE.Vector3(5.85, 0, 7.2);
    muzzleLocal = new THREE.Vector3(0, -0.35, -10.0);
    exhaustLocal = new THREE.Vector3(0, 0.04, 9.8);
    canopyPos = new THREE.Vector3(0, 0.46, -7.8);
    canopyScale = new THREE.Vector3(0.38, 0.24, 1.4);
    cockpitEyeLocal = new THREE.Vector3(0, 0.84, -7.8);
    gearSpec = {
      noseY: -0.52,
      noseZ: -8.2,
      noseStrutLen: 1.15,
      mainX: 1.85,
      mainY: -0.06,
      mainZ: 1.55,
      mainStrutLen: 1.53,
      wheelRadius: 0.34,
      dualNose: true,
      bogieMain: true,
    };

    for (const x of [-1.4, 1.4]) {
      const m = createDetailedMissileMesh(true, team, track);
      m.position.set(x, -0.45, 2.0);
      root.add(m);
      ordnanceMeshes.push(m);
    }
  }

  for (const m of shadowMeshes) {
    m.castShadow = !isSoftwareGl;
    m.receiveShadow = !isSoftwareGl;
  }

  const cockpitStyle: 'BUBBLE' | 'FRAMED' | 'STEALTH' | 'BOMBER_DECK' =
    unitType === 'B2' || unitType === 'B1B' || unitType === 'TU160' || unitType === 'AC130'
      ? 'BOMBER_DECK'
      : unitType === 'F35' || unitType === 'J20' || unitType === 'SR71'
        ? 'STEALTH'
        : 'FRAMED';

  const cockpit = addDetailedCockpitAssembly(
    {
      root,
      center: [canopyPos.x, canopyPos.y, canopyPos.z],
      length: canopyScale.z * 2.1,
      width: canopyScale.x * 2.0,
      height: canopyScale.y * 2.0,
      tandem: unitType === 'F4E' || unitType === 'SR71',
      sideBySide: unitType === 'B2' || unitType === 'B1B' || unitType === 'TU160' || unitType === 'AC130',
      goldTint: unitType === 'F35' || unitType === 'J20' || unitType === 'B2' || unitType === 'SR71',
      style: cockpitStyle,
      isSoftwareGl,
    },
    track,
  );

  if (unitType !== 'B1B' && unitType !== 'TU160') {
    addWingtipNavLights(
      root,
      [leftWingtipLocal.x, leftWingtipLocal.y, leftWingtipLocal.z],
      [rightWingtipLocal.x, rightWingtipLocal.y, rightWingtipLocal.z],
      track,
    );
  }

  // Landing gear rig (flush belly/wing/nacelle/sponson attachments per aircraft)
  const gearGroup = new THREE.Group();
  const noseGearPivot = new THREE.Group();
  noseGearPivot.position.set(0, gearSpec.noseY, gearSpec.noseZ);
  const ngStrut = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.075, 0.065, gearSpec.noseStrutLen, 8)),
    steelMat,
  );
  ngStrut.position.y = -gearSpec.noseStrutLen * 0.5;
  noseGearPivot.add(ngStrut);
  const noseWheelRadius = Math.max(0.24, gearSpec.wheelRadius * 0.82);
  const ngWheelGeo = track(
    new THREE.CylinderGeometry(noseWheelRadius, noseWheelRadius, 0.18, 12).rotateZ(Math.PI / 2),
  );
  const noseWheelY = -(gearSpec.noseStrutLen + (gearSpec.wheelRadius - noseWheelRadius));
  if (gearSpec.dualNose) {
    for (const nx of [-0.14, 0.14]) {
      const w = new THREE.Mesh(ngWheelGeo, darkMat);
      w.position.set(nx, noseWheelY, 0);
      noseGearPivot.add(w);
    }
  } else {
    const ngWheel = new THREE.Mesh(ngWheelGeo, darkMat);
    ngWheel.position.y = noseWheelY;
    noseGearPivot.add(ngWheel);
  }

  const buildMainGearPivot = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * gearSpec.mainX, gearSpec.mainY, gearSpec.mainZ);
    const strut = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.095, 0.085, gearSpec.mainStrutLen, 8)),
      steelMat,
    );
    strut.position.y = -gearSpec.mainStrutLen * 0.5;
    pivot.add(strut);
    const wGeo = track(
      new THREE.CylinderGeometry(gearSpec.wheelRadius, gearSpec.wheelRadius, 0.22, 12).rotateZ(Math.PI / 2),
    );
    if (gearSpec.bogieMain) {
      const offsetsZ = [-0.38, 0.38];
      const offsetsX = unitType === 'AC130' ? [0] : [-0.2, 0.2];
      for (const bx of offsetsX) {
        for (const bz of offsetsZ) {
          const w = new THREE.Mesh(wGeo, darkMat);
          w.position.set(bx, -gearSpec.mainStrutLen, bz);
          pivot.add(w);
        }
      }
    } else {
      const w = new THREE.Mesh(wGeo, darkMat);
      w.position.y = -gearSpec.mainStrutLen;
      pivot.add(w);
    }
    return pivot;
  };

  const leftMainGearPivot = buildMainGearPivot(-1);
  const rightMainGearPivot = buildMainGearPivot(1);

  gearGroup.add(noseGearPivot, leftMainGearPivot, rightMainGearPivot);
  root.add(gearGroup);

  return {
    unitType,
    root,
    leftFlaperon,
    rightFlaperon,
    leftStab,
    rightStab,
    rudders,
    canards,
    propellers,
    leftWingPivot,
    rightWingPivot,
    swingTipBaseLocal: rightWingPivot
      ? rightWingtipLocal.clone().sub(rightWingPivot.position)
      : undefined,
    afterburnerCones,
    afterburnerCores,
    canopyMesh: cockpit.canopyMesh,
    pilotGroup: cockpit.pilotGroup,
    gearGroup,
    noseGearPivot,
    leftMainGearPivot,
    rightMainGearPivot,
    ordnanceMeshes,
    bombMeshes,
    leftWingtipLocal,
    rightWingtipLocal,
    muzzleLocal,
    exhaustLocal,
    cockpitEyeLocal,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function updateExpandedAircraftRigAnimation(
  rig: ExpandedAircraftRig,
  throttle: number,
  afterburner: boolean,
  pitchInput: number,
  rollInput: number,
  yawInput: number,
  missilesRemaining: number,
  bombsRemaining: number,
  time: number,
  isCockpitView: boolean,
  gearAmount = 0,
  wingSweep = 0.25,
): void {
  const showFlame = isAfterburnerCapableUnit(rig.unitType) && afterburner && throttle > 0.72;
  const pulse = 1 + Math.sin(time * 48) * 0.08 + Math.cos(time * 73) * 0.05;
  const lenScale = showFlame ? (0.85 + throttle * 0.65) * pulse : 0.01;
  for (const c of rig.afterburnerCones) {
    c.visible = showFlame;
    c.scale.set(1, 1, lenScale);
  }
  for (const c of rig.afterburnerCores) {
    c.visible = showFlame;
    c.scale.set(1, 1, lenScale * 0.9);
  }

  // Spinning AC-130J Turboprop blades
  if (rig.propellers.length > 0) {
    const rotAngle = time * (16 + throttle * 26);
    for (let i = 0; i < rig.propellers.length; i++) {
      rig.propellers[i].rotation.z = i % 2 === 0 ? rotAngle : -rotAngle;
    }
  }

  // Variable swing wings for B-1B Lancer & Tu-160M Blackjack (15° -> 67.5°)
  const sweepAngle = THREE.MathUtils.clamp(wingSweep, 0, 1) * 0.78;
  if (rig.leftWingPivot) rig.leftWingPivot.rotation.y = sweepAngle;
  if (rig.rightWingPivot) rig.rightWingPivot.rotation.y = -sweepAngle;
  if (rig.leftWingPivot && rig.rightWingPivot && rig.swingTipBaseLocal) {
    const cosA = Math.cos(sweepAngle);
    const sinA = Math.sin(sweepAngle);
    const rx = rig.swingTipBaseLocal.x * cosA - rig.swingTipBaseLocal.z * sinA;
    const rz = rig.swingTipBaseLocal.x * sinA + rig.swingTipBaseLocal.z * cosA;
    rig.rightWingtipLocal.set(
      rig.rightWingPivot.position.x + rx,
      rig.rightWingPivot.position.y + rig.swingTipBaseLocal.y,
      rig.rightWingPivot.position.z + rz,
    );
    rig.leftWingtipLocal.set(
      rig.leftWingPivot.position.x - rx,
      rig.leftWingPivot.position.y + rig.swingTipBaseLocal.y,
      rig.leftWingPivot.position.z + rz,
    );
  }

  if (rig.leftFlaperon) rig.leftFlaperon.rotation.x = THREE.MathUtils.clamp(-pitchInput * 0.36 + rollInput * 0.42, -0.5, 0.5);
  if (rig.rightFlaperon) rig.rightFlaperon.rotation.x = THREE.MathUtils.clamp(-pitchInput * 0.36 - rollInput * 0.42, -0.5, 0.5);
  if (rig.leftStab) rig.leftStab.rotation.x = THREE.MathUtils.clamp(pitchInput * 0.34, -0.45, 0.45);
  if (rig.rightStab) rig.rightStab.rotation.x = THREE.MathUtils.clamp(pitchInput * 0.34, -0.45, 0.45);
  for (const r of rig.rudders) r.rotation.y = THREE.MathUtils.clamp(yawInput * 0.25, -0.35, 0.35);
  for (const c of rig.canards) c.rotation.x = THREE.MathUtils.clamp(pitchInput * 0.36, -0.42, 0.42);

  for (let i = 0; i < rig.ordnanceMeshes.length; i++) {
    rig.ordnanceMeshes[i].visible = i < missilesRemaining;
  }
  for (let i = 0; i < rig.bombMeshes.length; i++) {
    rig.bombMeshes[i].visible = i < bombsRemaining;
  }

  const gAmt = THREE.MathUtils.clamp(gearAmount, 0, 1);
  const retract = 1 - gAmt;
  rig.gearGroup.visible = gAmt > 0.04;
  if (rig.gearGroup.visible) {
    const tuckScale = THREE.MathUtils.clamp(gAmt * 1.45, 0.22, 1);
    rig.noseGearPivot.rotation.x = -retract * 1.45;
    rig.noseGearPivot.scale.setScalar(tuckScale);
    rig.leftMainGearPivot.rotation.x = -retract * 1.38;
    rig.leftMainGearPivot.scale.setScalar(tuckScale);
    rig.rightMainGearPivot.rotation.x = -retract * 1.38;
    rig.rightMainGearPivot.scale.setScalar(tuckScale);
  }

  rig.canopyMesh.visible = !isCockpitView;
  rig.pilotGroup.visible = !isCockpitView;
}
