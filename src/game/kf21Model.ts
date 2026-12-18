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

  // Sculpted Chined Stealth Boramae Fuselage (LatheGeometry + sharp lateral stealth chine fairings)
  const fuseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.24, 0.85),
    new THREE.Vector2(0.56, 2.3),
    new THREE.Vector2(0.84, 4.4),
    new THREE.Vector2(1.02, 7.6),
    new THREE.Vector2(1.0, 11.8),
    new THREE.Vector2(0.72, 15.2),
  ];
  const fuseGeo = track(new THREE.LatheGeometry(fuseProfile, 20));
  fuseGeo.rotateX(Math.PI / 2);
  fuseGeo.translate(0, 0.04, -8.3);
  fuseGeo.scale(1.36, 0.62, 1.0);
  fuseGeo.computeVertexNormals();
  const centerBody = new THREE.Mesh(fuseGeo, hullMat);
  centerBody.castShadow = !isSoftwareGl;
  centerBody.receiveShadow = true;
  root.add(centerBody);

  // Chined sharp stealth nose & side strake shelf
  const chineGeo = createExtrudedAirfoil(
    [
      [0, 8.2],
      [0.88, 5.1],
      [1.34, 2.3],
      [1.38, -1.6],
      [0, -1.6],
    ],
    0.1,
    track,
    0.018,
  );
  const rChine = new THREE.Mesh(chineGeo, hullMat);
  rChine.position.set(0, -0.02, -0.2);
  const lChine = rChine.clone();
  lChine.scale.x = -1;
  root.add(rChine, lChine);

  const radome = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.32, 2.0, 8).rotateX(-Math.PI / 2)),
    ramNoseMat,
  );
  radome.scale.set(1.24, 0.72, 1);
  radome.position.set(0, 0.02, -7.45);
  root.add(radome);

  // Dorsal spine fairing behind cockpit
  const spineGeo = track(new THREE.CapsuleGeometry(0.32, 5.4, 6, 12).rotateX(Math.PI / 2));
  spineGeo.scale(1.05, 0.62, 1.0);
  const spine = new THREE.Mesh(spineGeo, hullMat);
  spine.position.set(0, 0.44, 0.8);
  root.add(spine);

  // Angled stealth caret side intakes with dark interior & recessed fan blades
  const fanTex = createCompressorFanTexture(track);
  const fanMat = track(new THREE.MeshBasicMaterial({ map: fanTex }));
  const intakeGeo = track(new THREE.BoxGeometry(0.76, 0.62, 5.0));
  const lipGeo = track(new THREE.BoxGeometry(0.74, 0.58, 0.22));
  const fanGeo = track(new THREE.CircleGeometry(0.24, 14));
  for (const s of [-1, 1]) {
    const intake = new THREE.Mesh(intakeGeo, hullMat);
    intake.position.set(s * 0.94, -0.14, 0.25);
    intake.rotation.z = s * 0.14;
    const lip = new THREE.Mesh(lipGeo, darkMetalMat);
    lip.position.set(s * 0.96, -0.14, -2.35);
    lip.rotation.set(0.24, s * -0.16, s * 0.14);
    const fan = new THREE.Mesh(fanGeo, fanMat);
    fan.position.set(s * 0.94, -0.14, -2.14);
    root.add(intake, lip, fan);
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
    noz.position.set(s * 0.45, 0.04, 6.2);
    const ab = new THREE.Mesh(coneGeo, abMat);
    ab.position.set(s * 0.45, 0.04, 6.65);
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.set(s * 0.45, 0.04, 6.65);
    root.add(noz, ab, core);
    afterburnerCones.push(ab);
    afterburnerCores.push(core);
  }

  // Gold-tinted Stealth Flush Teardrop Canopy & Pilot
  const { canopyMesh, pilotGroup } = addDetailedCockpitAssembly(
    {
      root,
      center: [0, 0.46, -3.95],
      length: 2.8,
      width: 0.8,
      height: 0.56,
      goldTint: true,
      style: 'STEALTH',
      isSoftwareGl,
    },
    track,
  );

  // Stealth trapezoidal wings (aligned sweep angle with horizontal tail)
  const wingGeo = createExtrudedAirfoil(
    [
      [0.95, 2.05],
      [5.65, -0.95],
      [5.65, -2.05],
      [1.0, -1.95],
    ],
    0.12,
    track,
    0.02,
  );

  const rightWing = new THREE.Mesh(wingGeo, hullMat);
  rightWing.position.set(0, 0.02, 0.95);
  rightWing.castShadow = !isSoftwareGl;
  const leftWing = rightWing.clone();
  leftWing.scale.x = -1;
  root.add(leftWing, rightWing);
  addWingtipNavLights(root, [-5.68, 0.02, 2.45], [5.68, 0.02, 2.45], track, 0.075);

  // Flaperons flush on trailing edge
  const flapGeo = track(new THREE.BoxGeometry(2.65, 0.07, 0.52));
  const leftFlaperon = new THREE.Mesh(flapGeo, hullMat);
  leftFlaperon.position.set(-3.15, 0.02, 2.95);
  const rightFlaperon = new THREE.Mesh(flapGeo, hullMat);
  rightFlaperon.position.set(3.15, 0.02, 2.95);
  root.add(leftFlaperon, rightFlaperon);

  // Trapezoidal all-moving stabilators
  const stabGeo = createExtrudedAirfoil(
    [
      [0.85, 0.95],
      [3.05, -0.55],
      [3.05, -1.35],
      [0.9, -1.05],
    ],
    0.08,
    track,
    0.018,
  );

  const rightStab = new THREE.Mesh(stabGeo, hullMat);
  rightStab.position.set(0, 0.04, 5.25);
  const leftStab = rightStab.clone();
  leftStab.scale.x = -1;
  root.add(leftStab, rightStab);

  // Twin outward-canted stealth vertical tails (canted ~25 deg)
  const vtailGeo = createExtrudedVerticalFin(
    [
      [0, 0],
      [2.05, 0],
      [2.75, 2.1],
      [1.65, 2.1],
      [0.2, 0.25],
    ],
    0.09,
    track,
    0.02,
  );
  const rudderGeo = track(new THREE.BoxGeometry(0.08, 1.42, 0.45));

  const leftFinGroup = new THREE.Group();
  leftFinGroup.position.set(-0.88, 0.28, 3.25);
  leftFinGroup.rotation.z = 0.43;
  const leftVtail = new THREE.Mesh(vtailGeo, hullMat);
  const leftTip = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.2, 1.05)), accentMat);
  leftTip.position.set(0, 2.02, 2.2);
  const leftRudder = new THREE.Mesh(rudderGeo, hullMat);
  leftRudder.position.set(0, 1.05, 2.38);
  leftFinGroup.add(leftVtail, leftTip, leftRudder);

  const rightFinGroup = new THREE.Group();
  rightFinGroup.position.set(0.88, 0.28, 3.25);
  rightFinGroup.rotation.z = -0.43;
  const rightVtail = new THREE.Mesh(vtailGeo, hullMat);
  const rightTip = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.2, 1.05)), accentMat);
  rightTip.position.set(0, 2.02, 2.2);
  const rightRudder = new THREE.Mesh(rudderGeo, hullMat);
  rightRudder.position.set(0, 1.05, 2.38);
  rightFinGroup.add(rightVtail, rightTip, rightRudder);
  root.add(leftFinGroup, rightFinGroup);

  // 4 semi-recessed conformal belly Meteor missiles + 2 underwing pylons
  const missileMeshes: THREE.Group[] = [];
  const mounts: Array<[number, number, number]> = [
    [-0.45, -0.42, 0.25],
    [0.45, -0.42, 0.25],
    [-0.45, -0.42, 2.65],
    [0.45, -0.42, 2.65],
    [-2.75, -0.24, 1.6],
    [2.75, -0.24, 1.6],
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
    [-1.95, -0.32, 1.25],
    [1.95, -0.32, 1.25],
    [-3.55, -0.3, 1.95],
    [3.55, -0.3, 1.95],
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
    leftWingtipLocal: new THREE.Vector3(-5.68, 0.02, 2.45),
    rightWingtipLocal: new THREE.Vector3(5.68, 0.02, 2.45),
    muzzleLocal: new THREE.Vector3(-0.72, 0.24, -3.1),
    exhaustLocal: new THREE.Vector3(0, 0.04, 6.75),
    cockpitEyeLocal: new THREE.Vector3(0, 0.88, -4.0),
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
