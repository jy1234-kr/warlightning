import * as THREE from 'three';
import type { TeamId } from '../shared/protocol';
import { createSculptedCanopyGeometry } from './aircraftPartHelpers';

export interface Mig31Rig {
  root: THREE.Group;
  leftAileron: THREE.Mesh;
  rightAileron: THREE.Mesh;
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

function createMig31HullTexture(team: TeamId, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // High-altitude Soviet / Russian interceptor steel-grey finish
  ctx.fillStyle = team === 'BLUE' ? '#8b96a3' : '#7b8490';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const w = 16 + Math.random() * 48;
    const h = 12 + Math.random() * 34;
    const shade = 108 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgba(${shade}, ${shade + 4}, ${shade + 10}, 0.25)`;
    ctx.fillRect(x, y, w, h);
  }

  // Steel panel seams & heat-resistant titanium leading edges
  ctx.strokeStyle = 'rgba(20, 24, 30, 0.32)';
  ctx.lineWidth = 1.4;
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

function createR33MissileMesh(isR33: boolean, teamAccent: number): THREE.Group {
  const g = new THREE.Group();
  const len = isR33 ? 3.5 : 2.15;
  const rad = isR33 ? 0.13 : 0.08;
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(rad, rad, len, 10).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.34, metalness: 0.28 }),
  );
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(rad, 0.4, 10).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.2, metalness: 0.8 }),
  );
  nose.position.z = -len * 0.5 - 0.18;

  const finGeo = new THREE.BoxGeometry(isR33 ? 0.52 : 0.38, 0.025, 0.3);
  const finMat = new THREE.MeshStandardMaterial({ color: teamAccent, roughness: 0.45 });
  const f1 = new THREE.Mesh(finGeo, finMat);
  f1.position.z = len * 0.36;
  const f2 = f1.clone();
  f2.rotation.z = Math.PI / 2;
  g.add(body, nose, f1, f2);
  return g;
}

export function createMig31Model(
  team: TeamId,
  isSoftwareGl: boolean,
  maxAnisotropy = 4,
): Mig31Rig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const teamAccent = team === 'BLUE' ? 0x22a6f2 : 0xe5484d;
  const hullTex = track(createMig31HullTexture(team, maxAnisotropy));

  const hullMat = track(
    new THREE.MeshStandardMaterial({
      map: hullTex,
      roughness: 0.42,
      metalness: 0.48,
    }),
  );

  const darkSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e242c,
      roughness: 0.24,
      metalness: 0.88,
    }),
  );

  const radomeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.65,
      metalness: 0.15,
    }),
  );

  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: teamAccent,
      roughness: 0.52,
      metalness: 0.22,
    }),
  );

  // 1. Long Heavy Interceptor Nose & Fuselage Spine
  const fuseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.22, 1.0),
    new THREE.Vector2(0.54, 2.8),
    new THREE.Vector2(0.76, 5.2),
    new THREE.Vector2(0.84, 10.6),
    new THREE.Vector2(0.76, 14.5),
  ];
  const fuseGeo = track(new THREE.LatheGeometry(fuseProfile, 20));
  fuseGeo.rotateX(Math.PI / 2);
  fuseGeo.translate(0, 0, -8.1);
  fuseGeo.scale(1.16, 0.82, 1.0);
  fuseGeo.computeVertexNormals();
  const fuselage = new THREE.Mesh(fuseGeo, hullMat);
  fuselage.castShadow = !isSoftwareGl;
  fuselage.receiveShadow = true;
  root.add(fuselage);

  const radome = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.4, 2.0, 18).rotateX(-Math.PI / 2)),
    radomeMat,
  );
  radome.position.set(0, -0.02, -7.25);
  root.add(radome);

  // 2. Signature Boxy Lateral Cheek Air Intakes + Splitter Ramps
  const intakeBoxGeo = track(new THREE.BoxGeometry(0.82, 0.92, 8.2));
  const splitterGeo = track(new THREE.BoxGeometry(0.76, 0.82, 0.25));
  for (const side of [-1, 1]) {
    const intake = new THREE.Mesh(intakeBoxGeo, hullMat);
    intake.position.set(side * 1.12, -0.04, 1.05);
    intake.castShadow = !isSoftwareGl;
    const lip = new THREE.Mesh(splitterGeo, darkSteelMat);
    lip.position.set(side * 1.12, -0.04, -3.05);
    root.add(intake, lip);
  }

  // 3. High-Mounted Clipped Swept Delta Wings
  const wingShape = new THREE.Shape();
  wingShape.moveTo(1.25, -1.6);
  wingShape.lineTo(6.15, 2.55);
  wingShape.lineTo(6.15, 3.85);
  wingShape.lineTo(1.25, 3.75);
  wingShape.closePath();

  const wingGeo = track(
    new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.035,
      bevelSegments: 2,
    }),
  );
  wingGeo.rotateX(Math.PI / 2);

  const rightWing = new THREE.Mesh(wingGeo, hullMat);
  rightWing.position.set(0, 0.34, 0.25);
  rightWing.castShadow = !isSoftwareGl;
  const leftWing = rightWing.clone();
  leftWing.scale.x = -1;
  root.add(rightWing, leftWing);

  const aileronGeo = track(new THREE.BoxGeometry(2.6, 0.08, 0.48));
  const rightAileron = new THREE.Mesh(aileronGeo, hullMat);
  rightAileron.position.set(3.8, 0.28, 3.98);
  const leftAileron = new THREE.Mesh(aileronGeo, hullMat);
  leftAileron.position.set(-3.8, 0.28, 3.98);
  root.add(rightAileron, leftAileron);

  // 4. All-Moving Swept Horizontal Stabilators
  const stabShape = new THREE.Shape();
  stabShape.moveTo(0.85, -0.3);
  stabShape.lineTo(3.55, 1.35);
  stabShape.lineTo(3.55, 2.05);
  stabShape.lineTo(0.95, 1.9);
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
  rightStab.position.set(0.4, -0.08, 5.15);
  const leftStab = rightStab.clone();
  leftStab.scale.x = -1;
  leftStab.position.x = -0.4;
  root.add(rightStab, leftStab);

  // 5. Large Twin Outward-Canted Vertical Tail Fins
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.lineTo(2.7, 0);
  tailShape.lineTo(3.6, 2.55);
  tailShape.lineTo(2.45, 2.55);
  tailShape.lineTo(0.65, 0.4);
  tailShape.closePath();
  const tailGeo = track(
    new THREE.ExtrudeGeometry(tailShape, {
      depth: 0.11,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    }),
  );
  tailGeo.rotateY(-Math.PI / 2);

  const rudderGeo = track(new THREE.BoxGeometry(0.09, 1.75, 0.56));
  const rudders: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(tailGeo, hullMat);
    fin.position.set(side * 1.18, 0.36, 3.25);
    fin.rotation.z = -side * 0.14;
    fin.castShadow = !isSoftwareGl;

    const band = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.34, 1.15)), accentMat);
    band.position.set(side * 1.46, 2.58, 5.95);

    const rudder = new THREE.Mesh(rudderGeo, hullMat);
    rudder.position.set(side * 1.38, 1.45, 6.45);
    rudder.rotation.z = -side * 0.14;
    root.add(fin, band, rudder);
    rudders.push(rudder);
  }
  const [leftRudder, rightRudder] = rudders;

  // 6. Massive Twin D-30F6 Afterburner Nozzles + Plumes
  const nozzleGeo = track(new THREE.CylinderGeometry(0.56, 0.64, 1.25, 18, 1, true).rotateX(Math.PI / 2));
  const burnerOuterGeo = track(new THREE.ConeGeometry(0.52, 4.4, 16, 1, true));
  burnerOuterGeo.rotateX(Math.PI / 2);
  burnerOuterGeo.translate(0, 0, 2.2);
  const burnerOuterMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xff7020,
      transparent: true,
      opacity: 0.76,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const burnerCoreGeo = track(new THREE.ConeGeometry(0.28, 2.5, 12));
  burnerCoreGeo.rotateX(Math.PI / 2);
  burnerCoreGeo.translate(0, 0, 1.25);
  const burnerCoreMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xbfefff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  const afterburnerCones: THREE.Mesh[] = [];
  const afterburnerCores: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const nozzle = new THREE.Mesh(nozzleGeo, darkSteelMat);
    nozzle.position.set(side * 0.88, -0.06, 6.25);
    const cone = new THREE.Mesh(burnerOuterGeo, burnerOuterMat);
    cone.position.set(side * 0.88, -0.06, 6.85);
    const core = new THREE.Mesh(burnerCoreGeo, burnerCoreMat);
    core.position.set(side * 0.88, -0.06, 6.85);
    root.add(nozzle, cone, core);
    afterburnerCones.push(cone);
    afterburnerCores.push(core);
  }

  // 7. Belly R-33 Long-Range Radar Missiles + Wing R-73 Missiles
  const missileMeshes: THREE.Group[] = [];
  const slots: Array<{ pos: [number, number, number]; r33: boolean }> = [
    { pos: [-3.4, 0.04, 1.9], r33: false },
    { pos: [3.4, 0.04, 1.9], r33: false },
    { pos: [-0.45, -0.78, -0.6], r33: true },
    { pos: [0.45, -0.78, -0.6], r33: true },
    { pos: [-0.45, -0.78, 2.8], r33: true },
    { pos: [0.45, -0.78, 2.8], r33: true },
  ];
  for (const s of slots) {
    const m = createR33MissileMesh(s.r33, teamAccent);
    m.position.set(...s.pos);
    root.add(m);
    missileMeshes.push(m);
  }

  // 8. Tandem Two-Seat Cockpit + Pilot & WSO + Flush Armored Canopy
  const tub = new THREE.Mesh(track(new THREE.BoxGeometry(0.84, 0.36, 3.2)), darkSteelMat);
  tub.position.set(0, 0.4, -3.55);
  root.add(tub);

  const pilotGroup = new THREE.Group();
  const suitMat = track(new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.65 }));
  const helmetMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.6 }));
  for (const pz of [-4.25, -2.85]) {
    const torso = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.175, 0.28, 6, 10)), suitMat);
    torso.position.set(0, 0.62, pz);
    const helmet = new THREE.Mesh(track(new THREE.SphereGeometry(0.15, 12, 10)), helmetMat);
    helmet.position.set(0, 0.9, pz);
    pilotGroup.add(torso, helmet);
  }
  root.add(pilotGroup);

  const canopyGeo = createSculptedCanopyGeometry(0.84, 0.52, 3.45, track, true);
  const canopyMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd0e9ff,
      roughness: 0.1,
      metalness: 0.08,
      clearcoat: 1.0,
      transmission: isSoftwareGl ? 0 : 0.56,
      ior: 1.5,
      thickness: 0.25,
      transparent: true,
      opacity: isSoftwareGl ? 0.46 : 0.72,
      depthWrite: false,
    }),
  );
  const canopyMesh = new THREE.Mesh(canopyGeo, canopyMat);
  canopyMesh.position.set(0, 0.5, -3.55);
  canopyMesh.renderOrder = 5;
  root.add(canopyMesh);

  // 9. Heavy Retractable Tricycle Landing Gear
  const gearGroup = new THREE.Group();
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.9 }));
  const strutGeo = track(new THREE.CylinderGeometry(0.06, 0.06, 1.02, 8));
  const tireGeo = track(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 12).rotateZ(Math.PI / 2));

  const noseGearPivot = new THREE.Group();
  noseGearPivot.position.set(0, -0.34, -4.45);
  const noseStrut = new THREE.Mesh(strutGeo, darkSteelMat);
  noseStrut.position.set(0, -0.5, 0);
  const noseTire = new THREE.Mesh(tireGeo, tireMat);
  noseTire.position.set(0, -0.98, 0);
  noseGearPivot.add(noseStrut, noseTire);
  gearGroup.add(noseGearPivot);

  const buildMainGearPivot = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 1.55, -0.34, 1.55);
    const strut = new THREE.Mesh(strutGeo, darkSteelMat);
    strut.position.set(0, -0.5, 0);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.position.set(0, -0.98, 0);
    pivot.add(strut, tire);
    gearGroup.add(pivot);
    return pivot;
  };
  const leftMainGearPivot = buildMainGearPivot(-1);
  const rightMainGearPivot = buildMainGearPivot(1);
  root.add(gearGroup);

  return {
    root,
    leftAileron,
    rightAileron,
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
    leftWingtipLocal: new THREE.Vector3(-6.2, 0.32, 3.8),
    rightWingtipLocal: new THREE.Vector3(6.2, 0.32, 3.8),
    muzzleLocal: new THREE.Vector3(0.7, -0.38, -2.5),
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function updateMig31RigAnimation(
  rig: Mig31Rig,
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
  const aileron = rollInput * 0.38;
  const elev = pitchInput * 0.36;
  rig.leftAileron.rotation.x = elev - aileron;
  rig.rightAileron.rotation.x = elev + aileron;
  rig.leftStab.rotation.x = -elev * 0.82 - aileron * 0.2;
  rig.rightStab.rotation.x = -elev * 0.82 + aileron * 0.2;
  rig.leftRudder.rotation.y = -yawInput * 0.4;
  rig.rightRudder.rotation.y = -yawInput * 0.4;

  const g = THREE.MathUtils.clamp(gearAmount, 0, 1);
  const retract = 1 - g;
  rig.gearGroup.visible = g > 0.03;
  if (rig.gearGroup.visible) {
    const tuckScale = THREE.MathUtils.clamp(g * 1.45, 0.25, 1);
    rig.noseGearPivot.rotation.x = -retract * 1.48;
    rig.noseGearPivot.position.y = -0.34 + retract * 0.28;
    rig.noseGearPivot.scale.setScalar(tuckScale);

    rig.leftMainGearPivot.rotation.z = retract * 1.42;
    rig.leftMainGearPivot.position.y = -0.34 + retract * 0.28;
    rig.leftMainGearPivot.scale.setScalar(tuckScale);

    rig.rightMainGearPivot.rotation.z = -retract * 1.42;
    rig.rightMainGearPivot.position.y = -0.34 + retract * 0.28;
    rig.rightMainGearPivot.scale.setScalar(tuckScale);
  }

  for (let i = 0; i < rig.missileMeshes.length; i++) {
    rig.missileMeshes[i].visible = i < missilesRemaining;
  }

  const flicker = 0.92 + Math.sin(time * 52) * 0.08 + Math.cos(time * 79) * 0.05;
  const thrustScale = afterburner ? 1.65 * flicker : Math.max(0.22, throttle * 0.65 * flicker);
  for (const cone of rig.afterburnerCones) {
    cone.visible = throttle > 0.15 || afterburner;
    cone.scale.set(afterburner ? 1.12 : 0.74, afterburner ? 1.12 : 0.74, thrustScale);
  }
  for (const core of rig.afterburnerCores) {
    core.visible = afterburner || throttle > 0.55;
    core.scale.set(afterburner ? 1.05 : 0.68, afterburner ? 1.05 : 0.68, thrustScale * 0.96);
  }

  rig.pilotGroup.visible = !isCockpitView;
  rig.canopyMesh.visible = !isCockpitView;
}
