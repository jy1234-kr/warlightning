import * as THREE from 'three';
import type { TeamId } from '../shared/protocol';
import {
  addDetailedCockpitAssembly,
  addWingtipNavLights,
  createCompressorFanTexture,
  createDetailedBombMesh,
  createExtrudedAirfoil,
  createExtrudedVerticalFin,
  createFeatheredNozzleGroup,
} from './aircraftPartHelpers';

export interface TyphoonRig {
  root: THREE.Group;
  leftCanard: THREE.Mesh;
  rightCanard: THREE.Mesh;
  leftElevon: THREE.Mesh;
  rightElevon: THREE.Mesh;
  rudder: THREE.Mesh;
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

function createTyphoonTexture(team: TeamId, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = team === 'BLUE' ? '#818c98' : '#737c86';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(20, 26, 36, 0.24)';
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

  ctx.fillStyle = team === 'BLUE' ? '#0284c7' : '#dc2626';
  ctx.fillRect(0, 488, 512, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy || 4);
  return tex;
}

function createMeteorMissileMesh(teamAccent: number): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.088, 0.088, 3.05, 10).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xe6ecf2, roughness: 0.34, metalness: 0.26 }),
  );
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.088, 0.34, 10).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.8 }),
  );
  nose.position.z = -1.68;
  const finGeo = new THREE.BoxGeometry(0.42, 0.02, 0.28);
  const finMat = new THREE.MeshStandardMaterial({ color: teamAccent, roughness: 0.45 });
  const f1 = new THREE.Mesh(finGeo, finMat);
  f1.position.z = 1.1;
  const f2 = f1.clone();
  f2.rotation.z = Math.PI / 2;
  g.add(body, nose, f1, f2);
  return g;
}

