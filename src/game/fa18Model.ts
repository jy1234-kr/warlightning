import * as THREE from 'three';
import type { TeamId } from '../shared/protocol';
import {
  addDetailedCockpitAssembly,
  addWingtipNavLights,
  createCompressorFanTexture,
  createDetailedBombMesh,
  createDetailedMissileMesh,
  createExtrudedAirfoil,
  createExtrudedVerticalFin,
  createFeatheredNozzleGroup,
} from './aircraftPartHelpers';

export interface Fa18Rig {
  root: THREE.Group;
  leftFlaperon: THREE.Mesh;
  rightFlaperon: THREE.Mesh;
  leftStab: THREE.Mesh;
  rightStab: THREE.Mesh;
  leftRudder: THREE.Mesh;
  rightRudder: THREE.Mesh;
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

function createHornetTexture(team: TeamId, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Tactical US Navy low-vis TPS ghost grey weathering (matching reference photo)
  ctx.fillStyle = team === 'BLUE' ? '#a6b1bc' : '#949ca6';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle darker dorsal TPS patches & weathered streaks
  ctx.fillStyle = team === 'BLUE' ? '#7b8998' : '#707984';
  ctx.fillRect(0, 0, 512, 165);
  ctx.fillRect(96, 210, 260, 125);
  ctx.fillStyle = 'rgba(42, 52, 64, 0.14)';
  for (let i = 0; i < 24; i++) {
    ctx.fillRect((i * 83) % 512, (i * 127) % 512, 48 + (i % 3) * 18, 12 + (i % 4) * 6);
  }

  // Crisp riveted airframe panel seams
  ctx.strokeStyle = 'rgba(20, 28, 38, 0.28)';
  ctx.lineWidth = 1.1;
  for (let p = 0; p < 512; p += 32) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();
  }

  // Low-vis squadron accent stripe
  ctx.fillStyle = team === 'BLUE' ? '#1e3a5f' : '#7f1d1d';
  ctx.fillRect(0, 488, 512, 14);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy || 4);
  return tex;
}

