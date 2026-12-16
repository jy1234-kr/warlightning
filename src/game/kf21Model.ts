import * as THREE from 'three';
import type { TeamId } from '../shared/protocol';
import {
  addDetailedCockpitAssembly,
  addWingtipNavLights,
  createDetailedBombMesh,
  createFeatheredNozzleGroup,
} from './aircraftPartHelpers';

export interface Kf21Rig {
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

function createBoramaeTexture(team: TeamId, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // ROKAF KF-21 two-tone stealth ghost gray
  ctx.fillStyle = team === 'BLUE' ? '#606b78' : '#595f68';
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = team === 'BLUE' ? '#46515e' : '#40454e';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(340, 0);
  ctx.lineTo(180, 260);
  ctx.lineTo(0, 220);
  ctx.closePath();
  ctx.fill();

  // Sawtooth stealth panel seams
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.16)';
  ctx.lineWidth = 1.4;
  for (let p = 0; p < 512; p += 48) {
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(128, p + 18);
    ctx.lineTo(256, p);
    ctx.lineTo(384, p + 18);
    ctx.lineTo(512, p);
    ctx.stroke();
  }

  // ROKAF Boramae subtle accent bar
  ctx.fillStyle = team === 'BLUE' ? '#38bdf8' : '#f43f5e';
  ctx.fillRect(0, 488, 512, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy || 4);
  return tex;
}

function createBoramaeMissileMesh(teamAccent: number): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.084, 0.084, 2.9, 10).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.34, metalness: 0.28 }),
  );
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.084, 0.32, 10).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.18, metalness: 0.82 }),
  );
  nose.position.z = -1.6;
  const finGeo = new THREE.BoxGeometry(0.38, 0.02, 0.25);
  const finMat = new THREE.MeshStandardMaterial({ color: teamAccent, roughness: 0.45 });
  const f1 = new THREE.Mesh(finGeo, finMat);
  f1.position.z = 1.05;
  const f2 = f1.clone();
  f2.rotation.z = Math.PI / 2;
  g.add(body, nose, f1, f2);
  return g;
}

