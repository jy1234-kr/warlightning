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

  // RAF Barley Grey / Camouflage Grey matching reference photo
  ctx.fillStyle = team === 'BLUE' ? '#a5adb5' : '#8d949c';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle metallic/matte panel variation
  ctx.fillStyle = 'rgba(130, 140, 150, 0.22)';
  ctx.fillRect(0, 0, 512, 180);
  ctx.strokeStyle = 'rgba(24, 30, 38, 0.22)';
  ctx.lineWidth = 1.05;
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

  ctx.fillStyle = team === 'BLUE' ? '#1e40af' : '#b91c1c';
  ctx.fillRect(0, 492, 512, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy || 4);
  return tex;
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
    new THREE.MeshStandardMaterial({ map: hullTex, roughness: 0.44, metalness: 0.34 }),
  );
  // Signature darker slate vertical tail fin contrast (visible in RAF photo!)
  const finMat = track(
    new THREE.MeshStandardMaterial({ color: 0x5c636b, roughness: 0.5, metalness: 0.28 }),
  );
  const radomeMat = track(
    new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.48, metalness: 0.16 }),
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1a2028, roughness: 0.24, metalness: 0.86 }),
  );
  const titaniumMat = track(
    new THREE.MeshStandardMaterial({ color: 0x6b675e, roughness: 0.28, metalness: 0.86 }),
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({ color: teamAccent, roughness: 0.42, metalness: 0.28 }),
  );
  const fanTex = createCompressorFanTexture(track);
  const fanMat = track(new THREE.MeshBasicMaterial({ map: fanTex }));

  // 1. Sleek Continuous Straight-Dorsal Typhoon Fuselage (matches crisp side profile photo!)
  const fuseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.14, 0.48),
    new THREE.Vector2(0.32, 1.3),
    new THREE.Vector2(0.54, 2.55),
    new THREE.Vector2(0.68, 4.15),
    new THREE.Vector2(0.74, 6.2),
    new THREE.Vector2(0.75, 10.6),
    new THREE.Vector2(0.66, 13.0),
    new THREE.Vector2(0.54, 14.15),
  ];
  const fuseGeo = track(new THREE.LatheGeometry(fuseProfile, 24));
  fuseGeo.rotateX(Math.PI / 2);
  fuseGeo.translate(0, 0.08, -8.35);
  fuseGeo.scale(1.06, 0.9, 1.0);
  fuseGeo.computeVertexNormals();
  const fuseMesh = new THREE.Mesh(fuseGeo, hullMat);
  fuseMesh.castShadow = !isSoftwareGl;
  fuseMesh.receiveShadow = true;
  root.add(fuseMesh);

  // Clean pointed nose cone + tiny PIRATE IRST blister in front of windscreen
  const radomeCap = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.28, 1.25, 20).rotateX(-Math.PI / 2)),
    radomeMat,
  );
  radomeCap.scale.set(1.05, 0.88, 1.0);
  radomeCap.position.set(0, 0.08, -7.75);
  const irstBlister = new THREE.Mesh(track(new THREE.SphereGeometry(0.085, 10, 8)), darkMetalMat);
  irstBlister.scale.set(0.85, 0.72, 1.85);
  irstBlister.position.set(0.18, 0.44, -5.65);
  root.add(radomeCap, irstBlister);

  // Flat straight dorsal avionics spine deck running smoothly behind canopy to base of tail fin
  const spineGeo = createExtrudedAirfoil(
    [
      [0.0, 2.85],
      [0.36, 2.45],
      [0.44, -1.85],
      [0.34, -4.4],
      [0.0, -4.75],
    ],
    0.22,
    track,
    0.04,
  );
  const rSpine = new THREE.Mesh(spineGeo, hullMat);
  rSpine.position.set(0, 0.46, 0.15);
  const lSpine = rSpine.clone();
  lSpine.scale.x = -1;
  root.add(rSpine, lSpine);

  // 2. Signature Divided Ventral Chin Box Intake with Splitter Wall & Diverter Gap
  const chinBody = new THREE.Mesh(track(new THREE.BoxGeometry(1.18, 0.48, 6.45)), hullMat);
  chinBody.position.set(0, -0.5, -0.35);
  chinBody.castShadow = !isSoftwareGl;
  // Tapered bottom intake scoop ramp under nose
  const chinScoop = new THREE.Mesh(track(new THREE.BoxGeometry(1.12, 0.36, 1.55)), hullMat);
  chinScoop.position.set(0, -0.42, -3.55);
  chinScoop.rotation.x = 0.24;
  // Dark recessed twin intake cavity faces + central vertical splitter wall
  const cavity = new THREE.Mesh(track(new THREE.BoxGeometry(1.08, 0.38, 0.18)), darkMetalMat);
  cavity.position.set(0, -0.5, -3.58);
  const splitter = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.44, 0.65)), hullMat);
  splitter.position.set(0, -0.5, -3.45);
  // Subtle ventral boundary-layer diverter gap strut
  const diverter = new THREE.Mesh(track(new THREE.BoxGeometry(0.75, 0.14, 0.72)), darkMetalMat);
  diverter.position.set(0, -0.22, -3.28);
  root.add(chinBody, chinScoop, cavity, splitter, diverter);
  for (const s of [-1, 1]) {
    const fan = new THREE.Mesh(track(new THREE.CircleGeometry(0.2, 12)), fanMat);
    fan.position.set(s * 0.28, -0.5, -3.38);
    fan.rotation.y = Math.PI;
    root.add(fan);
  }

  // 3. Rear Tapered Engine Bay Collar + Twin Closely-Spaced Bronze-Titanium EJ200 Nozzles
  const rearHousing = new THREE.Mesh(track(new THREE.BoxGeometry(1.36, 0.72, 2.35)), hullMat);
  rearHousing.position.set(0, 0.04, 4.7);
  root.add(rearHousing);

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
  const coneGeo = track(new THREE.ConeGeometry(0.36, 3.3, 12).rotateX(Math.PI / 2).translate(0, 0, 1.65));
  const coreGeo = track(new THREE.ConeGeometry(0.2, 1.8, 10).rotateX(Math.PI / 2).translate(0, 0, 0.9));

  for (const s of [-1, 1]) {
    const noz = createFeatheredNozzleGroup(0.38, 0.95, track, darkMetalMat, titaniumMat);
    noz.position.set(s * 0.35, 0.04, 5.82);
    const ab = new THREE.Mesh(coneGeo, abMat);
    ab.position.set(s * 0.35, 0.04, 6.26);
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.set(s * 0.35, 0.04, 6.26);
    root.add(noz, ab, core);
    afterburnerCones.push(ab);
    afterburnerCores.push(core);
  }

  // 4. High-Visibility Large Teardrop Bubble Canopy (matches photo side profile!)
  const { canopyMesh, pilotGroup } = addDetailedCockpitAssembly(
    {
      root,
      center: [0, 0.56, -4.05],
      length: 2.95,
      width: 0.82,
      height: 0.62,
      style: 'BUBBLE',
      isSoftwareGl,
    },
    track,
  );

  // 5. Far-Forward Close-Coupled Canards right below the cockpit flank (signature Typhoon profile!)
  const canardGeo = createExtrudedAirfoil(
    [
      [0.0, 0.55],
      [1.56, -0.35],
      [1.56, -0.78],
      [0.0, -0.38],
    ],
    0.055,
    track,
    0.014,
  );
  const leftCanard = new THREE.Mesh(canardGeo, hullMat);
  leftCanard.scale.x = -1;
  leftCanard.position.set(-0.46, 0.02, -5.25);
  const rightCanard = new THREE.Mesh(canardGeo, hullMat);
  rightCanard.position.set(0.46, 0.02, -5.25);
  root.add(leftCanard, rightCanard);

  // 6. Low-Mounted Cropped-Delta Main Wing + Signature Long Wingtip DASS ECM Pods
  const wingGeo = createExtrudedAirfoil(
    [
      [0.62, 2.35],
      [5.02, -1.55],
      [5.02, -2.55],
      [0.62, -2.35],
    ],
    0.11,
    track,
    0.02,
  );
  const rightWing = new THREE.Mesh(wingGeo, hullMat);
  rightWing.position.set(0, -0.22, 1.32);
  rightWing.castShadow = !isSoftwareGl;
  const leftWing = rightWing.clone();
  leftWing.scale.x = -1;
  root.add(leftWing, rightWing);

  // Sleek tapered wingtip Praetorian DASS ECM pods (seen clearly on both tips in photo!)
  const ecmBodyGeo = track(new THREE.CylinderGeometry(0.11, 0.11, 2.05, 12).rotateX(Math.PI / 2));
  const ecmNoseGeo = track(new THREE.ConeGeometry(0.11, 0.45, 12).rotateX(-Math.PI / 2));
  const ecmTailGeo = track(new THREE.ConeGeometry(0.11, 0.45, 12).rotateX(Math.PI / 2));
  for (const s of [-1, 1]) {
    const podGrp = new THREE.Group();
    podGrp.position.set(s * 5.08, -0.18, 3.35);
    const body = new THREE.Mesh(ecmBodyGeo, hullMat);
    const nose = new THREE.Mesh(ecmNoseGeo, radomeMat);
    nose.position.z = -1.25;
    const tail = new THREE.Mesh(ecmTailGeo, radomeMat);
    tail.position.z = 1.25;
    podGrp.add(body, nose, tail);
    root.add(podGrp);
  }
  addWingtipNavLights(root, [-5.14, -0.18, 3.5], [5.14, -0.18, 3.5], track, 0.068);

  // Flush trailing-edge elevons aligned cleanly along delta TE
  const elevonGeo = track(new THREE.BoxGeometry(2.95, 0.065, 0.48));
  const leftElevon = new THREE.Mesh(elevonGeo, hullMat);
  leftElevon.position.set(-2.75, -0.19, 3.72);
  const rightElevon = new THREE.Mesh(elevonGeo, hullMat);
  rightElevon.position.set(2.75, -0.19, 3.72);
  root.add(leftElevon, rightElevon);

  // 7. Tall Swept Single Vertical Tail (darker contrast grey!) + Dorsal Root ECM Pod + Swept Rudder
  const finGeo = createExtrudedVerticalFin(
    [
      [0.0, 0.0],
      [2.38, 0.0],
      [3.32, 2.38],
      [2.28, 2.38],
      [0.24, 0.3],
    ],
    0.095,
    track,
    0.018,
  );
  const finMesh = new THREE.Mesh(finGeo, finMat);
  finMesh.position.set(0, 0.56, 2.28);
  finMesh.castShadow = !isSoftwareGl;

  // Signature horizontal ECM pod bullet fairing sitting at base of vertical tail leading edge (matches photo!)
  const basePod = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.11, 0.14, 1.85, 10).rotateX(Math.PI / 2)),
    hullMat,
  );
  basePod.position.set(0, 0.72, 3.65);

  // Small horizontal top tip fairing on vertical fin peak
  const finPod = new THREE.Mesh(track(new THREE.BoxGeometry(0.13, 0.18, 1.05)), finMat);
  finPod.position.set(0, 2.94, 5.18);
  const finBand = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.12, 0.72)), accentMat);
  finBand.position.set(0, 2.74, 4.95);

  // Swept rudder matching vertical tail trailing edge slope!
  const rudderGeo = createExtrudedVerticalFin(
    [
      [0.0, 0.0],
      [0.42, 0.0],
      [1.06, 1.62],
      [0.64, 1.62],
    ],
    0.072,
    track,
    0.012,
  );
  const rudder = new THREE.Mesh(rudderGeo, finMat);
  rudder.position.set(0, 0.88, 4.62);
  root.add(finMesh, basePod, finPod, finBand, rudder);

  // 8. Centerline Drop Fuel Tank (prominent belly silhouette in photo!)
  const tankBody = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.28, 0.28, 2.9, 12).rotateX(Math.PI / 2)),
    hullMat,
  );
  const tankNose = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.28, 0.88, 12).rotateX(-Math.PI / 2)),
    hullMat,
  );
  tankNose.position.z = -1.89;
  const tankTail = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.28, 0.78, 12).rotateX(Math.PI / 2)),
    hullMat,
  );
  tankTail.position.z = 1.84;
  const cTank = new THREE.Group();
  cTank.position.set(0, -0.96, 0.55);
  cTank.add(tankBody, tankNose, tankTail);
  root.add(cTank);

  // 9. Semi-Recessed Meteor + Underwing IRIS-T/AMRAAM Missiles
  const missileMeshes: THREE.Group[] = [];
  const mounts: Array<[number, number, number, boolean]> = [
    [-0.78, -0.78, 0.55, true],
    [0.78, -0.78, 0.55, true],
    [-2.25, -0.4, 1.68, true],
    [2.25, -0.4, 1.68, true],
    [-3.48, -0.4, 2.38, false],
    [3.48, -0.4, 2.38, false],
  ];
  for (const [mx, my, mz, isLong] of mounts) {
    const m = createDetailedMissileMesh(isLong, team, track);
    m.position.set(mx, my, mz);
    root.add(m);
    missileMeshes.push(m);
  }

  // 10. Underwing Paveway IV / Storm Shadow Ordnance
  const bombMeshes: THREE.Group[] = [];
  const bombMounts: Array<[number, number, number]> = [
    [-1.65, -0.46, 1.28],
    [1.65, -0.46, 1.28],
    [-2.85, -0.46, 1.98],
    [2.85, -0.46, 1.98],
  ];
  for (const [bx, by, bz] of bombMounts) {
    const b = createDetailedBombMesh('GBU', team, track);
    b.position.set(bx, by, bz);
    root.add(b);
    bombMeshes.push(b);
  }

  // 11. Retractable Tricycle Landing Gear
  const gearGroup = new THREE.Group();
  const strutMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.72 }));
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x161a1f, roughness: 0.86 }));

  const noseGearPivot = new THREE.Group();
  noseGearPivot.position.set(0, -0.68, -4.3);
  const noseStrut = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.05, 0.88, 8)), strutMat);
  noseStrut.position.y = -0.44;
  const noseWheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 12).rotateZ(Math.PI / 2)), tireMat);
  noseWheel.position.y = -0.88;
  noseGearPivot.add(noseStrut, noseWheel);

  const leftMainGearPivot = new THREE.Group();
  leftMainGearPivot.position.set(-1.35, -0.34, 1.35);
  const lmStrut = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.07, 1.02, 8)), strutMat);
  lmStrut.position.y = -0.51;
  const lmWheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14).rotateZ(Math.PI / 2)), tireMat);
  lmWheel.position.set(-0.08, -1.04, 0);
  leftMainGearPivot.add(lmStrut, lmWheel);

  const rightMainGearPivot = new THREE.Group();
  rightMainGearPivot.position.set(1.35, -0.34, 1.35);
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
    leftWingtipLocal: new THREE.Vector3(-5.14, -0.18, 3.5),
    rightWingtipLocal: new THREE.Vector3(5.14, -0.18, 3.5),
    muzzleLocal: new THREE.Vector3(0.75, -0.12, -2.2),
    exhaustLocal: new THREE.Vector3(0, 0.04, 6.32),
    cockpitEyeLocal: new THREE.Vector3(0, 1.02, -4.1),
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
    rig.noseGearPivot.position.y = -0.68 + retract * 0.28;
    rig.noseGearPivot.scale.setScalar(tuckScale);

    rig.leftMainGearPivot.rotation.z = retract * 1.42;
    rig.leftMainGearPivot.position.y = -0.34 + retract * 0.24;
    rig.leftMainGearPivot.scale.setScalar(tuckScale);

    rig.rightMainGearPivot.rotation.z = -retract * 1.42;
    rig.rightMainGearPivot.position.y = -0.34 + retract * 0.24;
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
