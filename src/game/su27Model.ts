import * as THREE from 'three';
import type { TeamId } from '../shared/protocol';
import { createSculptedCanopyGeometry } from './aircraftPartHelpers';

export interface Su27Rig {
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
  leftWingtipLocal: THREE.Vector3;
  rightWingtipLocal: THREE.Vector3;
  muzzleLocal: THREE.Vector3;
  dispose: () => void;
}

function createSu27SplinterTexture(team: TeamId, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = team === 'BLUE' ? '#8ea5bd' : '#8596a8';
  ctx.fillRect(0, 0, 512, 512);

  // Splinter camouflage polygons (Flanker air superiority scheme)
  const palette =
    team === 'BLUE'
      ? ['#5b7896', '#b7c7d6', '#3d5875', '#6e8ba8']
      : ['#54697d', '#a9bac9', '#3b4b5c', '#6c7c8d'];

  for (let i = 0; i < 28; i++) {
    ctx.fillStyle = palette[i % palette.length];
    ctx.beginPath();
    const x = ((i * 97) % 512) - 40;
    const y = ((i * 131) % 512) - 40;
    ctx.moveTo(x, y);
    ctx.lineTo(x + 95 + (i % 5) * 18, y + 18);
    ctx.lineTo(x + 65, y + 95 + (i % 4) * 16);
    ctx.lineTo(x - 25, y + 60);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle riveted panel grid
  ctx.strokeStyle = 'rgba(22, 30, 42, 0.24)';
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy || 4);
  return tex;
}

function createRussianMissileMesh(isLongRange: boolean, teamAccent: number): THREE.Group {
  const g = new THREE.Group();
  const len = isLongRange ? 3.2 : 2.35;
  const rad = isLongRange ? 0.11 : 0.08;
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(rad, rad, len, 10).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xe6ecf2, roughness: 0.35, metalness: 0.25 }),
  );
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(rad, 0.35, 10).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.18, metalness: 0.78 }),
  );
  nose.position.z = -len * 0.5 - 0.16;

  const finGeo = new THREE.BoxGeometry(isLongRange ? 0.55 : 0.4, 0.02, 0.28);
  const finMat = new THREE.MeshStandardMaterial({ color: teamAccent, roughness: 0.45 });
  const f1 = new THREE.Mesh(finGeo, finMat);
  f1.position.z = len * 0.36;
  const f2 = f1.clone();
  f2.rotation.z = Math.PI / 2;
  g.add(body, nose, f1, f2);
  return g;
}

