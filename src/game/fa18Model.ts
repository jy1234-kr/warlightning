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

  ctx.fillStyle = team === 'BLUE' ? '#95a0ac' : '#858d96';
  ctx.fillRect(0, 0, 512, 512);

  // Darker upper dorsal ghost gray patches
  ctx.fillStyle = team === 'BLUE' ? '#707d8b' : '#68717a';
  ctx.fillRect(0, 0, 512, 175);
  ctx.fillRect(140, 220, 230, 140);

  // Panel lines & rivets
  ctx.strokeStyle = 'rgba(24, 32, 42, 0.28)';
  ctx.lineWidth = 1.2;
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

  // Navy squadron accent bar
  ctx.fillStyle = team === 'BLUE' ? '#1d4ed8' : '#b91c1c';
  ctx.fillRect(0, 480, 512, 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy || 4);
  return tex;
}

function createNavyMissileMesh(teamAccent: number): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.078, 0.078, 2.35, 10).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xe6ecf2, roughness: 0.34, metalness: 0.25 }),
  );
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.078, 0.3, 10).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.8 }),
  );
  nose.position.z = -1.32;
  const finGeo = new THREE.BoxGeometry(0.4, 0.02, 0.24);
  const finMat = new THREE.MeshStandardMaterial({ color: teamAccent, roughness: 0.45 });
  const f1 = new THREE.Mesh(finGeo, finMat);
  f1.position.z = 0.86;
  const f2 = f1.clone();
  f2.rotation.z = Math.PI / 2;
  g.add(body, nose, f1, f2);
  return g;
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
    new THREE.MeshStandardMaterial({ map: hullTex, roughness: 0.44, metalness: 0.36 }),
  );
  const radomeMat = track(
    new THREE.MeshStandardMaterial({ color: 0x3f4954, roughness: 0.42, metalness: 0.28 }),
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e2630, roughness: 0.24, metalness: 0.86 }),
  );
  const titaniumMat = track(
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.28, metalness: 0.84 }),
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({ color: teamAccent, roughness: 0.42, metalness: 0.32 }),
  );

  // Sculpted Lofted Hornet Fuselage (-Z forward)
  const fuseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.22, 0.85),
    new THREE.Vector2(0.46, 2.2),
    new THREE.Vector2(0.68, 4.1),
    new THREE.Vector2(0.8, 6.8),
    new THREE.Vector2(0.76, 10.8),
    new THREE.Vector2(0.58, 13.8),
  ];
  const fuseGeo = track(new THREE.LatheGeometry(fuseProfile, 22));
  fuseGeo.rotateX(Math.PI / 2);
  fuseGeo.translate(0, 0.04, -8.1);
  fuseGeo.scale(1.22, 0.8, 1.0);
  fuseGeo.computeVertexNormals();
  const fuseMesh = new THREE.Mesh(fuseGeo, hullMat);
  fuseMesh.castShadow = !isSoftwareGl;
  fuseMesh.receiveShadow = true;
  root.add(fuseMesh);

  const radome = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.27, 1.95, 16).rotateX(-Math.PI / 2)),
    radomeMat,
  );
  radome.position.set(0, 0.02, -7.35);
  root.add(radome);

  // Dorsal spine behind canopy
  const spineGeo = track(new THREE.CapsuleGeometry(0.3, 5.2, 6, 12).rotateX(Math.PI / 2));
  spineGeo.scale(1.02, 0.64, 1.0);
  const spine = new THREE.Mesh(spineGeo, hullMat);
  spine.position.set(0, 0.44, 0.65);
  root.add(spine);

  // Signature F/A-18C LERX (sweeping smoothly forward beside canopy to wing root)
  const lerxGeo = createExtrudedAirfoil(
    [
      [0.44, 4.65],
      [0.82, 2.85],
      [1.42, 1.05],
      [1.52, -0.75],
      [0.52, -0.75],
    ],
    0.13,
    track,
    0.02,
  );

  const rightLerx = new THREE.Mesh(lerxGeo, hullMat);
  rightLerx.position.set(0, 0.08, 0.05);
  const leftLerx = rightLerx.clone();
  leftLerx.scale.x = -1;
  root.add(leftLerx, rightLerx);

  // Rounded-kidney engine intakes beneath LERX with dark cavity & compressor fan
  const fanTex = createCompressorFanTexture(track);
  const fanMat = track(new THREE.MeshBasicMaterial({ map: fanTex }));
  const intakeGeo = track(new THREE.CylinderGeometry(0.36, 0.4, 4.2, 14).rotateX(Math.PI / 2));
  const lipGeo = track(new THREE.CylinderGeometry(0.35, 0.35, 0.14, 14).rotateX(Math.PI / 2));
  const fanGeo = track(new THREE.CircleGeometry(0.24, 14));
  for (const s of [-1, 1]) {
    const intake = new THREE.Mesh(intakeGeo, hullMat);
    intake.scale.set(1.05, 0.86, 1);
    intake.position.set(s * 0.9, -0.14, 0.15);
    const lip = new THREE.Mesh(lipGeo, darkMetalMat);
    lip.scale.set(1.02, 0.82, 1);
    lip.position.set(s * 0.9, -0.14, -1.96);
    const fan = new THREE.Mesh(fanGeo, fanMat);
    fan.position.set(s * 0.9, -0.14, -1.84);
    root.add(intake, lip, fan);
  }

  // Twin closely-coupled aft engine nacelles + exhausts
  const afterburnerCones: THREE.Mesh[] = [];
  const afterburnerCores: THREE.Mesh[] = [];
  const abMat = track(
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.86, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  const coreMat = track(
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.94, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  const coneGeo = track(new THREE.ConeGeometry(0.38, 3.2, 12).rotateX(Math.PI / 2).translate(0, 0, 1.6));
  const coreGeo = track(new THREE.ConeGeometry(0.22, 1.8, 10).rotateX(Math.PI / 2).translate(0, 0, 0.9));

  for (const s of [-1, 1]) {
    const nac = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.46, 0.44, 3.8, 12).rotateX(Math.PI / 2)),
      hullMat,
    );
    nac.position.set(s * 0.44, 0.04, 3.45);
    const noz = createFeatheredNozzleGroup(0.39, 0.9, track, darkMetalMat, titaniumMat);
    noz.position.set(s * 0.44, 0.04, 5.55);
    const ab = new THREE.Mesh(coneGeo, abMat);
    ab.position.set(s * 0.44, 0.04, 5.95);
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.set(s * 0.44, 0.04, 5.95);
    root.add(nac, noz, ab, core);
    afterburnerCones.push(ab);
    afterburnerCores.push(core);
  }

  // Flush Framed Bubble Canopy & Pilot
  const { canopyMesh, pilotGroup } = addDetailedCockpitAssembly(
    {
      root,
      center: [0, 0.46, -3.75],
      length: 2.75,
      width: 0.78,
      height: 0.56,
      style: 'FRAMED',
      isSoftwareGl,
    },
    track,
  );

  // Trapezoidal Hornet main wings + wingtip launcher rails
  const wingGeo = createExtrudedAirfoil(
    [
      [0.85, 1.35],
      [5.55, -0.35],
      [5.55, -1.55],
      [0.9, -1.45],
    ],
    0.12,
    track,
    0.02,
  );

  const rightWing = new THREE.Mesh(wingGeo, hullMat);
  rightWing.position.set(0, 0.02, 0.85);
  rightWing.castShadow = !isSoftwareGl;
  const leftWing = rightWing.clone();
  leftWing.scale.x = -1;
  root.add(leftWing, rightWing);

  // Wingtip launch rails flush on wingtips
  const railGeo = track(new THREE.BoxGeometry(0.12, 0.09, 2.05));
  const leftRail = new THREE.Mesh(railGeo, darkMetalMat);
  leftRail.position.set(-5.6, 0.02, 1.75);
  const rightRail = new THREE.Mesh(railGeo, darkMetalMat);
  rightRail.position.set(5.6, 0.02, 1.75);
  root.add(leftRail, rightRail);
  addWingtipNavLights(root, [-5.66, 0.02, 2.25], [5.66, 0.02, 2.25], track, 0.075);

  // Flaperons flush on trailing edge
  const flapGeo = track(new THREE.BoxGeometry(2.45, 0.07, 0.54));
  const leftFlaperon = new THREE.Mesh(flapGeo, hullMat);
  leftFlaperon.position.set(-3.1, 0.02, 2.34);
  const rightFlaperon = new THREE.Mesh(flapGeo, hullMat);
  rightFlaperon.position.set(3.1, 0.02, 2.34);
  root.add(leftFlaperon, rightFlaperon);

  // All-moving horizontal stabilators
  const stabGeo = createExtrudedAirfoil(
    [
      [0.72, 0.85],
      [2.85, -0.35],
      [2.85, -1.15],
      [0.75, -0.92],
    ],
    0.08,
    track,
    0.018,
  );

  const rightStab = new THREE.Mesh(stabGeo, hullMat);
  rightStab.position.set(0, 0.02, 4.95);
  const leftStab = rightStab.clone();
  leftStab.scale.x = -1;
  root.add(leftStab, rightStab);

  // Signature twin outward-canted Hornet vertical tails (canted 20 deg, set ahead of stabs)
  const vtailGeo = createExtrudedVerticalFin(
    [
      [0, 0],
      [1.75, 0],
      [2.45, 2.05],
      [1.45, 2.05],
      [0.2, 0.25],
    ],
    0.09,
    track,
    0.02,
  );

  const rudderGeo = track(new THREE.BoxGeometry(0.08, 1.38, 0.45));
  const leftFinGroup = new THREE.Group();
  leftFinGroup.position.set(-0.78, 0.34, 2.85);
  leftFinGroup.rotation.z = 0.35;
  const leftVtail = new THREE.Mesh(vtailGeo, hullMat);
  const leftTip = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.24, 1.0)), accentMat);
  leftTip.position.set(0, 1.98, 1.95);
  const leftRudder = new THREE.Mesh(rudderGeo, hullMat);
  leftRudder.position.set(0, 0.96, 2.12);
  leftFinGroup.add(leftVtail, leftTip, leftRudder);

  const rightFinGroup = new THREE.Group();
  rightFinGroup.position.set(0.78, 0.34, 2.85);
  rightFinGroup.rotation.z = -0.35;
  const rightVtail = new THREE.Mesh(vtailGeo, hullMat);
  const rightTip = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.24, 1.0)), accentMat);
  rightTip.position.set(0, 1.98, 1.95);
  const rightRudder = new THREE.Mesh(rudderGeo, hullMat);
  rightRudder.position.set(0, 0.96, 2.12);
  rightFinGroup.add(rightVtail, rightTip, rightRudder);
  root.add(leftFinGroup, rightFinGroup);

  // Underwing + Wingtip Missiles
  const missileMeshes: THREE.Group[] = [];
  const mounts: Array<[number, number, number]> = [
    [-5.68, 0.02, 1.6],
    [5.68, 0.02, 1.6],
    [-2.45, -0.26, 1.15],
    [2.45, -0.26, 1.15],
    [-3.75, -0.26, 1.55],
    [3.75, -0.26, 1.55],
  ];
  for (const [mx, my, mz] of mounts) {
    const m = createNavyMissileMesh(teamAccent);
    m.position.set(mx, my, mz);
    root.add(m);
    missileMeshes.push(m);
  }

  // Underwing JDAM / GBU Strike Bombs
  const bombMeshes: THREE.Group[] = [];
  const bombCoords: Array<[number, number, number]> = [
    [-2.05, -0.34, 1.05],
    [2.05, -0.34, 1.05],
    [-3.15, -0.34, 1.45],
    [3.15, -0.34, 1.45],
  ];
  for (const [bx, by, bz] of bombCoords) {
    const b = createDetailedBombMesh('GBU', team, track);
    b.position.set(bx, by, bz);
    root.add(b);
    bombMeshes.push(b);
  }

  // Retractable Tricycle Landing Gear
  const gearGroup = new THREE.Group();
  const strutMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.72 }));
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x161a1f, roughness: 0.86 }));

  const noseGearPivot = new THREE.Group();
  noseGearPivot.position.set(0, -0.34, -4.4);
  const noseStrut = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.05, 0.96, 8)), strutMat);
  noseStrut.position.y = -0.48;
  const noseWheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 12).rotateZ(Math.PI / 2)), tireMat);
  noseWheel.position.y = -0.98;
  noseGearPivot.add(noseStrut, noseWheel);

  const leftMainGearPivot = new THREE.Group();
  leftMainGearPivot.position.set(-1.35, -0.28, 1.05);
  const lmStrut = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.07, 1.02, 8)), strutMat);
  lmStrut.position.y = -0.5;
  const lmWheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 14).rotateZ(Math.PI / 2)), tireMat);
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
    leftWingtipLocal: new THREE.Vector3(-5.66, 0.02, 2.25),
    rightWingtipLocal: new THREE.Vector3(5.66, 0.02, 2.25),
    muzzleLocal: new THREE.Vector3(0, 0.32, -7.1),
    exhaustLocal: new THREE.Vector3(0, 0.04, 6.05),
    cockpitEyeLocal: new THREE.Vector3(0, 0.88, -3.8),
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