export function createTyphoonModel(
  team: TeamId,
  isSoftwareGl: boolean,
  maxAnisotropy = 4,
): TyphoonRig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const teamAccent = team === 'BLUE' ? 0x22a6f2 : 0xe5484d;
  const hullTex = track(createTyphoonTexture(team, maxAnisotropy));

  const hullMat = track(
    new THREE.MeshStandardMaterial({ map: hullTex, roughness: 0.42, metalness: 0.38 }),
  );
  const radomeMat = track(
    new THREE.MeshStandardMaterial({ color: 0x3b434d, roughness: 0.38, metalness: 0.3 }),
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1c222b, roughness: 0.24, metalness: 0.86 }),
  );
  const titaniumMat = track(
    new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.28, metalness: 0.84 }),
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({ color: teamAccent, roughness: 0.42, metalness: 0.3 }),
  );

  // Lofted slender Typhoon fuselage (-Z forward)
  const fuseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.22, 0.85),
    new THREE.Vector2(0.46, 2.2),
    new THREE.Vector2(0.68, 4.2),
    new THREE.Vector2(0.76, 7.2),
    new THREE.Vector2(0.74, 11.2),
    new THREE.Vector2(0.56, 13.6),
    new THREE.Vector2(0.42, 14.3),
  ];
  const fuseGeo = track(new THREE.LatheGeometry(fuseProfile, 22));
  fuseGeo.rotateX(Math.PI / 2);
  fuseGeo.translate(0, 0.06, -8.3);
  fuseGeo.scale(1.12, 0.82, 1.0);
  fuseGeo.computeVertexNormals();
  const fuseMesh = new THREE.Mesh(fuseGeo, hullMat);
  fuseMesh.castShadow = !isSoftwareGl;
  fuseMesh.receiveShadow = true;
  root.add(fuseMesh);

  const radome = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.28, 2.05, 16).rotateX(-Math.PI / 2)),
    radomeMat,
  );
  radome.position.set(0, 0.04, -7.6);
  root.add(radome);

  // Dorsal spine behind cockpit
  const spineGeo = track(new THREE.CapsuleGeometry(0.27, 5.4, 6, 12).rotateX(Math.PI / 2));
  spineGeo.scale(1.0, 0.64, 1.0);
  const spine = new THREE.Mesh(spineGeo, hullMat);
  spine.position.set(0, 0.48, 0.7);
  root.add(spine);

  // Signature Eurofighter divided ventral twin-chin intake fairing + fan faces
  const fanTex = createCompressorFanTexture(track);
  const fanMat = track(new THREE.MeshBasicMaterial({ map: fanTex }));
  const chinIntake = new THREE.Mesh(track(new THREE.BoxGeometry(1.32, 0.54, 6.2)), hullMat);
  chinIntake.position.set(0, -0.42, -0.2);
  const chinRamp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.66, 1.8, 4).rotateY(Math.PI / 4).rotateX(Math.PI / 2)), hullMat);
  chinRamp.scale.set(1.22, 0.48, 1.0);
  chinRamp.position.set(0, -0.4, -3.55);
  const intakeLip = new THREE.Mesh(track(new THREE.BoxGeometry(1.24, 0.44, 0.16)), darkMetalMat);
  intakeLip.position.set(0, -0.42, -3.32);
  const splitter = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.48, 0.4)), darkMetalMat);
  splitter.position.set(0, -0.42, -3.26);
  root.add(chinIntake, chinRamp, intakeLip, splitter);
  for (const s of [-1, 1]) {
    const fan = new THREE.Mesh(track(new THREE.CircleGeometry(0.22, 12)), fanMat);
    fan.position.set(s * 0.34, -0.42, -3.18);
    root.add(fan);
  }

  // Twin closely-spaced EJ200 exhaust nozzles
  const afterburnerCones: THREE.Mesh[] = [];
  const afterburnerCores: THREE.Mesh[] = [];
  const abMat = track(
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  const coreMat = track(
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  const coneGeo = track(new THREE.ConeGeometry(0.37, 3.3, 12).rotateX(Math.PI / 2).translate(0, 0, 1.65));
  const coreGeo = track(new THREE.ConeGeometry(0.21, 1.8, 10).rotateX(Math.PI / 2).translate(0, 0, 0.9));

  for (const s of [-1, 1]) {
    const noz = createFeatheredNozzleGroup(0.39, 0.92, track, darkMetalMat, titaniumMat);
    noz.position.set(s * 0.38, 0.04, 5.7);
    const ab = new THREE.Mesh(coneGeo, abMat);
    ab.position.set(s * 0.38, 0.04, 6.15);
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.set(s * 0.38, 0.04, 6.15);
    root.add(noz, ab, core);
    afterburnerCones.push(ab);
    afterburnerCores.push(core);
  }

  // Flush Framed Bubble Canopy & Pilot
  const { canopyMesh, pilotGroup } = addDetailedCockpitAssembly(
    {
      root,
      center: [0, 0.48, -3.8],
      length: 2.7,
      width: 0.78,
      height: 0.56,
      style: 'FRAMED',
      isSoftwareGl,
    },
    track,
  );

  // Signature Eurofighter nose-mounted foreplane canards (far forward ahead of cockpit!)
  const canardGeo = createExtrudedAirfoil(
    [
      [0, 0.48],
      [1.48, -0.32],
      [1.48, -0.8],
      [0, -0.45],
    ],
    0.06,
    track,
    0.015,
  );

  const leftCanard = new THREE.Mesh(canardGeo, hullMat);
  leftCanard.scale.x = -1;
  leftCanard.position.set(-0.42, 0.04, -5.85);
  const rightCanard = new THREE.Mesh(canardGeo, hullMat);
  rightCanard.position.set(0.42, 0.04, -5.85);
  root.add(leftCanard, rightCanard);

  // Cropped-delta Typhoon wing + signature wingtip DASS ECM pods
  const wingGeo = createExtrudedAirfoil(
    [
      [0.64, 2.45],
      [4.95, -1.55],
      [4.95, -2.55],
      [0.64, -2.35],
    ],
    0.11,
    track,
    0.02,
  );

  const rightWing = new THREE.Mesh(wingGeo, hullMat);
  rightWing.position.set(0, -0.05, 1.35);
  rightWing.castShadow = !isSoftwareGl;
  const leftWing = rightWing.clone();
  leftWing.scale.x = -1;
  root.add(leftWing, rightWing);

  // Signature Wingtip DASS pods aligned along wingtip chord
  const ecmGeo = track(new THREE.CylinderGeometry(0.1, 0.1, 2.25, 10).rotateX(Math.PI / 2));
  const leftEcm = new THREE.Mesh(ecmGeo, darkMetalMat);
  leftEcm.position.set(-5.02, -0.05, 3.35);
  const rightEcm = new THREE.Mesh(ecmGeo, darkMetalMat);
  rightEcm.position.set(5.02, -0.05, 3.35);
  root.add(leftEcm, rightEcm);
  addWingtipNavLights(root, [-5.08, -0.05, 3.5], [5.08, -0.05, 3.5], track, 0.075);

  // Elevons flush on trailing edge
  const elevonGeo = track(new THREE.BoxGeometry(2.9, 0.07, 0.54));
  const leftElevon = new THREE.Mesh(elevonGeo, hullMat);
  leftElevon.position.set(-2.75, -0.05, 3.8);
  const rightElevon = new THREE.Mesh(elevonGeo, hullMat);
  rightElevon.position.set(2.75, -0.05, 3.8);
  root.add(leftElevon, rightElevon);

  // Tall swept single tail fin with top DASS sensor fairing & rudder
  const finGeo = createExtrudedVerticalFin(
    [
      [0, 0],
      [2.4, 0],
      [3.05, 2.4],
      [2.02, 2.4],
      [0.24, 0.35],
    ],
    0.09,
    track,
    0.02,
  );
  const finMesh = new THREE.Mesh(finGeo, hullMat);
  finMesh.position.set(0, 0.44, 2.25);
  finMesh.castShadow = !isSoftwareGl;

  const finPod = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.24, 1.08)), accentMat);
  finPod.position.set(0, 2.84, 4.78);
  const rudder = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 1.68, 0.46)), hullMat);
  rudder.position.set(0, 1.56, 5.02);
  root.add(finMesh, finPod, rudder);

  // Semi-recessed Meteor + Underwing Missiles
  const missileMeshes: THREE.Group[] = [];
  const mounts: Array<[number, number, number]> = [
    [-0.78, -0.72, 0.65],
    [0.78, -0.72, 0.65],
    [-2.25, -0.24, 1.75],
    [2.25, -0.24, 1.75],
    [-3.45, -0.24, 2.45],
    [3.45, -0.24, 2.45],
  ];
  for (const [mx, my, mz] of mounts) {
    const m = createMeteorMissileMesh(teamAccent);
    m.position.set(mx, my, mz);
    root.add(m);
    missileMeshes.push(m);
  }

  // Underwing Paveway IV / Storm Shadow Ordnance
  const bombMeshes: THREE.Group[] = [];
  const bombMounts: Array<[number, number, number]> = [
    [-1.65, -0.32, 1.35],
    [1.65, -0.32, 1.35],
    [-2.85, -0.32, 2.05],
    [2.85, -0.32, 2.05],
  ];
  for (const [bx, by, bz] of bombMounts) {
    const b = createDetailedBombMesh('GBU', team, track);
    b.position.set(bx, by, bz);
    root.add(b);
    bombMeshes.push(b);
  }

  // Retractable Tricycle Gear
  const gearGroup = new THREE.Group();
  const strutMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.72 }));
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x161a1f, roughness: 0.86 }));

  const noseGearPivot = new THREE.Group();
  noseGearPivot.position.set(0, -0.58, -4.3);
  const noseStrut = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.05, 0.88, 8)), strutMat);
  noseStrut.position.y = -0.44;
  const noseWheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 12).rotateZ(Math.PI / 2)), tireMat);
  noseWheel.position.y = -0.88;
  noseGearPivot.add(noseStrut, noseWheel);

  const leftMainGearPivot = new THREE.Group();
  leftMainGearPivot.position.set(-1.35, -0.28, 1.35);
  const lmStrut = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.07, 1.02, 8)), strutMat);
  lmStrut.position.y = -0.51;
  const lmWheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14).rotateZ(Math.PI / 2)), tireMat);
  lmWheel.position.set(-0.08, -1.04, 0);
  leftMainGearPivot.add(lmStrut, lmWheel);

  const rightMainGearPivot = new THREE.Group();
  rightMainGearPivot.position.set(1.35, -0.28, 1.35);
  const rmStrut = lmStrut.clone();
  const rmWheel = lmWheel.clone();
  rmWheel.position.x = 0.08;
  rightMainGearPivot.add(rmStrut, rmWheel);

  gearGroup.add(noseGearPivot, leftMainGearPivot, rightMainGearPivot);
  root.add(gearGroup);

  return {
    root,
    leftCanard,
    rightCanard,
    leftElevon,
    rightElevon,
    rudder,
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
    leftWingtipLocal: new THREE.Vector3(-5.08, -0.05, 3.5),
    rightWingtipLocal: new THREE.Vector3(5.08, -0.05, 3.5),
    muzzleLocal: new THREE.Vector3(0.75, -0.1, -2.2),
    exhaustLocal: new THREE.Vector3(0, 0.04, 6.25),
    cockpitEyeLocal: new THREE.Vector3(0, 0.9, -3.85),
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function updateTyphoonRigAnimation(
  rig: TyphoonRig,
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
  rig.leftCanard.rotation.x = elev * 0.72 - aileron * 0.16;
  rig.rightCanard.rotation.x = elev * 0.72 + aileron * 0.16;
  rig.leftElevon.rotation.x = -elev * 0.75 - aileron;
  rig.rightElevon.rotation.x = -elev * 0.75 + aileron;
  rig.rudder.rotation.y = -yawInput * 0.42;

  const g = THREE.MathUtils.clamp(gearAmount, 0, 1);
  const retract = 1 - g;
  rig.gearGroup.visible = g > 0.03;
  if (rig.gearGroup.visible) {
    const tuckScale = THREE.MathUtils.clamp(g * 1.45, 0.22, 1);
    rig.noseGearPivot.rotation.x = -retract * 1.48;
    rig.noseGearPivot.position.y = -0.58 + retract * 0.28;
    rig.noseGearPivot.scale.setScalar(tuckScale);

    rig.leftMainGearPivot.rotation.z = retract * 1.42;
    rig.leftMainGearPivot.position.y = -0.28 + retract * 0.24;
    rig.leftMainGearPivot.scale.setScalar(tuckScale);

    rig.rightMainGearPivot.rotation.z = -retract * 1.42;
    rig.rightMainGearPivot.position.y = -0.28 + retract * 0.24;
    rig.rightMainGearPivot.scale.setScalar(tuckScale);
  }

  for (let i = 0; i < rig.missileMeshes.length; i++) {
    rig.missileMeshes[i].visible = i < missilesRemaining;
  }
  for (let i = 0; i < rig.bombMeshes.length; i++) {
    rig.bombMeshes[i].visible = i < bombsRemaining;
  }

  const flicker = 0.92 + Math.sin(time * 51) * 0.08 + Math.cos(time * 75) * 0.05;
  const thrustScale = afterburner ? 1.5 * flicker : Math.max(0.2, throttle * 0.6 * flicker);
  for (const cone of rig.afterburnerCones) {
    cone.visible = throttle > 0.14 || afterburner;
    cone.scale.set(afterburner ? 1.04 : 0.7, afterburner ? 1.04 : 0.7, thrustScale);
  }
  for (const core of rig.afterburnerCores) {
    core.visible = afterburner || throttle > 0.54;
    core.scale.set(afterburner ? 0.98 : 0.64, afterburner ? 0.98 : 0.64, thrustScale * 0.95);
  }

  rig.pilotGroup.visible = !isCockpitView;
  rig.canopyMesh.visible = !isCockpitView;
}
