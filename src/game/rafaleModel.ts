import * as THREE from 'three';
import type { TeamId } from '../shared/protocol';
import {
  addDetailedCockpitAssembly,
  addWingtipNavLights,
  createDetailedBombMesh,
  createFeatheredNozzleGroup,
} from './aircraftPartHelpers';

export interface RafaleRig {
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

function createRafaleTexture(team: TeamId, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = team === 'BLUE' ? '#6b7785' : '#636873';
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = team === 'BLUE' ? '#586472' : '#50555f';
  ctx.fillRect(0, 0, 512, 180);

  ctx.strokeStyle = 'rgba(18, 22, 28, 0.25)';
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

  ctx.fillStyle = team === 'BLUE' ? '#2563eb' : '#e11d48';
  ctx.fillRect(0, 486, 512, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy || 4);
  return tex;
}

function createMicaMissileMesh(teamAccent: number): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 2.55, 10).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xe6ecf2, roughness: 0.34, metalness: 0.25 }),
  );
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.075, 0.32, 10).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.8 }),
  );
  nose.position.z = -1.42;
  const finGeo = new THREE.BoxGeometry(0.42, 0.02, 0.28);
  const finMat = new THREE.MeshStandardMaterial({ color: teamAccent, roughness: 0.45 });
  const f1 = new THREE.Mesh(finGeo, finMat);
  f1.position.z = 0.92;
  const f2 = f1.clone();
  f2.rotation.z = Math.PI / 2;
  g.add(body, nose, f1, f2);
  return g;
}