export function createKf21Model(
  team: TeamId,
  isSoftwareGl: boolean,
  maxAnisotropy = 4,
): Kf21Rig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const teamAccent = team === 'BLUE' ? 0x22a6f2 : 0xe5484d;
  const hullTex = track(createBoramaeTexture(team, maxAnisotropy));

  const hullMat = track(
    new THREE.MeshStandardMaterial({ map: hullTex, roughness: 0.38, metalness: 0.44 }),
  );
  const ramNoseMat = track(
    new THREE.MeshStandardMaterial({ color: 0x323a44, roughness: 0.36, metalness: 0.36 }),
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1b2129, roughness: 0.24, metalness: 0.88 }),
  );
  const titaniumMat = track(
    new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.28, metalness: 0.84 }),
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({ color: teamAccent, roughness: 0.42, metalness: 0.32 }),
  );

  // Faceted stealth diamond-chined fuselage
  const centerBody = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 0.94, 8.2)), hullMat);
  centerBody.position.set(0, 0.08, 0.55);
  centerBody.castShadow = !isSoftwareGl;
  root.add(centerBody);

  // Chined stealth forward fuselage & nose
  const fwdNose = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.28, 0.72, 3.8, 6).rotateX(Math.PI / 2)),
    hullMat,
  );
  fwdNose.scale.set(1.28, 0.78, 1);
  fwdNose.position.set(0, 0.06, -4.95);
  root.add(fwdNose);

  // Side stealth chines running along nose
  const chineGeo = track(new THREE.BoxGeometry(2.2, 0.1, 4.4));
  const chinePlate = new THREE.Mesh(chineGeo, hullMat);
  chinePlate.position.set(0, 0.06, -3.55);
  root.add(chinePlate);

  const radome = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.29, 2.05, 6).rotateX(-Math.PI / 2)),
    ramNoseMat,
  );
  radome.scale.set(1.24, 0.82, 1);
  radome.position.set(0, 0.04, -7.85);
  root.add(radome);

  // Angled stealth caret side intakes
  for (const s of [-1, 1]) {
    const intake = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.72, 4.0)), hullMat);
    intake.position.set(s * 0.98, 0.0, -0.95);
    intake.rotation.z = s * 0.14;
    const lip = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.64, 0.14)), darkMetalMat);
    lip.position.set(s * 0.98, 0.0, -2.96);
    lip.rotation.set(0.18, s * 0.16, s * 0.14);
    root.add(intake, lip);
  }

  // Twin F414 stealth-shrouded exhausts
  const afterburnerCones: THREE.Mesh[] = [];
  const afterburnerCores: THREE.Mesh[] = [];
  const abMat = track(
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  const coreMat = track(
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  const coneGeo = track(new THREE.ConeGeometry(0.39, 3.4, 12).rotateX(Math.PI / 2).translate(0, 0, 1.7));
  const coreGeo = track(new THREE.ConeGeometry(0.22, 1.9, 10).rotateX(Math.PI / 2).translate(0, 0, 0.95));

  for (const s of [-1, 1]) {
    const noz = createFeatheredNozzleGroup(0.41, 0.96, track, darkMetalMat, titaniumMat);
    noz.position.set(s * 0.45, 0.06, 5.0);
    const ab = new THREE.Mesh(coneGeo, abMat);
    ab.position.set(s * 0.45, 0.06, 5.45);
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.set(s * 0.45, 0.06, 5.45);
    root.add(noz, ab, core);
    afterburnerCones.push(ab);
    afterburnerCores.push(core);
  }

  // Gold-tinted Stealth Framed HUD Canopy & Pilot
  const { canopyMesh, pilotGroup } = addDetailedCockpitAssembly(
    {
      root,
      center: [0, 0.68, -3.65],
      length: 2.85,
      width: 0.84,
      height: 0.68,
      goldTint: true,
      isSoftwareGl,
    },
    track,
  );

  // Stealth trapezoidal wings (aligned sweep angle with horizontal tail)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 1.95);
  wingShape.lineTo(4.75, -0.75);
  wingShape.lineTo(4.75, -2.05);
  wingShape.lineTo(0, -1.85);
  wingShape.closePath();
  const wingGeo = track(new THREE.ExtrudeGeometry(wingShape, { depth: 0.11, bevelEnabled: false }));
  wingGeo.rotateX(Math.PI / 2);

  const leftWing = new THREE.Mesh(wingGeo, hullMat);
  leftWing.scale.x = -1;
  leftWing.position.set(-1.05, 0.08, 0.95);
  const rightWing = new THREE.Mesh(wingGeo, hullMat);
  rightWing.position.set(1.05, 0.08, 0.95);
  root.add(leftWing, rightWing);
  addWingtipNavLights(root, [-5.8, 0.08, 2.5], [5.8, 0.08, 2.5], track, 0.075);

  // Flaperons
  const flapGeo = track(new THREE.BoxGeometry(2.55, 0.07, 0.54));
  const leftFlaperon = new THREE.Mesh(flapGeo, hullMat);
  leftFlaperon.position.set(-3.1, 0.08, 2.8);
  const rightFlaperon = new THREE.Mesh(flapGeo, hullMat);
  rightFlaperon.position.set(3.1, 0.08, 2.8);
  root.add(leftFlaperon, rightFlaperon);

  // Trapezoidal all-moving stabilators
  const stabShape = new THREE.Shape();
  stabShape.moveTo(0, 0.95);
  stabShape.lineTo(2.15, -0.45);
  stabShape.lineTo(2.15, -1.3);
  stabShape.lineTo(0, -1.05);
  stabShape.closePath();
  const stabGeo = track(new THREE.ExtrudeGeometry(stabShape, { depth: 0.08, bevelEnabled: false }));
  stabGeo.rotateX(Math.PI / 2);

  const leftStab = new THREE.Mesh(stabGeo, hullMat);
  leftStab.scale.x = -1;
  leftStab.position.set(-0.92, 0.06, 4.85);
  const rightStab = new THREE.Mesh(stabGeo, hullMat);
  rightStab.position.set(0.92, 0.06, 4.85);
  root.add(leftStab, rightStab);

  // Twin outward-canted stealth vertical tails (canted ~25 deg)
  const vtailShape = new THREE.Shape();
  vtailShape.moveTo(0, 0);
  vtailShape.lineTo(1.95, 0);
  vtailShape.lineTo(2.75, 2.1);
  vtailShape.lineTo(1.65, 2.1);
  vtailShape.closePath();
  const vtailGeo = track(new THREE.ExtrudeGeometry(vtailShape, { depth: 0.09, bevelEnabled: false }));
  vtailGeo.rotateY(Math.PI / 2);
  const rudderGeo = track(new THREE.BoxGeometry(0.08, 1.38, 0.45));

  const leftFinGroup = new THREE.Group();
  leftFinGroup.position.set(-0.88, 0.38, 2.95);
  leftFinGroup.rotation.z = 0.43;
  const leftVtail = new THREE.Mesh(vtailGeo, hullMat);
  const leftTip = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.2, 0.98)), accentMat);
  leftTip.position.set(-0.04, 2.02, 2.18);
  const leftRudder = new THREE.Mesh(rudderGeo, hullMat);
  leftRudder.position.set(-0.04, 0.9, 2.25);
  leftFinGroup.add(leftVtail, leftTip, leftRudder);

  const rightFinGroup = new THREE.Group();
  rightFinGroup.position.set(0.88, 0.38, 2.95);
  rightFinGroup.rotation.z = -0.43;
  const rightVtail = new THREE.Mesh(vtailGeo, hullMat);
  const rightTip = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.2, 0.98)), accentMat);
  rightTip.position.set(0.04, 2.02, 2.18);
  const rightRudder = new THREE.Mesh(rudderGeo, hullMat);
  rightRudder.position.set(0.04, 0.9, 2.25);
  rightFinGroup.add(rightVtail, rightTip, rightRudder);
  root.add(leftFinGroup, rightFinGroup);

  // 4 semi-recessed conformal belly Meteor missiles + 2 underwing pylons
  const missileMeshes: THREE.Group[] = [];
  const mounts: Array<[number, number, number]> = [
    [-0.45, -0.42, 0.25],
    [0.45, -0.42, 0.25],
    [-0.45, -0.42, 2.65],
    [0.45, -0.42, 2.65],
    [-2.85, -0.22, 1.5],
    [2.85, -0.22, 1.5],
  ];
  for (const [mx, my, mz] of mounts) {
    const m = createBoramaeMissileMesh(teamAccent);
    m.position.set(mx, my, mz);
    root.add(m);
    missileMeshes.push(m);
  }

  // Underwing JDAM / KGGB Strike Bombs
  const bombMeshes: THREE.Group[] = [];
  const bombMounts: Array<[number, number, number]> = [
    [-2.05, -0.32, 1.15],
    [2.05, -0.32, 1.15],
    [-3.55, -0.3, 1.85],
    [3.55, -0.3, 1.85],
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
  noseGearPivot.position.set(0, -0.34, -4.45);
  const noseStrut = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.05, 0.96, 8)), strutMat);
  noseStrut.position.y = -0.48;
  const noseWheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.23, 0.23, 0.18, 12).rotateZ(Math.PI / 2)), tireMat);
  noseWheel.position.y = -0.96;
  noseGearPivot.add(noseStrut, noseWheel);

  const leftMainGearPivot = new THREE.Group();
  leftMainGearPivot.position.set(-1.35, -0.28, 1.25);
  const lmStrut = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.07, 1.02, 8)), strutMat);
  lmStrut.position.y = -0.5;
  const lmWheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14).rotateZ(Math.PI / 2)), tireMat);
  lmWheel.position.set(-0.08, -1.04, 0);
  leftMainGearPivot.add(lmStrut, lmWheel);

  const rightMainGearPivot = new THREE.Group();
  rightMainGearPivot.position.set(1.35, -0.28, 1.25);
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
    leftWingtipLocal: new THREE.Vector3(-5.8, 0.08, 2.7),
    rightWingtipLocal: new THREE.Vector3(5.8, 0.08, 2.7),
    muzzleLocal: new THREE.Vector3(-0.72, 0.28, -3.1),
    exhaustLocal: new THREE.Vector3(0, 0.06, 5.55),
    cockpitEyeLocal: new THREE.Vector3(0, 1.04, -3.72),
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function updateKf21RigAnimation(
  rig: Kf21Rig,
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
    rig.noseGearPivot.position.y = -0.34 + retract * 0.25;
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

  const flicker = 0.92 + Math.sin(time * 48) * 0.08 + Math.cos(time * 72) * 0.05;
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