export function createFa18Model(
  team: TeamId,
  isSoftwareGl: boolean,
  maxAnisotropy = 4,
): Fa18Rig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const teamAccent = team === 'BLUE' ? 0x22a6f2 : 0xe5484d;
  const hullTex = track(createHornetTexture(team, maxAnisotropy));

  const hullMat = track(
    new THREE.MeshStandardMaterial({ map: hullTex, roughness: 0.48, metalness: 0.3 }),
  );
  const darkGreyMat = track(
    new THREE.MeshStandardMaterial({ color: 0x5c6773, roughness: 0.56, metalness: 0.25 }),
  );
  const radomeMat = track(
    new THREE.MeshStandardMaterial({ color: 0xbfc8d1, roughness: 0.45, metalness: 0.16 }),
  );
  const noseTipMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e252e, roughness: 0.55, metalness: 0.22 }),
  );
  const tankMat = track(
    new THREE.MeshStandardMaterial({ color: 0xd0d7de, roughness: 0.46, metalness: 0.18 }),
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1a222c, roughness: 0.24, metalness: 0.86 }),
  );
  const titaniumMat = track(
    new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.28, metalness: 0.84 }),
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({ color: teamAccent, roughness: 0.44, metalness: 0.28 }),
  );
  const fanTex = createCompressorFanTexture(track);
  const fanMat = track(new THREE.MeshBasicMaterial({ map: fanTex }));

  // 1. Continuous Sleek Ogive Nose & Center Fuselage (z = -8.25 .. +5.6)
  const fuseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.14, 0.45),
    new THREE.Vector2(0.28, 1.15),
    new THREE.Vector2(0.46, 2.25),
    new THREE.Vector2(0.62, 3.65),
    new THREE.Vector2(0.7, 5.25),
    new THREE.Vector2(0.78, 7.6),
    new THREE.Vector2(0.84, 10.6),
    new THREE.Vector2(0.72, 12.6),
    new THREE.Vector2(0.48, 13.7),
  ];
  const fuseGeo = track(new THREE.LatheGeometry(fuseProfile, 24));
  fuseGeo.rotateX(Math.PI / 2);
  fuseGeo.translate(0, 0.05, -8.25);
  fuseGeo.scale(1.06, 0.82, 1.0);
  fuseGeo.computeVertexNormals();
  const fuseMesh = new THREE.Mesh(fuseGeo, hullMat);
  fuseMesh.castShadow = !isSoftwareGl;
  fuseMesh.receiveShadow = true;
  root.add(fuseMesh);

  // Flush pointed dielectric radome tip + subtle nosecone strip + dark M61 gun fairing
  const radomeCap = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.28, 1.15, 20).rotateX(-Math.PI / 2)),
    radomeMat,
  );
  radomeCap.scale.set(1.04, 0.82, 1.0);
  radomeCap.position.set(0, 0.05, -7.72);
  const radomeTip = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.08, 0.36, 12).rotateX(-Math.PI / 2)),
    noseTipMat,
  );
  radomeTip.position.set(0, 0.05, -8.18);
  const gunPort = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.09, 0.65)), darkMetalMat);
  gunPort.position.set(0, 0.34, -6.35);

  // Twin IFF "bird-slicer" antennas forward of canopy windscreen (iconic Hornet nose detail)
  const iffGeo = track(new THREE.BoxGeometry(0.024, 0.12, 0.14));
  for (let i = -1; i <= 1; i += 0.66) {
    const blade = new THREE.Mesh(iffGeo, darkGreyMat);
    blade.position.set(i * 0.15, 0.44, -5.65);
    root.add(blade);
  }
  root.add(radomeCap, radomeTip, gunPort);

  // 2. Smooth Low-Profile Dorsal Spine Fairing tapering seamlessly aft from canopy to tail cone
  const spineGeo = createExtrudedAirfoil(
    [
      [0.0, 2.25],
      [0.36, 1.9],
      [0.54, -0.5],
      [0.44, -3.2],
      [0.0, -4.1],
    ],
    0.26,
    track,
    0.05,
  );
  const rSpine = new THREE.Mesh(spineGeo, hullMat);
  rSpine.position.set(0, 0.24, -0.4);
  const lSpine = rSpine.clone();
  lSpine.scale.x = -1;
  // Twin slim VHF blade antennas on upper dorsal deck
  const dorsalAnt = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.28, 0.22)), darkGreyMat);
  dorsalAnt.position.set(0, 0.64, -0.65);
  dorsalAnt.rotation.x = -0.3;
  root.add(rSpine, lSpine, dorsalAnt);

  // 3. Signature Long Curved F/A-18C LEX (Leading-Edge Extensions) sweeping beside canopy to wing root
  const lexGeo = createExtrudedAirfoil(
    [
      [0.38, 5.15],
      [0.58, 3.85],
      [0.98, 2.3],
      [1.46, 0.8],
      [1.56, -0.85],
      [0.55, -0.85],
      [0.44, 2.2],
    ],
    0.1,
    track,
    0.02,
  );
  const rightLex = new THREE.Mesh(lexGeo, hullMat);
  rightLex.position.set(0, 0.14, 0.25);
  const leftLex = rightLex.clone();
  leftLex.scale.x = -1;
  // Dark boundary-layer bleed vents recessed along LEX/fuselage seam (highly visible in photo!)
  const ventGeo = track(new THREE.BoxGeometry(0.14, 0.04, 2.45));
  for (const s of [-1, 1]) {
    const vent = new THREE.Mesh(ventGeo, darkMetalMat);
    vent.position.set(s * 0.56, 0.22, -2.55);
    vent.rotation.y = s * -0.1;
    root.add(vent);
  }
  root.add(leftLex, rightLex);

  // 4. Rounded Semi-Circular D-Intakes tucked tightly beneath LEX roots + Continuous Twin Engine Tunnels
  const ductGeo = track(new THREE.CylinderGeometry(0.38, 0.44, 7.6, 16).rotateX(Math.PI / 2));
  const lipGeo = track(new THREE.CylinderGeometry(0.37, 0.37, 0.16, 16).rotateX(Math.PI / 2));
  const cavityGeo = track(new THREE.CircleGeometry(0.33, 16));
  const fanGeo = track(new THREE.CircleGeometry(0.27, 14));
  const afterburnerCones: THREE.Mesh[] = [];
  const afterburnerCores: THREE.Mesh[] = [];
  const abMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const coreMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const coneGeo = track(new THREE.ConeGeometry(0.36, 3.1, 12).rotateX(Math.PI / 2).translate(0, 0, 1.55));
  const coreGeo = track(new THREE.ConeGeometry(0.2, 1.75, 10).rotateX(Math.PI / 2).translate(0, 0, 0.88));

  for (const s of [-1, 1]) {
    // Forward intake bulge curving inward seamlessly into rear closely-coupled engine bay
    const duct = new THREE.Mesh(ductGeo, hullMat);
    duct.scale.set(0.95, 0.9, 1.0);
    duct.position.set(s * 0.72, -0.1, 1.75);
    duct.rotation.y = s * 0.055;
    duct.castShadow = !isSoftwareGl;

    const lip = new THREE.Mesh(lipGeo, darkGreyMat);
    lip.scale.set(0.96, 0.86, 1.0);
    lip.position.set(s * 0.92, -0.1, -1.96);
    const cavity = new THREE.Mesh(cavityGeo, noseTipMat);
    cavity.scale.set(0.92, 0.82, 1.0);
    cavity.position.set(s * 0.92, -0.1, -2.02);
    cavity.rotation.y = Math.PI;
    const fan = new THREE.Mesh(fanGeo, fanMat);
    fan.position.set(s * 0.92, -0.1, -1.84);
    fan.rotation.y = Math.PI;

    // Closely-coupled rear F404 nozzle shroud & feathered exhaust petals
    const noz = createFeatheredNozzleGroup(0.38, 0.95, track, darkMetalMat, titaniumMat);
    noz.position.set(s * 0.44, 0.04, 5.58);
    const ab = new THREE.Mesh(coneGeo, abMat);
    ab.position.set(s * 0.44, 0.04, 6.02);
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.set(s * 0.44, 0.04, 6.02);
    root.add(duct, lip, cavity, fan, noz, ab, core);
    afterburnerCones.push(ab);
    afterburnerCores.push(core);
  }

  // 5. Flush Single-Piece Bubble Canopy with subtle golden-amber windscreen glint
  const { canopyMesh, pilotGroup } = addDetailedCockpitAssembly(
    {
      root,
      center: [0, 0.44, -3.7],
      length: 2.8,
      width: 0.78,
      height: 0.56,
      goldTint: true,
      style: 'FRAMED',
      isSoftwareGl,
    },
    track,
  );

  // 6. Crisp Trapezoidal Hornet Main Wings (low-sweep TE, slightly aft-swept LE) + Wingtip Rails
  const wingGeo = createExtrudedAirfoil(
    [
      [1.02, 1.38],
      [5.62, -0.18],
      [5.62, -1.35],
      [1.02, -1.35],
    ],
    0.11,
    track,
    0.02,
  );
  const rightWing = new THREE.Mesh(wingGeo, hullMat);
  rightWing.position.set(0, 0.06, 0.85);
  rightWing.castShadow = !isSoftwareGl;
  const leftWing = rightWing.clone();
  leftWing.scale.x = -1;
  root.add(leftWing, rightWing);

  // Flush leading-edge wing-root hinge fence strips & wingtip Sidewinder launcher rails
  const railGeo = track(new THREE.BoxGeometry(0.11, 0.08, 2.25));
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(railGeo, darkMetalMat);
    rail.position.set(s * 5.68, 0.09, 1.68);
    root.add(rail);
  }
  addWingtipNavLights(root, [-5.74, 0.09, 2.15], [5.74, 0.09, 2.15], track, 0.068);

  // Flush trailing-edge flaperons aligned straight with Hornet wing TE (z = 2.2)
  const flapGeo = track(new THREE.BoxGeometry(2.65, 0.065, 0.46));
  const leftFlaperon = new THREE.Mesh(flapGeo, hullMat);
  leftFlaperon.position.set(-3.1, 0.09, 2.38);
  const rightFlaperon = new THREE.Mesh(flapGeo, hullMat);
  rightFlaperon.position.set(3.1, 0.09, 2.38);
  root.add(leftFlaperon, rightFlaperon);

  // 7. All-Moving Horizontal Stabilators (cleanly outboard & aft of vertical fins)
  const stabGeo = createExtrudedAirfoil(
    [
      [0.82, 0.72],
      [3.05, -0.45],
      [3.05, -1.25],
      [0.84, -0.95],
    ],
    0.075,
    track,
    0.016,
  );
  const rightStab = new THREE.Mesh(stabGeo, hullMat);
  rightStab.position.set(0, 0.02, 5.05);
  const leftStab = rightStab.clone();
  leftStab.scale.x = -1;
  root.add(leftStab, rightStab);

  // 8. Signature Twin Outward-Canted (20°) Hornet Vertical Tails with Swept Matching Rudders
  const vtailGeo = createExtrudedVerticalFin(
    [
      [0.0, 0.0],
      [1.72, 0.0],
      [2.52, 2.28],
      [1.62, 2.28],
      [0.24, 0.3],
    ],
    0.085,
    track,
    0.018,
  );
  // Rudder matches the trailing-edge slope from (1.72, 0) to (2.52, 2.28)!
  const rudderGeo = createExtrudedVerticalFin(
    [
      [0.0, 0.0],
      [0.34, 0.0],
      [0.82, 1.48],
      [0.48, 1.48],
    ],
    0.068,
    track,
    0.012,
  );
  const finBandGeo = track(new THREE.BoxGeometry(0.11, 0.18, 0.92));

  const leftFinGroup = new THREE.Group();
  leftFinGroup.position.set(-0.74, 0.3, 2.68);
  leftFinGroup.rotation.z = 0.36;
  const leftVtail = new THREE.Mesh(vtailGeo, hullMat);
  leftVtail.castShadow = !isSoftwareGl;
  const leftTip = new THREE.Mesh(finBandGeo, accentMat);
  leftTip.position.set(0, 2.2, 2.06);
  const leftRudder = new THREE.Mesh(rudderGeo, darkGreyMat);
  leftRudder.position.set(0, 0.28, 1.8);
  leftFinGroup.add(leftVtail, leftTip, leftRudder);

  const rightFinGroup = new THREE.Group();
  rightFinGroup.position.set(0.74, 0.3, 2.68);
  rightFinGroup.rotation.z = -0.36;
  const rightVtail = new THREE.Mesh(vtailGeo, hullMat);
  rightVtail.castShadow = !isSoftwareGl;
  const rightTip = new THREE.Mesh(finBandGeo, accentMat);
  rightTip.position.set(0, 2.2, 2.06);
  const rightRudder = new THREE.Mesh(rudderGeo, darkGreyMat);
  rightRudder.position.set(0, 0.28, 1.8);
  rightFinGroup.add(rightVtail, rightTip, rightRudder);
  root.add(leftFinGroup, rightFinGroup);

  // 9. Twin Iconic Underwing Drop Fuel Tanks (distinctive white/grey tanks in photo!)
  const tankBodyGeo = track(new THREE.CylinderGeometry(0.29, 0.29, 3.15, 14).rotateX(Math.PI / 2));
  const tankNoseGeo = track(new THREE.ConeGeometry(0.29, 0.95, 14).rotateX(-Math.PI / 2));
  const tankTailGeo = track(new THREE.ConeGeometry(0.29, 0.85, 14).rotateX(Math.PI / 2));
  const pylonGeo = track(new THREE.BoxGeometry(0.08, 0.38, 1.3));
  for (const s of [-1, 1]) {
    const tankGrp = new THREE.Group();
    tankGrp.position.set(s * 1.98, -0.44, 0.72);
    const pylon = new THREE.Mesh(pylonGeo, darkGreyMat);
    pylon.position.set(0, 0.36, 0.15);
    const body = new THREE.Mesh(tankBodyGeo, tankMat);
    const nose = new THREE.Mesh(tankNoseGeo, tankMat);
    nose.position.z = -2.04;
    const tail = new THREE.Mesh(tankTailGeo, tankMat);
    tail.position.z = 1.98;
    tankGrp.add(pylon, body, nose, tail);
    root.add(tankGrp);
  }

  // 10. Wingtip AIM-9 + Cheek AIM-120 + Underwing Missiles
  const missileMeshes: THREE.Group[] = [];
  const mounts: Array<[number, number, number, boolean]> = [
    [-5.78, 0.09, 1.55, false],
    [5.78, 0.09, 1.55, false],
    [-0.96, -0.46, 1.25, true],
    [0.96, -0.46, 1.25, true],
    [-3.68, -0.26, 1.38, false],
    [3.68, -0.26, 1.38, false],
  ];
  for (const [mx, my, mz, isLong] of mounts) {
    const m = createDetailedMissileMesh(isLong, team, track);
    m.position.set(mx, my, mz);
    root.add(m);
    missileMeshes.push(m);
  }

  // 11. Outboard Underwing JDAM / GBU Precision Bombs
  const bombMeshes: THREE.Group[] = [];
  const bombCoords: Array<[number, number, number]> = [
    [-2.95, -0.34, 1.12],
    [2.95, -0.34, 1.12],
    [-4.35, -0.34, 1.48],
    [4.35, -0.34, 1.48],
  ];
  for (const [bx, by, bz] of bombCoords) {
    const b = createDetailedBombMesh('GBU', team, track);
    b.position.set(bx, by, bz);
    root.add(b);
    bombMeshes.push(b);
  }

  // 12. Retractable Naval Carrier Tricycle Landing Gear
  const gearGroup = new THREE.Group();
  const strutMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.72 }));
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x161a1f, roughness: 0.86 }));

  const noseGearPivot = new THREE.Group();
  noseGearPivot.position.set(0, -0.34, -4.4);
  const noseStrut = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.05, 0.96, 8)), strutMat);
  noseStrut.position.y = -0.48;
  const noseWheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 12).rotateZ(Math.PI / 2)), tireMat);
  noseWheel.position.set(-0.1, -0.96, 0);
  const noseWheel2 = noseWheel.clone();
  noseWheel2.position.x = 0.1;
  noseGearPivot.add(noseStrut, noseWheel, noseWheel2);

  const leftMainGearPivot = new THREE.Group();
  leftMainGearPivot.position.set(-1.35, -0.28, 1.05);
  const lmStrut = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.07, 1.02, 8)), strutMat);
  lmStrut.position.y = -0.5;
  const lmWheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14).rotateZ(Math.PI / 2)), tireMat);
  lmWheel.position.set(-0.08, -1.04, 0);
  leftMainGearPivot.add(lmStrut, lmWheel);

  const rightMainGearPivot = new THREE.Group();
  rightMainGearPivot.position.set(1.35, -0.28, 1.05);
  const rmStrut = lmStrut.clone();
  const rmWheel = lmWheel.clone();
  rmWheel.position.x = 0.08;
  rightMainGearPivot.add(rmStrut, rmWheel);

  gearGroup.add(noseGearPivot, leftMainGearPivot, rightMainGearPivot);
  root.add(gearGroup);

  return {
    root,
    leftFlaperon,
    rightFlaperon,
    leftStab,
    rightStab,
    leftRudder,
    rightRudder,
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
    leftWingtipLocal: new THREE.Vector3(-5.74, 0.09, 2.15),
    rightWingtipLocal: new THREE.Vector3(5.74, 0.09, 2.15),
    muzzleLocal: new THREE.Vector3(0, 0.34, -6.7),
    exhaustLocal: new THREE.Vector3(0, 0.04, 6.1),
    cockpitEyeLocal: new THREE.Vector3(0, 0.88, -3.75),
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function updateFa18RigAnimation(
  rig: Fa18Rig,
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
): void {
  const aileron = rollInput * 0.44;
  const elev = pitchInput * 0.42;
  rig.leftFlaperon.rotation.x = elev - aileron;
  rig.rightFlaperon.rotation.x = elev + aileron;
  rig.leftStab.rotation.x = -elev * 0.85 - aileron * 0.25;
  rig.rightStab.rotation.x = -elev * 0.85 + aileron * 0.25;
  rig.leftRudder.rotation.y = -yawInput * 0.4;
  rig.rightRudder.rotation.y = -yawInput * 0.4;

  const g = THREE.MathUtils.clamp(gearAmount, 0, 1);
  const retract = 1 - g;
  rig.gearGroup.visible = g > 0.03;
  if (rig.gearGroup.visible) {
    const tuckScale = THREE.MathUtils.clamp(g * 1.45, 0.22, 1);
    rig.noseGearPivot.rotation.x = -retract * 1.48;
    rig.noseGearPivot.position.y = -0.34 + retract * 0.26;
    rig.noseGearPivot.scale.setScalar(tuckScale);

    rig.leftMainGearPivot.rotation.z = retract * 1.4;
    rig.leftMainGearPivot.position.y = -0.28 + retract * 0.24;
    rig.leftMainGearPivot.scale.setScalar(tuckScale);

    rig.rightMainGearPivot.rotation.z = -retract * 1.4;
    rig.rightMainGearPivot.position.y = -0.28 + retract * 0.24;
    rig.rightMainGearPivot.scale.setScalar(tuckScale);
  }

  for (let i = 0; i < rig.missileMeshes.length; i++) {
    rig.missileMeshes[i].visible = i < missilesRemaining;
  }
  for (let i = 0; i < rig.bombMeshes.length; i++) {
    rig.bombMeshes[i].visible = i < bombsRemaining;
  }

  const flicker = 0.92 + Math.sin(time * 49) * 0.08 + Math.cos(time * 73) * 0.05;
  const thrustScale = afterburner ? 1.45 * flicker : Math.max(0.2, throttle * 0.58 * flicker);
  for (const cone of rig.afterburnerCones) {
    cone.visible = throttle > 0.14 || afterburner;
    cone.scale.set(afterburner ? 1.02 : 0.68, afterburner ? 1.02 : 0.68, thrustScale);
  }
  for (const core of rig.afterburnerCores) {
    core.visible = afterburner || throttle > 0.52;
    core.scale.set(afterburner ? 0.98 : 0.64, afterburner ? 0.98 : 0.64, thrustScale * 0.95);
  }

  rig.pilotGroup.visible = !isCockpitView;
  rig.canopyMesh.visible = !isCockpitView;
}