export function createRafaleModel(
  team: TeamId,
  isSoftwareGl: boolean,
  maxAnisotropy = 4,
): RafaleRig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const teamAccent = team === 'BLUE' ? 0x22a6f2 : 0xe5484d;
  const hullTex = track(createRafaleTexture(team, maxAnisotropy));

  const hullMat = track(
    new THREE.MeshStandardMaterial({ map: hullTex, roughness: 0.42, metalness: 0.4 }),
  );
  const radomeMat = track(
    new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.38, metalness: 0.32 }),
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1c222b, roughness: 0.25, metalness: 0.86 }),
  );
  const titaniumMat = track(
    new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.28, metalness: 0.84 }),
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({ color: teamAccent, roughness: 0.42, metalness: 0.3 }),
  );

  // Sleek blended French delta fuselage
  const centerBody = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.64, 0.78, 7.3, 14).rotateX(Math.PI / 2)),
    hullMat,
  );
  centerBody.scale.set(1.24, 0.84, 1);
  centerBody.position.set(0, 0.08, 0.55);
  centerBody.castShadow = !isSoftwareGl;
  root.add(centerBody);

  const fwdNose = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.24, 0.64, 3.4, 14).rotateX(Math.PI / 2)),
    hullMat,
  );
  fwdNose.scale.set(1.02, 0.86, 1);
  fwdNose.position.set(0, 0.04, -4.75);
  root.add(fwdNose);

  const radome = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.25, 1.8, 14).rotateX(-Math.PI / 2)),
    radomeMat,
  );
  radome.position.set(0, 0.02, -7.32);
  root.add(radome);

  // Signature fixed starboard refueling probe ahead of canopy
  const probe = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.032, 0.04, 1.15, 8).rotateX(Math.PI / 2)),
    darkMetalMat,
  );
  probe.position.set(0.32, 0.36, -5.05);
  probe.rotation.y = 0.08;
  root.add(probe);

  // Semi-ventral kidney engine intakes
  for (const s of [-1, 1]) {
    const intake = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.38, 0.42, 4.1, 12).rotateX(Math.PI / 2)),
      hullMat,
    );
    intake.scale.set(1.1, 0.78, 1);
    intake.position.set(s * 0.78, -0.14, -0.2);
    const lip = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.35, 0.35, 0.14, 12).rotateX(Math.PI / 2)),
      darkMetalMat,
    );
    lip.position.set(s * 0.78, -0.14, -2.25);
    root.add(intake, lip);
  }

  // Twin closely-spaced M88 engine nozzles + afterburners
  const afterburnerCones: THREE.Mesh[] = [];
  const afterburnerCores: THREE.Mesh[] = [];
  const abMat = track(
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.86, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  const coreMat = track(
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.94, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  const coneGeo = track(new THREE.ConeGeometry(0.36, 3.1, 12).rotateX(Math.PI / 2).translate(0, 0, 1.55));
  const coreGeo = track(new THREE.ConeGeometry(0.2, 1.75, 10).rotateX(Math.PI / 2).translate(0, 0, 0.88));

  for (const s of [-1, 1]) {
    const noz = createFeatheredNozzleGroup(0.38, 0.88, track, darkMetalMat, titaniumMat);
    noz.position.set(s * 0.38, 0.04, 4.55);
    const ab = new THREE.Mesh(coneGeo, abMat);
    ab.position.set(s * 0.38, 0.04, 4.95);
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.set(s * 0.38, 0.04, 4.95);
    root.add(noz, ab, core);
    afterburnerCones.push(ab);
    afterburnerCores.push(core);
  }

  // Gold-tinted ITO Framed Canopy & Pilot
  const { canopyMesh, pilotGroup } = addDetailedCockpitAssembly(
    {
      root,
      center: [0, 0.66, -3.25],
      length: 2.75,
      width: 0.84,
      height: 0.66,
      goldTint: true,
      isSoftwareGl,
    },
    track,
  );

  // Close-coupled forward canards (high-mounted just behind cockpit)
  const canardShape = new THREE.Shape();
  canardShape.moveTo(0, 0.65);
  canardShape.lineTo(1.72, -0.35);
  canardShape.lineTo(1.72, -0.95);
  canardShape.lineTo(0, -0.58);
  canardShape.closePath();
  const canardGeo = track(new THREE.ExtrudeGeometry(canardShape, { depth: 0.07, bevelEnabled: false }));
  canardGeo.rotateX(Math.PI / 2);

  const leftCanard = new THREE.Mesh(canardGeo, hullMat);
  leftCanard.scale.x = -1;
  leftCanard.position.set(-0.62, 0.34, -2.05);
  const rightCanard = new THREE.Mesh(canardGeo, hullMat);
  rightCanard.position.set(0.62, 0.34, -2.05);
  root.add(leftCanard, rightCanard);

  // Signature compound swept delta wing + wingtip MICA rails
  const deltaShape = new THREE.Shape();
  deltaShape.moveTo(0, 2.25);
  deltaShape.lineTo(4.65, -1.35);
  deltaShape.lineTo(4.65, -2.7);
  deltaShape.lineTo(0, -2.45);
  deltaShape.closePath();
  const deltaGeo = track(new THREE.ExtrudeGeometry(deltaShape, { depth: 0.1, bevelEnabled: false }));
  deltaGeo.rotateX(Math.PI / 2);

  const leftWing = new THREE.Mesh(deltaGeo, hullMat);
  leftWing.scale.x = -1;
  leftWing.position.set(-0.82, 0.04, 1.35);
  const rightWing = new THREE.Mesh(deltaGeo, hullMat);
  rightWing.position.set(0.82, 0.04, 1.35);
  root.add(leftWing, rightWing);

  const railGeo = track(new THREE.BoxGeometry(0.12, 0.1, 1.95));
  const leftRail = new THREE.Mesh(railGeo, darkMetalMat);
  leftRail.position.set(-5.48, 0.04, 3.35);
  const rightRail = new THREE.Mesh(railGeo, darkMetalMat);
  rightRail.position.set(5.48, 0.04, 3.35);
  root.add(leftRail, rightRail);
  addWingtipNavLights(root, [-5.52, 0.04, 3.85], [5.52, 0.04, 3.85], track, 0.075);

  // Trailing-edge Elevons
  const elevonGeo = track(new THREE.BoxGeometry(2.65, 0.07, 0.56));
  const leftElevon = new THREE.Mesh(elevonGeo, hullMat);
  leftElevon.position.set(-2.9, 0.04, 3.85);
  const rightElevon = new THREE.Mesh(elevonGeo, hullMat);
  rightElevon.position.set(2.9, 0.04, 3.85);
  root.add(leftElevon, rightElevon);

  // Tall single swept vertical fin with top Spectra EW pod
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(2.4, 0);
  finShape.lineTo(3.15, 2.28);
  finShape.lineTo(2.1, 2.28);
  finShape.closePath();
  const finGeo = track(new THREE.ExtrudeGeometry(finShape, { depth: 0.1, bevelEnabled: false }));
  finGeo.rotateY(Math.PI / 2);
  const finMesh = new THREE.Mesh(finGeo, hullMat);
  finMesh.position.set(-0.05, 0.45, 2.15);

  const ewPod = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.24, 1.15)), accentMat);
  ewPod.position.set(0, 2.72, 4.75);
  const rudder = new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 1.55, 0.48)), hullMat);
  rudder.position.set(0, 1.38, 4.9);
  root.add(finMesh, ewPod, rudder);

  // Wingtip & Underwing MICA / Meteor Missiles
  const missileMeshes: THREE.Group[] = [];
  const mounts: Array<[number, number, number]> = [
    [-5.55, 0.04, 3.2],
    [5.55, 0.04, 3.2],
    [-2.5, -0.22, 1.85],
    [2.5, -0.22, 1.85],
    [-3.75, -0.22, 2.45],
    [3.75, -0.22, 2.45],
  ];
  for (const [mx, my, mz] of mounts) {
    const m = createMicaMissileMesh(teamAccent);
    m.position.set(mx, my, mz);
    root.add(m);
    missileMeshes.push(m);
  }

  // Underwing AASM Hammer / EXOCET Ordnance
  const bombMeshes: THREE.Group[] = [];
  const bombMounts: Array<[number, number, number]> = [
    [-1.85, -0.3, 1.45],
    [1.85, -0.3, 1.45],
    [-3.1, -0.3, 2.05],
    [3.1, -0.3, 2.05],
  ];
  for (const [bx, by, bz] of bombMounts) {
    const b = createDetailedBombMesh('AGM', team, track);
    b.position.set(bx, by, bz);
    root.add(b);
    bombMeshes.push(b);
  }

  // Retractable Tricycle Gear
  const gearGroup = new THREE.Group();
  const strutMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.72 }));
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x161a1f, roughness: 0.86 }));

  const noseGearPivot = new THREE.Group();
  noseGearPivot.position.set(0, -0.34, -4.1);
  const noseStrut = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.05, 0.94, 8)), strutMat);
  noseStrut.position.y = -0.46;
  const noseWheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.23, 0.23, 0.18, 12).rotateZ(Math.PI / 2)), tireMat);
  noseWheel.position.y = -0.94;
  noseGearPivot.add(noseStrut, noseWheel);

  const leftMainGearPivot = new THREE.Group();
  leftMainGearPivot.position.set(-1.3, -0.28, 1.45);
  const lmStrut = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.07, 0.98, 8)), strutMat);
  lmStrut.position.y = -0.48;
  const lmWheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14).rotateZ(Math.PI / 2)), tireMat);
  lmWheel.position.set(-0.08, -0.98, 0);
  leftMainGearPivot.add(lmStrut, lmWheel);

  const rightMainGearPivot = new THREE.Group();
  rightMainGearPivot.position.set(1.3, -0.28, 1.45);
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
    leftWingtipLocal: new THREE.Vector3(-5.55, 0.04, 3.8),
    rightWingtipLocal: new THREE.Vector3(5.55, 0.04, 3.8),
    muzzleLocal: new THREE.Vector3(-0.78, -0.1, -2.5),
    exhaustLocal: new THREE.Vector3(0, 0.04, 5.1),
    cockpitEyeLocal: new THREE.Vector3(0, 1.0, -3.32),
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function updateRafaleRigAnimation(
  rig: RafaleRig,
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
  rig.leftCanard.rotation.x = elev * 0.65 - aileron * 0.18;
  rig.rightCanard.rotation.x = elev * 0.65 + aileron * 0.18;
  rig.leftElevon.rotation.x = -elev * 0.72 - aileron;
  rig.rightElevon.rotation.x = -elev * 0.72 + aileron;
  rig.rudder.rotation.y = -yawInput * 0.42;

  const g = THREE.MathUtils.clamp(gearAmount, 0, 1);
  const retract = 1 - g;
  rig.gearGroup.visible = g > 0.03;
  if (rig.gearGroup.visible) {
    const tuckScale = THREE.MathUtils.clamp(g * 1.45, 0.22, 1);
    rig.noseGearPivot.rotation.x = -retract * 1.48;
    rig.noseGearPivot.position.y = -0.34 + retract * 0.25;
    rig.noseGearPivot.scale.setScalar(tuckScale);

    rig.leftMainGearPivot.rotation.z = retract * 1.4;
    rig.leftMainGearPivot.position.y = -0.28 + retract * 0.23;
    rig.leftMainGearPivot.scale.setScalar(tuckScale);

    rig.rightMainGearPivot.rotation.z = -retract * 1.4;
    rig.rightMainGearPivot.position.y = -0.28 + retract * 0.23;
    rig.rightMainGearPivot.scale.setScalar(tuckScale);
  }

  for (let i = 0; i < rig.missileMeshes.length; i++) {
    rig.missileMeshes[i].visible = i < missilesRemaining;
  }
  for (let i = 0; i < rig.bombMeshes.length; i++) {
    rig.bombMeshes[i].visible = i < bombsRemaining;
  }

  const flicker = 0.92 + Math.sin(time * 50) * 0.08 + Math.cos(time * 74) * 0.05;
  const thrustScale = afterburner ? 1.48 * flicker : Math.max(0.2, throttle * 0.58 * flicker);
  for (const cone of rig.afterburnerCones) {
    cone.visible = throttle > 0.14 || afterburner;
    cone.scale.set(afterburner ? 1.02 : 0.68, afterburner ? 1.02 : 0.68, thrustScale);
  }
  for (const core of rig.afterburnerCores) {
    core.visible = afterburner || throttle > 0.52;
    core.scale.set(afterburner ? 0.96 : 0.62, afterburner ? 0.96 : 0.62, thrustScale * 0.95);
  }

  rig.pilotGroup.visible = !isCockpitView;
  rig.canopyMesh.visible = !isCockpitView;
}