export function createSu27Model(
  team: TeamId,
  isSoftwareGl: boolean,
  maxAnisotropy = 4,
): Su27Rig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const teamAccent = team === 'BLUE' ? 0x22a6f2 : 0xe5484d;
  const hullTex = track(createSu27SplinterTexture(team, maxAnisotropy));

  const hullMat = track(
    new THREE.MeshStandardMaterial({
      map: hullTex,
      roughness: 0.46,
      metalness: 0.38,
    }),
  );

  const titaniumMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b4859,
      roughness: 0.25,
      metalness: 0.85,
    }),
  );

  const radomeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.58,
      metalness: 0.12,
    }),
  );

  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: teamAccent,
      roughness: 0.55,
      metalness: 0.2,
    }),
  );

  // 1. Sleek Droop Forward Nose & Central Spine
  const noseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.24, 0.9),
    new THREE.Vector2(0.48, 2.2),
    new THREE.Vector2(0.68, 4.0),
    new THREE.Vector2(0.76, 6.8),
    new THREE.Vector2(0.72, 10.6),
    new THREE.Vector2(0.42, 13.8),
  ];
  const fuseGeo = track(new THREE.LatheGeometry(noseProfile, 22));
  fuseGeo.rotateX(Math.PI / 2);
  fuseGeo.translate(0, 0, -7.8);
  fuseGeo.scale(1.15, 0.72, 1.0);
  fuseGeo.computeVertexNormals();
  const fuseMesh = new THREE.Mesh(fuseGeo, hullMat);
  fuseMesh.castShadow = !isSoftwareGl;
  fuseMesh.receiveShadow = true;
  root.add(fuseMesh);

  // White dielectric radome tip + IRST ball ahead of windscreen
  const radome = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.32, 1.55, 18).rotateX(-Math.PI / 2)),
    radomeMat,
  );
  radome.position.set(0, -0.05, -7.15);
  const irstBall = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 10, 10)), titaniumMat);
  irstBall.position.set(0.18, 0.48, -4.95);
  root.add(radome, irstBall);

  // Signature Flanker tail stinger boom between twin engines
  const stinger = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.18, 0.34, 3.4, 12).rotateX(Math.PI / 2)),
    hullMat,
  );
  stinger.position.set(0, 0.05, 6.2);
  root.add(stinger);

  // 2. Signature Blended Wing-Body LERX Strakes + Wide Swept Main Wings
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0.6, -4.2);
  wingShape.quadraticCurveTo(1.75, -1.8, 2.15, -0.2);
  wingShape.lineTo(6.65, 3.25);
  wingShape.lineTo(6.65, 4.25);
  wingShape.lineTo(1.6, 3.9);
  wingShape.lineTo(0.6, 3.4);
  wingShape.closePath();

  const wingGeo = track(
    new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.13,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    }),
  );
  wingGeo.rotateX(Math.PI / 2);

  const rightWing = new THREE.Mesh(wingGeo, hullMat);
  rightWing.position.set(0, 0.02, 0.2);
  rightWing.castShadow = !isSoftwareGl;
  rightWing.receiveShadow = true;
  const leftWing = rightWing.clone();
  leftWing.scale.x = -1;
  root.add(rightWing, leftWing);

  // Animated flaperons
  const flaperonGeo = track(new THREE.BoxGeometry(3.2, 0.07, 0.52));
  const rightFlaperon = new THREE.Mesh(flaperonGeo, hullMat);
  rightFlaperon.position.set(3.8, -0.02, 4.18);
  const leftFlaperon = new THREE.Mesh(flaperonGeo, hullMat);
  leftFlaperon.position.set(-3.8, -0.02, 4.18);
  root.add(rightFlaperon, leftFlaperon);

  // 3. Wide-Spaced Twin AL-31F Engine Nacelles + Titanium Nozzles
  const nacelleGeo = track(new THREE.BoxGeometry(0.98, 0.84, 7.6));
  const intakeLipGeo = track(new THREE.BoxGeometry(0.92, 0.68, 0.24));
  const nozzleGeo = track(new THREE.CylinderGeometry(0.45, 0.54, 1.1, 16, 1, true).rotateX(Math.PI / 2));

  const burnerOuterGeo = track(new THREE.ConeGeometry(0.42, 3.8, 16, 1, true));
  burnerOuterGeo.rotateX(Math.PI / 2);
  burnerOuterGeo.translate(0, 0, 1.9);
  const burnerOuterMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xff822e,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const burnerCoreGeo = track(new THREE.ConeGeometry(0.22, 2.2, 12));
  burnerCoreGeo.rotateX(Math.PI / 2);
  burnerCoreGeo.translate(0, 0, 1.1);
  const burnerCoreMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xa8ecff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  const afterburnerCones: THREE.Mesh[] = [];
  const afterburnerCores: THREE.Mesh[] = [];

  for (const side of [-1, 1]) {
    const nacelle = new THREE.Mesh(nacelleGeo, hullMat);
    nacelle.position.set(side * 1.18, -0.24, 1.95);
    nacelle.castShadow = !isSoftwareGl;
    const lip = new THREE.Mesh(intakeLipGeo, titaniumMat);
    lip.position.set(side * 1.18, -0.32, -1.85);
    const shroud = new THREE.Mesh(nozzleGeo, titaniumMat);
    shroud.position.set(side * 1.18, -0.14, 6.2);

    const cone = new THREE.Mesh(burnerOuterGeo, burnerOuterMat);
    cone.position.set(side * 1.18, -0.14, 6.65);
    const core = new THREE.Mesh(burnerCoreGeo, burnerCoreMat);
    core.position.set(side * 1.18, -0.14, 6.65);

    root.add(nacelle, lip, shroud, cone, core);
    afterburnerCones.push(cone);
    afterburnerCores.push(core);
  }

  // 4. All-Moving Horizontal Stabilators
  const stabShape = new THREE.Shape();
  stabShape.moveTo(0.8, -0.25);
  stabShape.lineTo(3.45, 1.35);
  stabShape.lineTo(3.45, 2.05);
  stabShape.lineTo(0.9, 1.9);
  stabShape.closePath();
  const stabGeo = track(
    new THREE.ExtrudeGeometry(stabShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 2,
    }),
  );
  stabGeo.rotateX(Math.PI / 2);
  const rightStab = new THREE.Mesh(stabGeo, hullMat);
  rightStab.position.set(0.65, -0.05, 5.15);
  const leftStab = rightStab.clone();
  leftStab.scale.x = -1;
  leftStab.position.x = -0.65;
  root.add(rightStab, leftStab);

  // 5. Twin Vertical Tail Fins + Animated Rudders (Mounted over engine nacelles)
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.lineTo(2.45, 0);
  tailShape.lineTo(3.35, 2.4);
  tailShape.lineTo(2.4, 2.4);
  tailShape.lineTo(0.65, 0.35);
  tailShape.closePath();
  const tailGeo = track(
    new THREE.ExtrudeGeometry(tailShape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 2,
    }),
  );
  tailGeo.rotateY(-Math.PI / 2);

  const rudderGeo = track(new THREE.BoxGeometry(0.08, 1.65, 0.52));
  const rudders: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(tailGeo, hullMat);
    fin.position.set(side * 1.24, 0.22, 3.25);
    fin.rotation.z = -side * 0.08;
    fin.castShadow = !isSoftwareGl;

    const band = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.32, 1.05)), accentMat);
    band.position.set(side * 1.38, 2.32, 5.85);

    const rudder = new THREE.Mesh(rudderGeo, hullMat);
    rudder.position.set(side * 1.32, 1.32, 6.25);
    rudder.rotation.z = -side * 0.08;
    root.add(fin, band, rudder);
    rudders.push(rudder);
  }
  const [leftRudder, rightRudder] = rudders;

  // 6. Wingtip R-73 & Underwing R-27ER Missiles
  const missileMeshes: THREE.Group[] = [];
  const slots: Array<{ pos: [number, number, number]; long: boolean }> = [
    { pos: [-6.7, -0.02, 3.7], long: false },
    { pos: [6.7, -0.02, 3.7], long: false },
    { pos: [-4.2, -0.26, 2.8], long: false },
    { pos: [4.2, -0.26, 2.8], long: false },
    { pos: [-2.4, -0.35, 1.8], long: true },
    { pos: [2.4, -0.35, 1.8], long: true },
  ];
  for (const s of slots) {
    const m = createRussianMissileMesh(s.long, teamAccent);
    m.position.set(...s.pos);
    root.add(m);
    missileMeshes.push(m);
  }

  // 7. Cockpit, Pilot & Flush Sculpted Canopy
  const tub = new THREE.Mesh(track(new THREE.BoxGeometry(0.82, 0.36, 2.45)), titaniumMat);
  tub.position.set(0, 0.34, -3.55);
  root.add(tub);

  const pilotGroup = new THREE.Group();
  const suitMat = track(new THREE.MeshStandardMaterial({ color: 0x2f4358, roughness: 0.65 }));
  const visorMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.16, metalness: 0.8 }));
  const torso = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.18, 0.28, 6, 10)), suitMat);
  torso.position.set(0, 0.58, -3.45);
  const helmet = new THREE.Mesh(track(new THREE.SphereGeometry(0.155, 12, 10)), visorMat);
  helmet.position.set(0, 0.86, -3.5);
  pilotGroup.add(torso, helmet);
  root.add(pilotGroup);

  const canopyGeo = createSculptedCanopyGeometry(0.82, 0.54, 2.95, track, false);
  const canopyMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xcbe8ff,
      roughness: 0.08,
      metalness: 0.06,
      clearcoat: 1.0,
      transmission: isSoftwareGl ? 0 : 0.6,
      ior: 1.5,
      thickness: 0.24,
      transparent: true,
      opacity: isSoftwareGl ? 0.42 : 0.7,
      depthWrite: false,
    }),
  );
  const canopyMesh = new THREE.Mesh(canopyGeo, canopyMat);
  canopyMesh.position.set(0, 0.44, -3.5);
  canopyMesh.renderOrder = 5;
  root.add(canopyMesh);

  // 8. Retractable Landing Gear
  const gearGroup = new THREE.Group();
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.9 }));
  const strutGeo = track(new THREE.CylinderGeometry(0.055, 0.055, 0.96, 8));
  const tireGeo = track(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12).rotateZ(Math.PI / 2));

  const noseGearPivot = new THREE.Group();
  noseGearPivot.position.set(0, -0.34, -4.1);
  const noseStrut = new THREE.Mesh(strutGeo, titaniumMat);
  noseStrut.position.set(0, -0.48, 0);
  const noseTire = new THREE.Mesh(tireGeo, tireMat);
  noseTire.position.set(0, -0.94, 0);
  noseGearPivot.add(noseStrut, noseTire);
  gearGroup.add(noseGearPivot);

  const buildMainGearPivot = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 1.45, -0.34, 1.6);
    const strut = new THREE.Mesh(strutGeo, titaniumMat);
    strut.position.set(0, -0.48, 0);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.position.set(0, -0.94, 0);
    pivot.add(strut, tire);
    gearGroup.add(pivot);
    return pivot;
  };
  const leftMainGearPivot = buildMainGearPivot(-1);
  const rightMainGearPivot = buildMainGearPivot(1);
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
    leftWingtipLocal: new THREE.Vector3(-6.75, 0.0, 4.1),
    rightWingtipLocal: new THREE.Vector3(6.75, 0.0, 4.1),
    muzzleLocal: new THREE.Vector3(0.48, 0.12, -4.2),
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function updateSu27RigAnimation(
  rig: Su27Rig,
  throttle: number,
  afterburner: boolean,
  pitchInput: number,
  rollInput: number,
  yawInput: number,
  missilesRemaining: number,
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
  rig.leftRudder.rotation.y = -yawInput * 0.42;
  rig.rightRudder.rotation.y = -yawInput * 0.42;

  const g = THREE.MathUtils.clamp(gearAmount, 0, 1);
  const retract = 1 - g;
  rig.gearGroup.visible = g > 0.03;
  if (rig.gearGroup.visible) {
    const tuckScale = THREE.MathUtils.clamp(g * 1.45, 0.22, 1);
    rig.noseGearPivot.rotation.x = -retract * 1.48;
    rig.noseGearPivot.position.y = -0.34 + retract * 0.26;
    rig.noseGearPivot.scale.setScalar(tuckScale);

    rig.leftMainGearPivot.rotation.z = retract * 1.4;
    rig.leftMainGearPivot.position.y = -0.34 + retract * 0.26;
    rig.leftMainGearPivot.scale.setScalar(tuckScale);

    rig.rightMainGearPivot.rotation.z = -retract * 1.4;
    rig.rightMainGearPivot.position.y = -0.34 + retract * 0.26;
    rig.rightMainGearPivot.scale.setScalar(tuckScale);
  }

  for (let i = 0; i < rig.missileMeshes.length; i++) {
    rig.missileMeshes[i].visible = i < missilesRemaining;
  }

  const flicker = 0.92 + Math.sin(time * 48) * 0.08 + Math.cos(time * 73) * 0.05;
  const thrustScale = afterburner ? 1.5 * flicker : Math.max(0.2, throttle * 0.6 * flicker);
  for (const cone of rig.afterburnerCones) {
    cone.visible = throttle > 0.15 || afterburner;
    cone.scale.set(afterburner ? 1.05 : 0.72, afterburner ? 1.05 : 0.72, thrustScale);
  }
  for (const core of rig.afterburnerCores) {
    core.visible = afterburner || throttle > 0.55;
    core.scale.set(afterburner ? 1.0 : 0.65, afterburner ? 1.0 : 0.65, thrustScale * 0.95);
  }

  rig.pilotGroup.visible = !isCockpitView;
  rig.canopyMesh.visible = !isCockpitView;
}
