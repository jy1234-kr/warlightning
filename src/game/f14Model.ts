import * as THREE from 'three';
import type { TeamId } from '../shared/protocol';
import {
  addDetailedCockpitAssembly,
  createCompressorFanTexture,
  createDetailedBombMesh,
  createDetailedLiveryTexture,
  createDetailedMissileMesh,
  createExtrudedAirfoil,
  createExtrudedVerticalFin,
  createFeatheredNozzleGroup,
} from './aircraftPartHelpers';

export interface F14Rig {
  root: THREE.Group;
  leftFlaperon: THREE.Mesh;
  rightFlaperon: THREE.Mesh;
  leftStab: THREE.Mesh;
  rightStab: THREE.Mesh;
  leftRudder: THREE.Mesh;
  rightRudder: THREE.Mesh;
  leftWingPivot: THREE.Group;
  rightWingPivot: THREE.Group;
  swingTipBaseLocal: THREE.Vector3;
  afterburnerCones: THREE.Mesh[];
  afterburnerCores: THREE.Mesh[];
  canopyMesh: THREE.Mesh;
  pilotGroup: THREE.Group;
  gearGroup: THREE.Group;
  noseGearPivot: THREE.Group;
  leftMainGearPivot: THREE.Group;
  rightMainGearPivot: THREE.Group;
  missileMeshes: THREE.Group[];
  bombMeshes: THREE.Group[];
  leftWingtipLocal: THREE.Vector3;
  rightWingtipLocal: THREE.Vector3;
  muzzleLocal: THREE.Vector3;
  exhaustLocal: THREE.Vector3;
  cockpitEyeLocal: THREE.Vector3;
  dispose: () => void;
}

