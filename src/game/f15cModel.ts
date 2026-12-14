import * as THREE from 'three';
import type { TeamId } from '../shared/protocol';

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
  leftWingtipLocal: THREE.Vector3;
  rightWingtipLocal: THREE.Vector3;
  muzzleLocal: THREE.Vector3;
  exhaustLocal: THREE.Vector3;
  cockpitEyeLocal: THREE.Vector3;
  dispose: () => void;
}

function createEagleTexture(team: TeamId, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Mod Eagle two-tone air-superiority gray
  ctx.fillStyle = team === 'BLUE' ? '#8b97a4' : '#7b848f';
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = team === 'BLUE' ? '#637181' : '#58616c';
  for (let i = 0; i < 16; i++) {
    ctx.beginPath();
    const x = (i * 113) % 512;
    const y = (i * 149) % 512;
    ctx.ellipse(x, y, 74, 48, (i % 4) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(20, 26, 34, 0.25)';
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

function createEagleMissileMesh(isAmraam: boolean, teamAccent: number): THREE.Group {
  const g = new THREE.Group();
  const len = isAmraam ? 3.05 : 2.3;
  const rad = isAmraam ? 0.092 : 0.075;
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(rad, rad, len, 10).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xe6ecf2, roughness: 0.34, metalness: 0.26 }),
  );
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(rad, 0.32, 10).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.8 }),
  );
  nose.position.z = -len * 0.5 - 0.15;
  const finGeo = new THREE.BoxGeometry(isAmraam ? 0.44 : 0.38, 0.02, 0.24);
  const finMat = new THREE.MeshStandardMaterial({ color: teamAccent, roughness: 0.45 });
  const f1 = new THREE.Mesh(finGeo, finMat);
  f1.position.z = len * 0.36;
  const f2 = f1.clone();
  f2.rotation.z = Math.PI / 2;
  g.add(body, nose, f1, f2);
  return g;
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
  const hullTex = track(createEagleTexture(team, maxAnisotropy));

  const hullMat = track(
    new THREE.MeshStandardMaterial({ map: hullTex, roughness: 0.45, metalness: 0.38 }),
  );
  const radomeMat = track(
    new THREE.MeshStandardMaterial({ color: 0x454f5b, roughness: 0.4, metalness: 0.3 }),
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e2630, roughness: 0.24, metalness: 0.86 }),
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({ color: teamAccent, roughness: 0.42, metalness: 0.3 }),
  );
  const canopyMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xc2e2f4,
      roughness: 0.08,
      metalness: 0.12,
      transparent: true,
      opacity: 0.46,
      transmission: isSoftwareGl ? 0 : 0.35,
    }),
  );

  // Broad flat twin-engine Eagle fuselage deck
  const centerBody = new THREE.Mesh(track(new THREE.BoxGeometry(2.55, 0.96, 8.6)), hullMat);
  centerBody.position.set(0, 0.08, 0.85);
  centerBody.castShadow = !isSoftwareGl;
  root.add(centerBody);

  // Forward fuselage & pointed radar nose
  const fwdFuselage = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.4, 0.88, 4.3, 14).rotateX(Math.PI / 2)),
    hullMat,
  );
  fwdFuselage.scale.set(1.12, 0.88, 1);
  fwdFuselage.position.set(0, 0.12, -5.25);
  root.add(fwdFuselage);

  const radome = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.41, 2.2, 14).rotateX(-Math.PI / 2)),
    radomeMat,
  );
  radome.position.set(0, 0.08, -8.45);
  root.add(radome);

  // Signature F-15C angled rectangular shoulder intakes
  for (const s of [-1, 1]) {
    const intake = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.98, 4.2)), hullMat);
    intake.position.set(s * 1.18, 0.12, -1.65);
    const lip = new THREE.Mesh(track(new THREE.BoxGeometry(0.86, 0.84, 0.14)), darkMetalMat);
    lip.position.set(s * 1.18, 0.14, -3.76);
    lip.rotation.x = 0.2;
    root.add(intake, lip);
  }

  // Twin rear engine booms + exposed titanium collars + F100 exhausts
  const afterburnerCones: THREE.Mesh[] = [];
  const afterburnerCores: THREE.Mesh[] = [];
  const abMat = track(
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  const coreMat = track(
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  const coneGeo = track(new THREE.ConeGeometry(0.46, 3.6, 12).rotateX(Math.PI / 2).translate(0, 0, 1.8));
  const coreGeo = track(new THREE.ConeGeometry(0.26, 2.0, 10).rotateX(Math.PI / 2).translate(0, 0, 1.0));

  for (const s of [-1, 1]) {
    const boom = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.54, 0.56, 3.2, 12).rotateX(Math.PI / 2)),
      hullMat,
    );
    boom.position.set(s * 0.72, 0.08, 4.4);
    const noz = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.46, 0.4, 1.0, 14).rotateX(Math.PI / 2)),
      darkMetalMat,
    );
    noz.position.set(s * 0.72, 0.08, 6.25);
    const ab = new THREE.Mesh(coneGeo, abMat);
    ab.position.set(s * 0.72, 0.08, 6.72);
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.set(s * 0.72, 0.08, 6.72);
    root.add(boom, noz, ab, core);
    afterburnerCones.push(ab);
    afterburnerCores.push(core);
  }

  // High-mounted bubble canopy & pilot
  const pilotGroup = new THREE.Group();
  const seat = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.48, 0.78, 0.48)),
    track(new THREE.MeshStandardMaterial({ color: 0x1e252e, roughness: 0.7 })),
  );
  seat.position.set(0, 0.74, -4.45);
  const helmet = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.19, 12, 10)),
    track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25 })),
  );
  helmet.position.set(0, 1.15, -4.55);
  const visor = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.12, 0.14)), darkMetalMat);
  visor.position.set(0, 1.15, -4.7);
  pilotGroup.add(seat, helmet, visor);
  root.add(pilotGroup);

  const canopyMesh = new THREE.Mesh(track(new THREE.SphereGeometry(0.62, 16, 12)), canopyMat);
  canopyMesh.scale.set(0.84, 0.86, 2.95);
  canopyMesh.position.set(0, 0.94, -4.45);
  root.add(canopyMesh);

  // Broad high-mounted cropped-delta Eagle main wings
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 1.85);
  wingShape.lineTo(5.1, -0.55);
  wingShape.lineTo(5.1, -2.15);
  wingShape.lineTo(0, -1.95);
  wingShape.closePath();
  const wingGeo = track(new THREE.ExtrudeGeometry(wingShape, { depth: 0.12, bevelEnabled: false }));
  wingGeo.rotateX(Math.PI / 2);

  const leftWing = new THREE.Mesh(wingGeo, hullMat);
  leftWing.scale.x = -1;
  leftWing.position.set(-1.32, 0.34, 1.25);
  const rightWing = new THREE.Mesh(wingGeo, hullMat);
  rightWing.position.set(1.32, 0.34, 1.25);
  root.add(leftWing, rightWing);

  // Flaperons
  const flapGeo = track(new THREE.BoxGeometry(2.6, 0.08, 0.62));
  const leftFlaperon = new THREE.Mesh(flapGeo, hullMat);
  leftFlaperon.position.set(-3.3, 0.32, 3.1);
  const rightFlaperon = new THREE.Mesh(flapGeo, hullMat);
  rightFlaperon.position.set(3.3, 0.32, 3.1);
  root.add(leftFlaperon, rightFlaperon);

  // Horizontal stabilators
  const stabShape = new THREE.Shape();
  stabShape.moveTo(0, 0.95);
  stabShape.lineTo(2.45, -0.35);
  stabShape.lineTo(2.45, -1.25);
  stabShape.lineTo(0, -1.05);
  stabShape.closePath();
  const stabGeo = track(new THREE.ExtrudeGeometry(stabShape, { depth: 0.09, bevelEnabled: false }));
  stabGeo.rotateX(Math.PI / 2);

  const leftStab = new THREE.Mesh(stabGeo, hullMat);
  leftStab.scale.x = -1;
  leftStab.position.set(-1.25, 0.12, 5.2);
  const rightStab = new THREE.Mesh(stabGeo, hullMat);
  rightStab.position.set(1.25, 0.12, 5.2);
  root.add(leftStab, rightStab);

  // Upright twin vertical tails with signature anti-flutter tip booms
  const vtailShape = new THREE.Shape();
  vtailShape.moveTo(0, 0);
  vtailShape.lineTo(2.15, 0);
  vtailShape.lineTo(2.35, 2.35);
  vtailShape.lineTo(1.25, 2.35);
  vtailShape.closePath();
  const vtailGeo = track(new THREE.ExtrudeGeometry(vtailShape, { depth: 0.09, bevelEnabled: false }));
  vtailGeo.rotateY(Math.PI / 2);

  const rudderGeo = track(new THREE.BoxGeometry(0.08, 1.55, 0.5));
  const leftVtail = new THREE.Mesh(vtailGeo, hullMat);
  leftVtail.position.set(-1.32, 0.44, 3.85);
  const leftPod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.09, 1.45, 8).rotateX(Math.PI / 2)), accentMat);
  leftPod.position.set(-1.32, 2.8, 5.75);
  const leftRudder = new THREE.Mesh(rudderGeo, hullMat);
  leftRudder.position.set(-1.32, 1.32, 5.98);

  const rightVtail = new THREE.Mesh(vtailGeo, hullMat);
  rightVtail.position.set(1.32, 0.44, 3.85);
  const rightPod = leftPod.clone();
  rightPod.position.x = 1.32;
  const rightRudder = new THREE.Mesh(rudderGeo, hullMat);
  rightRudder.position.set(1.32, 1.32, 5.98);
  root.add(leftVtail, leftPod, leftRudder, rightVtail, rightPod, rightRudder);

  // Underwing + Conformal AIM-120 / AIM-9X Missiles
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
    const m = createEagleMissileMesh(cfg.amraam, teamAccent);
    m.position.set(...cfg.pos);
    root.add(m);
    missileMeshes.push(m);
  }

  // Retractable Tricycle Gear
  const gearGroup = new THREE.Group();
  const strutMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.72 }));
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x161a1f, roughness: 0.86 }));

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
    leftWingtipLocal: new THREE.Vector3(-6.4, 0.34, 2.75),
    rightWingtipLocal: new THREE.Vector3(6.4, 0.34, 2.75),
    muzzleLocal: new THREE.Vector3(1.15, 0.42, -3.6),
    exhaustLocal: new THREE.Vector3(0, 0.08, 6.8),
    cockpitEyeLocal: new THREE.Vector3(0, 1.24, -4.62),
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
