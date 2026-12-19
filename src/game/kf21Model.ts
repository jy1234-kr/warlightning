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
  ctx.fillStyle = team === 'BLUE' ? '#667280' : '#5e656f';
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = team === 'BLUE' ? '#495462' : '#434852';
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
    new THREE.MeshStandardMaterial({ color: 0x313842, roughness: 0.36, metalness: 0.36 }),
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x192028, roughness: 0.24, metalness: 0.88 }),
  );
  const titaniumMat = track(
    new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.28, metalness: 0.84 }),
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({ color: teamAccent, roughness: 0.42, metalness: 0.32 }),
  );

  // 1. Sleek Blended Stealth Boramae Centerbody (z = -8.45 to +5.85)
  const fuseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.2, 0.8),
    new THREE.Vector2(0.48, 2.2),
    new THREE.Vector2(0.72, 4.3),
    new THREE.Vector2(0.84, 7.6),
    new THREE.Vector2(0.8, 11.4),
    new THREE.Vector2(0.48, 14.3),
  ];
  const fuseGeo = track(new THREE.LatheGeometry(fuseProfile, 22));
  fuseGeo.rotateX(Math.PI / 2);
  fuseGeo.translate(0, 0.04, -8.45);
  fuseGeo.scale(1.16, 0.56, 1.0);
  fuseGeo.computeVertexNormals();
  const centerBody = new THREE.Mesh(fuseGeo, hullMat);
  centerBody.castShadow = !isSoftwareGl;
  centerBody.receiveShadow = true;
  root.add(centerBody);

  // Continuous Stealth Nose Chine -> Intake Shoulder -> Wing Leading-Edge LERX (zero square step!)
  const chineGeo = createExtrudedAirfoil(
    [
      [0.0, 8.45],
      [0.58, 5.8],
      [0.92, 3.6],
      [1.22, 1.4],
      [1.18, -3.5],
      [0.0, -4.6],
    ],
    0.14,
    track,
    0.025,
  );
  const rChine = new THREE.Mesh(chineGeo, hullMat);
  rChine.position.set(0, -0.02, 0.0);
  rChine.castShadow = !isSoftwareGl;
  const lChine = rChine.clone();
  lChine.scale.x = -1;
  root.add(rChine, lChine);

  // Faceted RAM Stealth Nose Tip & Pitot
  const radome = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.32, 2.1, 8).rotateX(-Math.PI / 2)),
    ramNoseMat,
  );
  radome.scale.set(1.12, 0.64, 1.0);
  radome.position.set(0, 0.03, -7.45);
  const pitot = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.014, 0.024, 0.65, 8).rotateX(Math.PI / 2)),
    titaniumMat,
  );
  pitot.position.set(0, 0.03, -8.75);
  root.add(radome, pitot);

  // Smooth Sloped Dorsal Spine Deck tapering cleanly between twin engine tails (no sticking-out capsule)
  const dorsalGeo = createExtrudedAirfoil(
    [
      [0.0, 3.1],
      [0.42, 2.2],
      [0.44, -3.8],
      [0.18, -5.6],
      [0.0, -5.85],
    ],
    0.22,
    track,
    0.03,
  );
  const rDorsal = new THREE.Mesh(dorsalGeo, hullMat);
  rDorsal.position.set(0, 0.2, 0.0);
  const lDorsal = rDorsal.clone();
  lDorsal.scale.x = -1;
  root.add(rDorsal, lDorsal);

  // 2. Twin Integrated Caret Air Intakes & Continuous Rear Engine Nacelles (z = -2.35 to +5.95)
  const fanTex = createCompressorFanTexture(track);
  const fanMat = track(new THREE.MeshBasicMaterial({ map: fanTex }));

  const nacStartZ = -2.35;
  const nacEndZ = 5.95;
  const nacLen = nacEndZ - nacStartZ; // 8.3m unbroken nacelle
  const nacCenterZ = (nacStartZ + nacEndZ) * 0.5;

  const nacGeo = track(new THREE.CylinderGeometry(0.45, 0.43, nacLen, 14).rotateX(Math.PI / 2));
  const intakeBoxGeo = track(new THREE.BoxGeometry(0.76, 0.54, 3.4));
  const lipGeo = track(new THREE.BoxGeometry(0.74, 0.5, 0.2));
  const cavityGeo = track(new THREE.BoxGeometry(0.64, 0.42, 0.3));
  const fanGeo = track(new THREE.CircleGeometry(0.22, 14));

  const afterburnerCones: THREE.Mesh[] = [];
  const afterburnerCores: THREE.Mesh[] = [];
  const abMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const coreMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const coneGeo = track(new THREE.ConeGeometry(0.39, 3.4, 12).rotateX(Math.PI / 2).translate(0, 0, 1.7));
  const coreGeo = track(new THREE.ConeGeometry(0.22, 1.9, 10).rotateX(Math.PI / 2).translate(0, 0, 0.95));

  for (const s of [-1, 1]) {
    // Continuous rear engine tunnel barrel feeding straight into feathered F414 nozzle
    const nacBarrel = new THREE.Mesh(nacGeo, hullMat);
    nacBarrel.scale.set(1.08, 0.94, 1.0);
    nacBarrel.position.set(s * 0.54, 0.02, nacCenterZ);
    nacBarrel.castShadow = !isSoftwareGl;

    // Angled stealth caret inlet shoulder tucked neatly under the LERX
    const intakeHood = new THREE.Mesh(intakeBoxGeo, hullMat);
    intakeHood.position.set(s * 0.86, -0.06, -0.42);
    intakeHood.rotation.z = s * 0.16;
    const lip = new THREE.Mesh(lipGeo, darkMetalMat);
    lip.position.set(s * 0.88, -0.06, -2.42);
    lip.rotation.set(0.24, s * -0.18, s * 0.16);
    const cavity = new THREE.Mesh(cavityGeo, darkMetalMat);
    cavity.position.set(s * 0.86, -0.06, -2.26);
    const fan = new THREE.Mesh(fanGeo, fanMat);
    fan.position.set(s * 0.86, -0.06, -2.09);

    const noz = createFeatheredNozzleGroup(0.41, 0.98, track, darkMetalMat, titaniumMat);
    noz.position.set(s * 0.54, 0.02, nacEndZ + 0.25);
    const ab = new THREE.Mesh(coneGeo, abMat);
    ab.position.set(s * 0.54, 0.02, nacEndZ + 0.72);
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.set(s * 0.54, 0.02, nacEndZ + 0.72);

    root.add(nacBarrel, intakeHood, lip, cavity, fan, noz, ab, core);
    afterburnerCones.push(ab);
    afterburnerCores.push(core);
  }

  // 3. Flush Gold-Tinted Stealth Teardrop Canopy & Pilot
  const { canopyMesh, pilotGroup } = addDetailedCockpitAssembly(
    {
      root,
      center: [0, 0.38, -4.15],
      length: 2.85,
      width: 0.78,
      height: 0.52,
      goldTint: true,
      style: 'STEALTH',
      isSoftwareGl,
    },
    track,
  );

  // 4. Authentic KF-21 Trapezoidal Wings (36 deg aft LE sweep, -10 deg forward TE sweep)
  const wingGeo = createExtrudedAirfoil(
    [
      [1.06, 1.35],
      [5.6, -1.85],
      [5.6, -2.85],
      [1.06, -3.35],
    ],
    0.115,
    track,
    0.022,
  );

  const rightWing = new THREE.Mesh(wingGeo, hullMat);
  rightWing.position.set(0, 0.02, 0.0);
  rightWing.castShadow = !isSoftwareGl;
  rightWing.receiveShadow = true;
  const leftWing = rightWing.clone();
  leftWing.scale.x = -1;
  root.add(leftWing, rightWing);
  addWingtipNavLights(root, [-5.62, 0.02, 2.35], [5.62, 0.02, 2.35], track, 0.075);

  // Trailing-edge flaperons aligned flush with the slightly forward-swept trailing edge
  const flapGeo = track(new THREE.BoxGeometry(2.75, 0.065, 0.44));
  const leftFlaperon = new THREE.Mesh(flapGeo, hullMat);
  leftFlaperon.position.set(-3.1, 0.075, 3.12);
  leftFlaperon.rotation.y = -0.11;
  const rightFlaperon = new THREE.Mesh(flapGeo, hullMat);
  rightFlaperon.position.set(3.1, 0.075, 3.12);
  rightFlaperon.rotation.y = 0.11;
  root.add(leftFlaperon, rightFlaperon);

  // 5. Twin Outward-Canted Stealth Vertical Tails (~25 deg) mounted on Rear Engine Nacelles + Swept Rudders
  const finH = 2.05;
  const finBase = 1.98;
  const vtailGeo = createExtrudedVerticalFin(
    [
      [0, 0],
      [finBase, 0],
      [finBase * 1.34, finH],
      [finBase * 0.84, finH],
      [0.2, 0.24],
    ],
    0.085,
    track,
    0.018,
  );
  // Swept rudder matching trailing edge slope
  const rudderGeo = createExtrudedVerticalFin(
    [
      [-0.36, 0],
      [0.04, 0],
      [0.04 + finBase * 0.34 * 0.72, finH * 0.72],
      [-0.3 + finBase * 0.34 * 0.72, finH * 0.72],
    ],
    0.065,
    track,
    0.01,
  );

  const leftFinGroup = new THREE.Group();
  leftFinGroup.position.set(-0.74, 0.22, 2.95);
  leftFinGroup.rotation.z = 0.43;
  const leftVtail = new THREE.Mesh(vtailGeo, hullMat);
  leftVtail.castShadow = !isSoftwareGl;
  const leftTip = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.18, 0.96)), accentMat);
  leftTip.position.set(0, finH - 0.1, finBase * 1.09);
  const leftRudder = new THREE.Mesh(rudderGeo, hullMat);
  leftRudder.position.set(0, finH * 0.22, finBase + 0.12);
  leftFinGroup.add(leftVtail, leftTip, leftRudder);

  const rightFinGroup = new THREE.Group();
  rightFinGroup.position.set(0.74, 0.22, 2.95);
  rightFinGroup.rotation.z = -0.43;
  const rightVtail = new THREE.Mesh(vtailGeo, hullMat);
  rightVtail.castShadow = !isSoftwareGl;
  const rightTip = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.18, 0.96)), accentMat);
  rightTip.position.set(0, finH - 0.1, finBase * 1.09);
  const rightRudder = new THREE.Mesh(rudderGeo, hullMat);
  rightRudder.position.set(0, finH * 0.22, finBase + 0.12);
  rightFinGroup.add(rightVtail, rightTip, rightRudder);
  root.add(leftFinGroup, rightFinGroup);

  // 6. All-Moving Stealth Horizontal Stabilators (Cleanly mounted outboard & aft of vertical tails — zero overlap!)
  const stabGeo = createExtrudedAirfoil(
    [
      [0.0, 0.9],
      [2.25, -0.58],
      [2.25, -1.25],
      [0.0, -1.05],
    ],
    0.08,
    track,
    0.018,
  );
  const rightStab = new THREE.Mesh(stabGeo, hullMat);
  rightStab.position.set(0.96, 0.02, 5.25);
  rightStab.castShadow = !isSoftwareGl;
  const leftStab = rightStab.clone();
  leftStab.scale.x = -1;
  leftStab.position.x = -0.96;
  root.add(leftStab, rightStab);

  // 7. 4 Conformal Belly Meteor Missiles + 2 Underwing Missiles + 4 Underwing JDAM/KGGB Bombs
  const missileMeshes: THREE.Group[] = [];
  const mounts: Array<{ pos: [number, number, number]; long: boolean }> = [
    { pos: [-0.42, -0.34, 0.1], long: true },
    { pos: [0.42, -0.34, 0.1], long: true },
    { pos: [-0.42, -0.34, 2.55], long: true },
    { pos: [0.42, -0.34, 2.55], long: true },
    { pos: [-2.8, -0.22, 1.55], long: false },
    { pos: [2.8, -0.22, 1.55], long: false },
  ];
  for (const cfg of mounts) {
    const m = createDetailedMissileMesh(cfg.long, team, track);
    m.position.set(...cfg.pos);
    root.add(m);
    missileMeshes.push(m);
  }

  const bombMeshes: THREE.Group[] = [];
  const bombMounts: Array<[number, number, number]> = [
    [-2.0, -0.3, 1.15],
    [2.0, -0.3, 1.15],
    [-3.6, -0.28, 1.95],
    [3.6, -0.28, 1.95],
  ];
  for (const [bx, by, bz] of bombMounts) {
    const b = createDetailedBombMesh('GBU', team, track);
    b.position.set(bx, by, bz);
    root.add(b);
    bombMeshes.push(b);
  }

  // 8. Retractable Tricycle Gear
  const gearGroup = new THREE.Group();
  const strutMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.72 }));
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x161a1f, roughness: 0.86 }));

  const noseGearPivot = new THREE.Group();
  noseGearPivot.position.set(0, -0.32, -4.5);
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
    leftWingtipLocal: new THREE.Vector3(-5.62, 0.02, 2.35),
    rightWingtipLocal: new THREE.Vector3(5.62, 0.02, 2.35),
    muzzleLocal: new THREE.Vector3(-0.72, 0.2, -3.1),
    exhaustLocal: new THREE.Vector3(0, 0.02, nacEndZ + 0.8),
    cockpitEyeLocal: new THREE.Vector3(0, 0.72, -4.15),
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
    rig.noseGearPivot.position.y = -0.32 + retract * 0.25;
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