export function createF14Model(
  team: TeamId,
  isSoftwareGl: boolean,
  maxAnisotropy = 4,
): F14Rig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const teamAccent = team === 'BLUE' ? 0x22a6f2 : 0xe5484d;
  const hullTex = createDetailedLiveryTexture(
    {
      baseHex: team === 'BLUE' ? '#9ea8b4' : '#858d97',
      camoHex: team === 'BLUE' ? '#7b8795' : '#636c77',
      stripeHex: team === 'BLUE' ? '#f59e0b' : '#dc2626',
      style: 'TACTICAL',
      maxAnisotropy,
    },
    track,
  );
  const fanTex = createCompressorFanTexture(track);

  const hullMat = track(
    new THREE.MeshStandardMaterial({ map: hullTex, roughness: 0.44, metalness: 0.36 }),
  );
  const antiGlareMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e252e, roughness: 0.72, metalness: 0.14 }),
  );
  const radomeMat = track(
    new THREE.MeshStandardMaterial({ color: 0x2a313b, roughness: 0.62, metalness: 0.15 }),
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x181f28, roughness: 0.22, metalness: 0.88 }),
  );
  const titaniumMat = track(
    new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.28, metalness: 0.84 }),
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({ color: teamAccent, roughness: 0.42, metalness: 0.28 }),
  );
  const fanMat = track(new THREE.MeshBasicMaterial({ map: fanTex }));

  // 1. Slender Circular Forward Nose & Cockpit Neck (z = -9.2 to -1.2)
  const noseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.18, 0.75),
    new THREE.Vector2(0.38, 1.95),
    new THREE.Vector2(0.56, 3.65),
    new THREE.Vector2(0.64, 5.65),
    new THREE.Vector2(0.62, 7.85),
    new THREE.Vector2(0.36, 9.4),
  ];
  const noseGeo = track(new THREE.LatheGeometry(noseProfile, 22));
  noseGeo.rotateX(Math.PI / 2);
  noseGeo.translate(0, 0.06, -9.2);
  noseGeo.scale(0.96, 0.86, 1.0);
  noseGeo.computeVertexNormals();
  const forwardFuse = new THREE.Mesh(noseGeo, hullMat);
  forwardFuse.castShadow = !isSoftwareGl;
  forwardFuse.receiveShadow = true;
  root.add(forwardFuse);

  // Classic Tomcat dark dielectric radome + pitot + AN/AAS-42 chin TCS/IRST pod
  const radome = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.4, 2.25, 18).rotateX(-Math.PI / 2)),
    radomeMat,
  );
  radome.scale.set(0.96, 0.86, 1.0);
  radome.position.set(0, 0.06, -8.1);
  const pitot = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.016, 0.03, 0.82, 8).rotateX(Math.PI / 2)),
    titaniumMat,
  );
  pitot.position.set(0, 0.06, -9.55);
  const chinPod = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.11, 0.68, 6, 10).rotateX(Math.PI / 2)),
    antiGlareMat,
  );
  chinPod.position.set(0, -0.34, -6.95);
  const tcsLens = new THREE.Mesh(track(new THREE.SphereGeometry(0.085, 10, 8)), darkMetalMat);
  tcsLens.position.set(0, -0.34, -7.36);
  root.add(radome, pitot, chinPod, tcsLens);

  // 2. Signature Broad Flat Centerbody "Pancake" Deck & Rear Beaver Tail (z = -3.2 to +8.15)
  const pancakeGeo = createExtrudedAirfoil(
    [
      [0.0, 3.2],
      [0.62, 2.2],
      [1.16, 0.8],
      [1.16, -6.6],
      [0.48, -7.5],
      [0.0, -8.15],
    ],
    0.42,
    track,
    0.04,
  );
  const rPancake = new THREE.Mesh(pancakeGeo, hullMat);
  rPancake.position.set(0, -0.14, 0.0);
  rPancake.castShadow = !isSoftwareGl;
  rPancake.receiveShadow = true;
  const lPancake = rPancake.clone();
  lPancake.scale.x = -1;
  root.add(rPancake, lPancake);

  // Center dorsal aft fairing smoothly tapering behind cockpit into the pancake deck
  const aftSpineGeo = createExtrudedAirfoil(
    [
      [0.0, 3.2],
      [0.48, 2.4],
      [0.52, -5.8],
      [0.24, -7.6],
      [0.0, -8.05],
    ],
    0.26,
    track,
    0.035,
  );
  const rSpine = new THREE.Mesh(aftSpineGeo, hullMat);
  rSpine.position.set(0, 0.18, 0.0);
  const lSpine = rSpine.clone();
  lSpine.scale.x = -1;
  root.add(rSpine, lSpine);

  // Beaver tail fuel dump pipe & ECM tail fairing
  const dumpPipe = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.06, 0.08, 0.9, 10).rotateX(Math.PI / 2)),
    titaniumMat,
  );
  dumpPipe.position.set(0, 0.06, 8.05);
  root.add(dumpPipe);

  // 3. Continuous Wide-Spaced Twin Engine Nacelles (z = -2.65 to +7.25) + Variable-Ramp Cheek Intakes
  const intakeX = 1.18;
  const intakeY = -0.16;
  const nacStartZ = -2.65;
  const nacEndZ = 7.25;
  const nacLen = nacEndZ - nacStartZ; // 9.9m unbroken engine tunnel
  const nacCenterZ = (nacStartZ + nacEndZ) * 0.5;

  const nacBoxGeo = track(new THREE.BoxGeometry(0.96, 0.86, nacLen));
  const intakeUpperLipGeo = createExtrudedAirfoil(
    [
      [-0.48, 0.55],
      [0.48, 0.55],
      [0.48, -0.35],
      [-0.48, -0.35],
    ],
    0.1,
    track,
    0.015,
  );
  const cavityGeo = track(new THREE.BoxGeometry(0.82, 0.72, 0.42));
  const cowlFrameGeo = track(new THREE.BoxGeometry(0.98, 0.88, 0.16));
  const fanGeo = track(new THREE.CircleGeometry(0.32, 16));
  const aftCollarGeo = track(
    new THREE.CylinderGeometry(0.46, 0.5, 1.35, 16).rotateX(Math.PI / 2),
  );

  const afterburnerCones: THREE.Mesh[] = [];
  const afterburnerCores: THREE.Mesh[] = [];
  const abMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xff7b24,
      transparent: true,
      opacity: 0.84,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const abCoreMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xcfefff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const coneGeo = track(
    new THREE.ConeGeometry(0.41, 3.25, 14).rotateX(Math.PI / 2).translate(0, 0, 1.62),
  );
  const coreGeo = track(
    new THREE.ConeGeometry(0.22, 1.9, 10).rotateX(Math.PI / 2).translate(0, 0, 0.95),
  );

  for (const s of [-1, 1]) {
    // Continuous box nacelle from angled intake all the way to engine collar
    const nac = new THREE.Mesh(nacBoxGeo, hullMat);
    nac.position.set(s * intakeX, intakeY, nacCenterZ);
    nac.castShadow = !isSoftwareGl;
    nac.receiveShadow = true;

    // Raked Tomcat variable-ramp intake cowl (top overhangs bottom at 22 deg)
    const upperCowl = new THREE.Mesh(intakeUpperLipGeo, hullMat);
    upperCowl.position.set(s * intakeX, intakeY + 0.38, nacStartZ - 0.15);
    const cowlFrame = new THREE.Mesh(cowlFrameGeo, darkMetalMat);
    cowlFrame.position.set(s * intakeX, intakeY, nacStartZ - 0.04);
    cowlFrame.rotation.x = 0.28;
    const cavity = new THREE.Mesh(cavityGeo, darkMetalMat);
    cavity.position.set(s * intakeX, intakeY, nacStartZ + 0.16);
    const fan = new THREE.Mesh(fanGeo, fanMat);
    fan.position.set(s * intakeX, intakeY, nacStartZ + 0.38);
    const splitter = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.08, 0.82, 0.95)),
      titaniumMat,
    );
    splitter.position.set(s * (intakeX - 0.48), intakeY, nacStartZ - 0.22);

    // Tapered cylindrical rear engine fairing connecting box nacelle smoothly into TF30/F110 nozzle
    const aftCollar = new THREE.Mesh(aftCollarGeo, hullMat);
    aftCollar.position.set(s * intakeX, intakeY + 0.06, nacEndZ + 0.1);
    const noz = createFeatheredNozzleGroup(0.45, 1.15, track, darkMetalMat, titaniumMat);
    noz.position.set(s * intakeX, intakeY + 0.06, nacEndZ + 0.55);

    const cone = new THREE.Mesh(coneGeo, abMat);
    cone.position.set(s * intakeX, intakeY + 0.06, nacEndZ + 1.05);
    const core = new THREE.Mesh(coreGeo, abCoreMat);
    core.position.set(s * intakeX, intakeY + 0.06, nacEndZ + 1.05);

    root.add(nac, upperCowl, cowlFrame, cavity, fan, splitter, aftCollar, noz, cone, core);
    afterburnerCones.push(cone);
    afterburnerCores.push(core);
  }

  // 4. Tandem F-14 Bubble Canopy (Pilot + RIO), HUD & Framed Windscreen
  const cockpitZ = -4.65;
  const cockpitY = 0.48;
  const { canopyMesh, pilotGroup } = addDetailedCockpitAssembly(
    {
      root,
      center: [0, cockpitY, cockpitZ],
      length: 3.45,
      width: 0.82,
      height: 0.56,
      tandem: true,
      style: 'FRAMED',
      isSoftwareGl,
    },
    track,
  );

  // 5. Blended Fixed Wing-Gloves + Authentic Variable-Sweep Outer Wings (20 deg -> 68 deg)
  const pivX = 1.68;
  const pivY = 0.08;
  const pivZ = -0.55;
  const wingSpan = 7.65;
  const spanLen = wingSpan - pivX; // 5.97m outer wing panel

  // Broad Tomcat wing-glove fairing flowing cleanly from nose shoulders back past pivot
  const gloveGeo = createExtrudedAirfoil(
    [
      [0.54, 4.15],
      [1.22, 2.3],
      [pivX + 0.45, 0.72],
      [pivX + 0.45, -1.55],
      [0.72, -2.15],
    ],
    0.22,
    track,
    0.025,
  );
  const rGlove = new THREE.Mesh(gloveGeo, hullMat);
  rGlove.position.set(0, pivY + 0.01, pivZ + 0.15);
  rGlove.castShadow = !isSoftwareGl;
  const lGlove = rGlove.clone();
  lGlove.scale.x = -1;
  root.add(rGlove, lGlove);

  // Variable-sweep outer wing pivots
  const leftWingPivot = new THREE.Group();
  const rightWingPivot = new THREE.Group();
  leftWingPivot.position.set(-pivX, pivY, pivZ);
  rightWingPivot.position.set(pivX, pivY, pivZ);

  const swingGeo = createExtrudedAirfoil(
    [
      [-0.42, 0.78],
      [spanLen, -1.35],
      [spanLen, -2.16],
      [-0.42, -0.88],
    ],
    0.115,
    track,
    0.02,
  );
  const rWing = new THREE.Mesh(swingGeo, hullMat);
  rWing.castShadow = !isSoftwareGl;
  rWing.receiveShadow = true;
  const lWing = rWing.clone();
  lWing.scale.x = -1;

  // Trailing-edge flaperon flush with trailing edge (trailing edge slope dz/dx = 1.28 / 6.39 = 0.200)
  const flapGeo = track(new THREE.BoxGeometry(3.45, 0.065, 0.36));
  const rightFlaperon = new THREE.Mesh(flapGeo, hullMat);
  rightFlaperon.position.set(spanLen * 0.52, 0.058, 1.56);
  rightFlaperon.rotation.y = -0.198;
  const leftFlaperon = new THREE.Mesh(flapGeo, hullMat);
  leftFlaperon.position.set(-spanLen * 0.52, 0.058, 1.56);
  leftFlaperon.rotation.y = 0.198;

  // Nav lights parented inside wing pivots so they sweep with wingtips!
  const navGeo = track(new THREE.SphereGeometry(0.075, 8, 8));
  const portLight = new THREE.Mesh(navGeo, track(new THREE.MeshBasicMaterial({ color: 0xff3b30 })));
  portLight.position.set(-spanLen, 0.02, 1.75);
  const stbdLight = new THREE.Mesh(navGeo, track(new THREE.MeshBasicMaterial({ color: 0x22c55e })));
  stbdLight.position.set(spanLen, 0.02, 1.75);

  rightWingPivot.add(rWing, rightFlaperon, stbdLight);
  leftWingPivot.add(lWing, leftFlaperon, portLight);
  root.add(leftWingPivot, rightWingPivot);

  // 6. Twin Slightly-Canted Vertical Tails (Mounted squarely on top of rear nacelles!) + Swept Rudders
  const finH = 2.55;
  const finBase = 2.38;
  const finGeo = createExtrudedVerticalFin(
    [
      [0, 0],
      [finBase, 0],
      [finBase * 1.28, finH],
      [finBase * 0.84, finH],
      [0.35, 0.35],
    ],
    0.1,
    track,
    0.022,
  );
  // Swept rudder matching trailing edge slope (0 -> finH over x = finBase -> finBase*1.28)
  const rudGeo = createExtrudedVerticalFin(
    [
      [-0.42, 0],
      [0.04, 0],
      [0.04 + finBase * 0.28 * 0.72, finH * 0.72],
      [-0.34 + finBase * 0.28 * 0.72, finH * 0.72],
    ],
    0.075,
    track,
    0.012,
  );

  const leftFinGroup = new THREE.Group();
  leftFinGroup.position.set(-1.26, 0.24, 4.15);
  leftFinGroup.rotation.z = 0.095; // Authentic Tomcat ~5.5 deg outward cant
  const leftFin = new THREE.Mesh(finGeo, hullMat);
  leftFin.castShadow = !isSoftwareGl;
  const leftTipBand = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.26, 1.05)), accentMat);
  leftTipBand.position.set(0, finH - 0.14, finBase * 1.06);
  const leftRudder = new THREE.Mesh(rudGeo, hullMat);
  leftRudder.position.set(0, finH * 0.22, finBase + 0.12);
  leftFinGroup.add(leftFin, leftTipBand, leftRudder);

  const rightFinGroup = new THREE.Group();
  rightFinGroup.position.set(1.26, 0.24, 4.15);
  rightFinGroup.rotation.z = -0.095;
  const rightFin = new THREE.Mesh(finGeo, hullMat);
  rightFin.castShadow = !isSoftwareGl;
  const rightTipBand = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.26, 1.05)), accentMat);
  rightTipBand.position.set(0, finH - 0.14, finBase * 1.06);
  const rightRudder = new THREE.Mesh(rudGeo, hullMat);
  rightRudder.position.set(0, finH * 0.22, finBase + 0.12);
  rightFinGroup.add(rightFin, rightTipBand, rightRudder);
  root.add(leftFinGroup, rightFinGroup);

  // Signature twin ventral strake fins mounted flush under rear engine nacelles
  const ventGeo = createExtrudedVerticalFin(
    [
      [0, 0],
      [2.15, 0],
      [1.85, -0.52],
      [0.35, -0.52],
    ],
    0.075,
    track,
    0.012,
  );
  for (const s of [-1, 1]) {
    const vf = new THREE.Mesh(ventGeo, hullMat);
    vf.position.set(s * 1.18, -0.56, 4.5);
    vf.rotation.z = s * 0.22;
    root.add(vf);
  }

  // 7. All-Moving Swept Horizontal Stabilators (Mounted cleanly on outer sides of rear nacelles!)
  const stabGeo = createExtrudedAirfoil(
    [
      [0.0, 0.92],
      [2.45, -0.62],
      [2.45, -1.48],
      [0.0, -1.08],
    ],
    0.09,
    track,
    0.02,
  );
  const rightStab = new THREE.Mesh(stabGeo, hullMat);
  rightStab.position.set(1.64, -0.02, 6.75);
  rightStab.castShadow = !isSoftwareGl;
  const leftStab = rightStab.clone();
  leftStab.scale.x = -1;
  leftStab.position.x = -1.64;
  root.add(leftStab, rightStab);

  // 8. Retractable Tricycle Gear
  const gearGroup = new THREE.Group();
  const strutMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.32, metalness: 0.78 }));
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.9, metalness: 0.04 }));
  const strutGeo = track(new THREE.CylinderGeometry(0.065, 0.055, 1.15, 8));
  const wheelGeo = track(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 12).rotateZ(Math.PI / 2));

  const noseGearPivot = new THREE.Group();
  noseGearPivot.position.set(0, -0.44, -5.6);
  noseGearPivot.add(
    new THREE.Mesh(strutGeo, strutMat).translateY(-0.54),
    new THREE.Mesh(wheelGeo, tireMat).translateX(-0.14).translateY(-1.08),
    new THREE.Mesh(wheelGeo, tireMat).translateX(0.14).translateY(-1.08),
  );
  const leftMainGearPivot = new THREE.Group();
  leftMainGearPivot.position.set(-1.32, -0.46, 0.95);
  leftMainGearPivot.add(
    new THREE.Mesh(strutGeo, strutMat).translateY(-0.54),
    new THREE.Mesh(wheelGeo, tireMat).translateY(-1.08),
  );
  const rightMainGearPivot = new THREE.Group();
  rightMainGearPivot.position.set(1.32, -0.46, 0.95);
  rightMainGearPivot.add(
    new THREE.Mesh(strutGeo, strutMat).translateY(-0.54),
    new THREE.Mesh(wheelGeo, tireMat).translateY(-1.08),
  );
  gearGroup.add(noseGearPivot, leftMainGearPivot, rightMainGearPivot);
  root.add(gearGroup);

  // 9. Authentic Tomcat Ordnance: Fixed Wing-Glove Shoulder Rails (AIM-9/AIM-7) + Center Belly Tunnel AIM-54 Phoenix
  const missileMeshes: THREE.Group[] = [];
  const missileSlots: Array<{ pos: [number, number, number]; long: boolean }> = [
    { pos: [-1.52, -0.14, -0.15], long: false },
    { pos: [1.52, -0.14, -0.15], long: false },
    { pos: [-1.42, -0.26, 0.65], long: true },
    { pos: [1.42, -0.26, 0.65], long: true },
    { pos: [-0.46, -0.48, 0.35], long: true },
    { pos: [0.46, -0.48, 0.35], long: true },
  ];
  for (const cfg of missileSlots) {
    const m = createDetailedMissileMesh(cfg.long, team, track);
    m.position.set(...cfg.pos);
    root.add(m);
    missileMeshes.push(m);
  }

  const bombMeshes: THREE.Group[] = [];
  const bombSlots: Array<[number, number, number]> = [
    [-0.46, -0.48, -1.65],
    [0.46, -0.48, -1.65],
    [-0.46, -0.48, 2.35],
    [0.46, -0.48, 2.35],
  ];
  for (const [bx, by, bz] of bombSlots) {
    const b = createDetailedBombMesh('GBU', team, track);
    b.position.set(bx, by, bz);
    root.add(b);
    bombMeshes.push(b);
  }

  const rightNavOffset = new THREE.Vector3(spanLen, 0.02, 1.75);

  return {
    root,
    leftFlaperon,
    rightFlaperon,
    leftStab,
    rightStab,
    leftRudder,
    rightRudder,
    leftWingPivot,
    rightWingPivot,
    swingTipBaseLocal: rightNavOffset,
    afterburnerCones,
    afterburnerCores,
    canopyMesh,
    pilotGroup,
    gearGroup,
    noseGearPivot,
    leftMainGearPivot,
    rightMainGearPivot,
    missileMeshes,
    bombMeshes,
    leftWingtipLocal: new THREE.Vector3(-pivX - spanLen, pivY + 0.02, pivZ + 1.75),
    rightWingtipLocal: new THREE.Vector3(pivX + spanLen, pivY + 0.02, pivZ + 1.75),
    muzzleLocal: new THREE.Vector3(-0.34, -0.18, -7.2),
    exhaustLocal: new THREE.Vector3(0, -0.06, nacEndZ + 1.2),
    cockpitEyeLocal: new THREE.Vector3(0, cockpitY + 0.34, cockpitZ - 0.15),
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function updateF14RigAnimation(
  rig: F14Rig,
  throttle: number,
  afterburner: boolean,
  pitchInput: number,
  rollInput: number,
  yawInput: number,
  missilesRemaining: number,
  bombsRemaining: number,
  time: number,
  isCockpitView: boolean,
  gearAmount: number,
  wingSweep: number,
): void {
  const aileron = rollInput * 0.42;
  const elev = pitchInput * 0.42;
  rig.leftFlaperon.rotation.x = elev - aileron;
  rig.rightFlaperon.rotation.x = elev + aileron;
  rig.leftStab.rotation.x = -elev * 0.86 - aileron * 0.25;
  rig.rightStab.rotation.x = -elev * 0.86 + aileron * 0.25;
  rig.leftRudder.rotation.y = -yawInput * 0.42;
  rig.rightRudder.rotation.y = -yawInput * 0.42;

  const s = THREE.MathUtils.clamp(wingSweep, 0, 1);
  const sweepAngle = s * 0.84;
  rig.leftWingPivot.rotation.y = sweepAngle;
  rig.rightWingPivot.rotation.y = -sweepAngle;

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

  const g = THREE.MathUtils.clamp(gearAmount, 0, 1);
  const retract = 1 - g;
  rig.gearGroup.visible = g > 0.03;
  if (rig.gearGroup.visible) {
    const tuckScale = THREE.MathUtils.clamp(g * 1.45, 0.22, 1);
    rig.noseGearPivot.rotation.x = -retract * 1.45;
    rig.noseGearPivot.scale.setScalar(tuckScale);
    rig.leftMainGearPivot.rotation.z = retract * 1.4;
    rig.leftMainGearPivot.scale.setScalar(tuckScale);
    rig.rightMainGearPivot.rotation.z = -retract * 1.4;
    rig.rightMainGearPivot.scale.setScalar(tuckScale);
  }

  for (let i = 0; i < rig.missileMeshes.length; i++) {
    rig.missileMeshes[i].visible = i < missilesRemaining;
  }
  for (let i = 0; i < rig.bombMeshes.length; i++) {
    rig.bombMeshes[i].visible = i < bombsRemaining;
  }

  const flicker = 0.92 + Math.sin(time * 47) * 0.08 + Math.cos(time * 71) * 0.05;
  const thrustScale = afterburner ? 1.56 * flicker : Math.max(0.22, throttle * 0.65 * flicker);
  for (const cone of rig.afterburnerCones) {
    cone.visible = throttle > 0.14 || afterburner;
    cone.scale.set(afterburner ? 1.06 : 0.72, afterburner ? 1.06 : 0.72, thrustScale);
  }
  for (const core of rig.afterburnerCores) {
    core.visible = afterburner || throttle > 0.55;
    core.scale.set(afterburner ? 1.0 : 0.65, afterburner ? 1.0 : 0.65, thrustScale * 0.95);
  }

  rig.pilotGroup.visible = !isCockpitView;
  rig.canopyMesh.visible = !isCockpitView;
}
