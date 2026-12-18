import * as THREE from 'three';
import type { TeamId } from '../shared/protocol';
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

export interface F15cRig {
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

export function createF15cModel(
  team: TeamId,
  isSoftwareGl: boolean,
  maxAnisotropy = 4,
): F15cRig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const teamAccent = team === 'BLUE' ? 0x22a6f2 : 0xe5484d;
  const hullTex = createDetailedLiveryTexture(
    {
      baseHex: team === 'BLUE' ? '#8b97a4' : '#7b848f',
      camoHex: team === 'BLUE' ? '#637181' : '#58616c',
      stripeHex: team === 'BLUE' ? '#2563eb' : '#e11d48',
      style: 'CAMO',
      maxAnisotropy,
    },
    track,
  );
  const fanTex = createCompressorFanTexture(track);

  const hullMat = track(
    new THREE.MeshStandardMaterial({ map: hullTex, roughness: 0.44, metalness: 0.38 }),
  );
  const radomeMat = track(
    new THREE.MeshStandardMaterial({ color: 0x3b4552, roughness: 0.56, metalness: 0.2 }),
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1b222c, roughness: 0.22, metalness: 0.88 }),
  );
  const titaniumMat = track(
    new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.28, metalness: 0.86 }),
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({ color: teamAccent, roughness: 0.42, metalness: 0.3 }),
  );
  const fanMat = track(new THREE.MeshBasicMaterial({ map: fanTex }));

  // 1. Sculpted Eagle Spine & Broad Twin-Nacelle Fuselage
  const spineProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.22, 0.8),
    new THREE.Vector2(0.48, 2.2),
    new THREE.Vector2(0.76, 4.4),
    new THREE.Vector2(0.95, 7.6),
    new THREE.Vector2(0.92, 12.6),
    new THREE.Vector2(0.54, 15.6),
  ];
  const spineGeo = track(new THREE.LatheGeometry(spineProfile, 22));
  spineGeo.rotateX(Math.PI / 2);
  spineGeo.translate(0, 0.14, -9.2);
  spineGeo.scale(1.38, 0.72, 1.0);
  spineGeo.computeVertexNormals();
  const spineMesh = new THREE.Mesh(spineGeo, hullMat);
  spineMesh.castShadow = !isSoftwareGl;
  spineMesh.receiveShadow = true;
  root.add(spineMesh);

  // Broad flat twin-engine deck fairing + center keel
  const deckGeo = createExtrudedAirfoil(
    [
      [0.3, 4.6],
      [1.38, 2.2],
      [1.38, -4.4],
      [0.3, -4.6],
    ],
    0.42,
    track,
    0.04,
  );
  const rDeck = new THREE.Mesh(deckGeo, hullMat);
  rDeck.position.set(0, -0.05, 0.8);
  const lDeck = rDeck.clone();
  lDeck.scale.x = -1;
  root.add(rDeck, lDeck);

  // Dielectric nose radome & pitot
  const radome = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.42, 2.35, 16).rotateX(-Math.PI / 2)),
    radomeMat,
  );
  radome.position.set(0, 0.12, -8.3);
  const pitot = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.018, 0.03, 0.8, 8).rotateX(Math.PI / 2)),
    titaniumMat,
  );
  pitot.position.set(0, 0.12, -9.55);
  root.add(radome, pitot);

  // 2. Signature Angled F-15C Cheek Air Intakes with Recessed Cavity & Fan Blades
  for (const s of [-1, 1]) {
    const intake = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.94, 4.6)), hullMat);
    intake.position.set(s * 1.18, 0.14, -1.6);
    intake.castShadow = !isSoftwareGl;
    const lip = new THREE.Mesh(track(new THREE.BoxGeometry(0.88, 0.84, 0.18)), darkMetalMat);
    lip.position.set(s * 1.18, 0.16, -3.92);
    lip.rotation.x = 0.24;
    const cavity = new THREE.Mesh(track(new THREE.BoxGeometry(0.74, 0.72, 0.25)), darkMetalMat);
    cavity.position.set(s * 1.18, 0.16, -3.76);
    const fan = new THREE.Mesh(track(new THREE.CircleGeometry(0.32, 16)), fanMat);
    fan.position.set(s * 1.18, 0.16, -3.62);
    root.add(intake, lip, cavity, fan);
  }

  // 3. Twin Rear Engine Booms + Feathered F100 Titanium Nozzles + Plumes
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
  const coneGeo = track(new THREE.ConeGeometry(0.44, 3.6, 14).rotateX(Math.PI / 2).translate(0, 0, 1.8));
  const coreGeo = track(new THREE.ConeGeometry(0.24, 2.0, 10).rotateX(Math.PI / 2).translate(0, 0, 1.0));

  for (const s of [-1, 1]) {
    const boom = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.56, 0.56, 3.6, 16).rotateX(Math.PI / 2)),
      hullMat,
    );
    boom.position.set(s * 0.72, 0.08, 4.3);
    const noz = createFeatheredNozzleGroup(0.47, 1.15, track, darkMetalMat, titaniumMat);
    noz.position.set(s * 0.72, 0.08, 6.2);
    const ab = new THREE.Mesh(coneGeo, abMat);
    ab.position.set(s * 0.72, 0.08, 6.72);
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.set(s * 0.72, 0.08, 6.72);
    root.add(boom, noz, ab, core);
    afterburnerCones.push(ab);
    afterburnerCores.push(core);
  }

  // 4. Flush-Mounted Framed Eagle Bubble Canopy, HUD Combiner, Pilot & Seat
  const { canopyMesh, pilotGroup } = addDetailedCockpitAssembly(
    {
      root,
      center: [0, 0.61, -4.55],
      length: 3.15,
      width: 0.94,
      height: 0.56,
      style: 'FRAMED',
      isSoftwareGl,
    },
    track,
  );

  // 5. Broad High-Mounted Cropped-Delta Main Wings + Nav Lights
  const wingGeo = createExtrudedAirfoil(
    [
      [0, 1.85],
      [5.2, -0.6],
      [5.2, -2.25],
      [0, -1.95],
    ],
    0.13,
    track,
    0.03,
  );
  const rightWing = new THREE.Mesh(wingGeo, hullMat);
  rightWing.position.set(1.32, 0.36, 1.25);
  rightWing.castShadow = !isSoftwareGl;
  const leftWing = rightWing.clone();
  leftWing.scale.x = -1;
  leftWing.position.x = -1.32;
  root.add(leftWing, rightWing);

  addWingtipNavLights(root, [-6.5, 0.36, 2.65], [6.5, 0.36, 2.65], track, 0.08);

  const flapGeo = track(new THREE.BoxGeometry(2.6, 0.08, 0.62));
  const leftFlaperon = new THREE.Mesh(flapGeo, hullMat);
  leftFlaperon.position.set(-3.3, 0.32, 3.1);
  const rightFlaperon = new THREE.Mesh(flapGeo, hullMat);
  rightFlaperon.position.set(3.3, 0.32, 3.1);
  root.add(leftFlaperon, rightFlaperon);

  // 6. Beveled Swept Horizontal Stabilators
  const stabGeo = createExtrudedAirfoil(
    [
      [0, 0.95],
      [2.55, -0.35],
      [2.55, -1.25],
      [0, -1.05],
    ],
    0.09,
    track,
    0.02,
  );
  const leftStab = new THREE.Mesh(stabGeo, hullMat);
  leftStab.scale.x = -1;
  leftStab.position.set(-1.25, 0.12, 5.2);
  const rightStab = new THREE.Mesh(stabGeo, hullMat);
  rightStab.position.set(1.25, 0.12, 5.2);
  root.add(leftStab, rightStab);

  // 7. Twin Vertical Tails with Bevel & Anti-Flutter Mass Balance Tip Pods
  const vtailGeo = createExtrudedVerticalFin(
    [
      [0, 0],
      [2.15, 0],
      [2.45, 2.4],
      [1.35, 2.4],
    ],
    0.1,
    track,
    0.025,
  );
  const rudderGeo = track(new THREE.BoxGeometry(0.08, 1.55, 0.5));

  const leftVtail = new THREE.Mesh(vtailGeo, hullMat);
  leftVtail.position.set(-1.32, 0.44, 3.85);
  const leftPod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.09, 1.45, 10).rotateX(Math.PI / 2)), accentMat);
  leftPod.position.set(-1.32, 2.84, 5.82);
  const leftRudder = new THREE.Mesh(rudderGeo, hullMat);
  leftRudder.position.set(-1.32, 1.32, 6.02);

  const rightVtail = new THREE.Mesh(vtailGeo, hullMat);
  rightVtail.position.set(1.32, 0.44, 3.85);
  const rightPod = leftPod.clone();
  rightPod.position.x = 1.32;
  const rightRudder = new THREE.Mesh(rudderGeo, hullMat);
  rightRudder.position.set(1.32, 1.32, 6.02);
  root.add(leftVtail, leftPod, leftRudder, rightVtail, rightPod, rightRudder);

  // 8. Underwing + Conformal Missiles + Strike Bombs
  const missileMeshes: THREE.Group[] = [];
  const mounts: Array<{ pos: [number, number, number]; amraam: boolean }> = [
    { pos: [-2.85, 0.02, 0.7], amraam: false },
    { pos: [2.85, 0.02, 0.7], amraam: false },
    { pos: [-2.35, 0.02, 0.9], amraam: true },
    { pos: [2.35, 0.02, 0.9], amraam: true },
    { pos: [-1.15, -0.45, 1.6], amraam: true },
    { pos: [1.15, -0.45, 1.6], amraam: true },
    { pos: [-4.1, 0.04, 1.85], amraam: false },
    { pos: [4.1, 0.04, 1.85], amraam: false },
  ];
  for (const cfg of mounts) {
    const m = createDetailedMissileMesh(cfg.amraam, team, track);
    m.position.set(...cfg.pos);
    root.add(m);
    missileMeshes.push(m);
  }

  const bombMeshes: THREE.Group[] = [];
  const bombMounts: Array<[number, number, number]> = [
    [-2.55, -0.18, 1.05],
    [2.55, -0.18, 1.05],
    [-3.55, -0.18, 1.65],
    [3.55, -0.18, 1.65],
  ];
  for (const [bx, by, bz] of bombMounts) {
    const b = createDetailedBombMesh('GBU', team, track);
    b.position.set(bx, by, bz);
    root.add(b);
    bombMeshes.push(b);
  }

  // 9. Retractable Tricycle Gear
  const gearGroup = new THREE.Group();
  const strutMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.72 }));
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x161a1f, roughness: 0.88 }));

  const noseGearPivot = new THREE.Group();
  noseGearPivot.position.set(0, -0.32, -5.0);
  const noseStrut = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.05, 1.0, 8)), strutMat);
  noseStrut.position.y = -0.5;
  const noseWheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.25, 0.25, 0.18, 12).rotateZ(Math.PI / 2)), tireMat);
  noseWheel.position.y = -1.0;
  noseGearPivot.add(noseStrut, noseWheel);

  const leftMainGearPivot = new THREE.Group();
  leftMainGearPivot.position.set(-1.35, -0.32, 1.2);
  const lmStrut = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.07, 1.04, 8)), strutMat);
  lmStrut.position.y = -0.52;
  const lmWheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.35, 0.35, 0.25, 14).rotateZ(Math.PI / 2)), tireMat);
  lmWheel.position.set(-0.08, -1.04, 0);
  leftMainGearPivot.add(lmStrut, lmWheel);

  const rightMainGearPivot = new THREE.Group();
  rightMainGearPivot.position.set(1.35, -0.32, 1.2);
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
    leftWingtipLocal: new THREE.Vector3(-6.5, 0.36, 2.65),
    rightWingtipLocal: new THREE.Vector3(6.5, 0.36, 2.65),
    muzzleLocal: new THREE.Vector3(1.15, 0.42, -3.6),
    exhaustLocal: new THREE.Vector3(0, 0.08, 6.8),
    cockpitEyeLocal: new THREE.Vector3(0, 0.96, -4.62),
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function updateF15cRigAnimation(
  rig: F15cRig,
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
  const aileron = rollInput * 0.42;
  const elev = pitchInput * 0.42;
  rig.leftFlaperon.rotation.x = elev - aileron;
  rig.rightFlaperon.rotation.x = elev + aileron;
  rig.leftStab.rotation.x = -elev * 0.86 - aileron * 0.25;
  rig.rightStab.rotation.x = -elev * 0.86 + aileron * 0.25;
  rig.leftRudder.rotation.y = -yawInput * 0.42;
  rig.rightRudder.rotation.y = -yawInput * 0.42;

  const g = THREE.MathUtils.clamp(gearAmount, 0, 1);
  const retract = 1 - g;
  rig.gearGroup.visible = g > 0.03;
  if (rig.gearGroup.visible) {
    const tuckScale = THREE.MathUtils.clamp(g * 1.45, 0.22, 1);
    rig.noseGearPivot.rotation.x = -retract * 1.48;
    rig.noseGearPivot.position.y = -0.32 + retract * 0.25;
    rig.noseGearPivot.scale.setScalar(tuckScale);

    rig.leftMainGearPivot.rotation.z = retract * 1.42;
    rig.leftMainGearPivot.position.y = -0.32 + retract * 0.25;
    rig.leftMainGearPivot.scale.setScalar(tuckScale);

    rig.rightMainGearPivot.rotation.z = -retract * 1.42;
    rig.rightMainGearPivot.position.y = -0.32 + retract * 0.25;
    rig.rightMainGearPivot.scale.setScalar(tuckScale);
  }

  for (let i = 0; i < rig.missileMeshes.length; i++) {
    rig.missileMeshes[i].visible = i < missilesRemaining;
  }
  for (let i = 0; i < rig.bombMeshes.length; i++) {
    rig.bombMeshes[i].visible = i < bombsRemaining;
  }

  const flicker = 0.92 + Math.sin(time * 47) * 0.08 + Math.cos(time * 71) * 0.05;
  const thrustScale = afterburner ? 1.56 * flicker : Math.max(0.22, throttle * 0.62 * flicker);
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
