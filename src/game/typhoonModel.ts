import * as THREE from 'three';
import type { TeamId } from '../shared/protocol';
import {
  addDetailedCockpitAssembly,
  addWingtipNavLights,
  createDetailedBombMesh,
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

  // Main fuselage
  const centerBody = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.64, 0.78, 7.8, 14).rotateX(Math.PI / 2)),
    hullMat,
  );
  centerBody.scale.set(1.18, 0.88, 1);
  centerBody.position.set(0, 0.1, 0.45);
  centerBody.castShadow = !isSoftwareGl;
  root.add(centerBody);

  const fwdNose = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.25, 0.64, 3.6, 14).rotateX(Math.PI / 2)),
    hullMat,
  );
  fwdNose.scale.set(1.0, 0.88, 1);
  fwdNose.position.set(0, 0.08, -5.05);
  root.add(fwdNose);

  const radome = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.26, 1.9, 14).rotateX(-Math.PI / 2)),
    radomeMat,
  );
  radome.position.set(0, 0.06, -7.78);
  root.add(radome);

  // Signature Eurofighter rectangular twin-barrel chin/belly intake box
  const chinIntake = new THREE.Mesh(track(new THREE.BoxGeometry(1.42, 0.62, 5.2)), hullMat);
  chinIntake.position.set(0, -0.48, -0.6);
  const intakeLip = new THREE.Mesh(track(new THREE.BoxGeometry(1.3, 0.52, 0.14)), darkMetalMat);
  intakeLip.position.set(0, -0.48, -3.22);
  const splitter = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.56, 0.35)), darkMetalMat);
  splitter.position.set(0, -0.48, -3.15);
  root.add(chinIntake, intakeLip, splitter);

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
    noz.position.set(s * 0.38, 0.06, 4.7);
    const ab = new THREE.Mesh(coneGeo, abMat);
    ab.position.set(s * 0.38, 0.06, 5.15);
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.set(s * 0.38, 0.06, 5.15);
    root.add(noz, ab, core);
    afterburnerCones.push(ab);
    afterburnerCores.push(core);
  }

  // Framed HUD Canopy & Pilot
  const { canopyMesh, pilotGroup } = addDetailedCockpitAssembly(
    {
      root,
      center: [0, 0.68, -3.55],
      length: 2.75,
      width: 0.84,
      height: 0.68,
      isSoftwareGl,
    },
    track,
  );

  // Signature Eurofighter nose-mounted foreplane canards (far forward ahead of cockpit!)
  const canardShape = new THREE.Shape();
  canardShape.moveTo(0, 0.45);
  canardShape.lineTo(1.52, -0.28);
  canardShape.lineTo(1.52, -0.78);
  canardShape.lineTo(0, -0.45);
  canardShape.closePath();
  const canardGeo = track(new THREE.ExtrudeGeometry(canardShape, { depth: 0.06, bevelEnabled: false }));
  canardGeo.rotateX(Math.PI / 2);

  const leftCanard = new THREE.Mesh(canardGeo, hullMat);
  leftCanard.scale.x = -1;
  leftCanard.position.set(-0.34, 0.06, -5.65);
  const rightCanard = new THREE.Mesh(canardGeo, hullMat);
  rightCanard.position.set(0.34, 0.06, -5.65);
  root.add(leftCanard, rightCanard);

  // Cropped-delta Typhoon wing + signature wingtip DASS ECM pods
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 2.2);
  wingShape.lineTo(4.78, -1.25);
  wingShape.lineTo(4.78, -2.25);
  wingShape.lineTo(0, -2.2);
  wingShape.closePath();
  const wingGeo = track(new THREE.ExtrudeGeometry(wingShape, { depth: 0.1, bevelEnabled: false }));
  wingGeo.rotateX(Math.PI / 2);

  const leftWing = new THREE.Mesh(wingGeo, hullMat);
  leftWing.scale.x = -1;
  leftWing.position.set(-0.74, -0.04, 1.35);
  const rightWing = new THREE.Mesh(wingGeo, hullMat);
  rightWing.position.set(0.74, -0.04, 1.35);
  root.add(leftWing, rightWing);

  // Signature Wingtip DASS pods
  const ecmGeo = track(new THREE.CylinderGeometry(0.11, 0.11, 2.35, 10).rotateX(Math.PI / 2));
  const leftEcm = new THREE.Mesh(ecmGeo, darkMetalMat);
  leftEcm.position.set(-5.55, -0.04, 3.0);
  const rightEcm = new THREE.Mesh(ecmGeo, darkMetalMat);
  rightEcm.position.set(5.55, -0.04, 3.0);
  root.add(leftEcm, rightEcm);
  addWingtipNavLights(root, [-5.58, -0.04, 3.8], [5.58, -0.04, 3.8], track, 0.075);

  // Elevons
  const elevonGeo = track(new THREE.BoxGeometry(2.85, 0.07, 0.56));
  const leftElevon = new THREE.Mesh(elevonGeo, hullMat);
  leftElevon.position.set(-2.9, -0.04, 3.6);
  const rightElevon = new THREE.Mesh(elevonGeo, hullMat);
  rightElevon.position.set(2.9, -0.04, 3.6);
  root.add(leftElevon, rightElevon);

  // Tall swept single tail fin with top DASS sensor fairing
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(2.35, 0);
  finShape.lineTo(2.95, 2.35);
  finShape.lineTo(1.95, 2.35);
  finShape.closePath();
  const finGeo = track(new THREE.ExtrudeGeometry(finShape, { depth: 0.09, bevelEnabled: false }));
  finGeo.rotateY(Math.PI / 2);
  const finMesh = new THREE.Mesh(finGeo, hullMat);
  finMesh.position.set(-0.045, 0.45, 2.3);

  const finPod = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.24, 1.05)), accentMat);
  finPod.position.set(0, 2.78, 4.75);
  const rudder = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 1.65, 0.46)), hullMat);
  rudder.position.set(0, 1.4, 4.95);
  root.add(finMesh, finPod, rudder);

  // Semi-recessed Meteor + Underwing Missiles
  const missileMeshes: THREE.Group[] = [];
  const mounts: Array<[number, number, number]> = [
    [-0.78, -0.78, 0.65],
    [0.78, -0.78, 0.65],
    [-2.5, -0.24, 1.75],
    [2.5, -0.24, 1.75],
    [-3.75, -0.24, 2.35],
    [3.75, -0.24, 2.35],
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
    [-1.9, -0.32, 1.35],
    [1.9, -0.32, 1.35],
    [-3.1, -0.32, 1.95],
    [3.1, -0.32, 1.95],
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
    leftWingtipLocal: new THREE.Vector3(-5.55, -0.04, 3.9),
    rightWingtipLocal: new THREE.Vector3(5.55, -0.04, 3.9),
    muzzleLocal: new THREE.Vector3(0.75, -0.1, -2.2),
    exhaustLocal: new THREE.Vector3(0, 0.06, 5.25),
    cockpitEyeLocal: new THREE.Vector3(0, 1.02, -3.62),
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
