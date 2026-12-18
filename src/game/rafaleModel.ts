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

  // Sleek area-ruled blended French delta fuselage (LatheGeometry aligned to -Z forward)
  const fuseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.22, 0.85),
    new THREE.Vector2(0.46, 2.2),
    new THREE.Vector2(0.68, 4.1),
    new THREE.Vector2(0.76, 6.8),
    new THREE.Vector2(0.74, 10.6),
    new THREE.Vector2(0.56, 13.0),
    new THREE.Vector2(0.42, 13.8),
  ];
  const fuseGeo = track(new THREE.LatheGeometry(fuseProfile, 22));
  fuseGeo.rotateX(Math.PI / 2);
  fuseGeo.translate(0, 0.04, -7.85);
  fuseGeo.scale(1.16, 0.78, 1.0);
  fuseGeo.computeVertexNormals();
  const fuseMesh = new THREE.Mesh(fuseGeo, hullMat);
  fuseMesh.castShadow = !isSoftwareGl;
  fuseMesh.receiveShadow = true;
  root.add(fuseMesh);

  const radome = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.28, 1.95, 16).rotateX(-Math.PI / 2)),
    radomeMat,
  );
  radome.scale.set(1.06, 0.82, 1);
  radome.position.set(0, 0.02, -7.1);
  root.add(radome);

  // Dorsal avionics spine tapering behind canopy into fin root
  const spineGeo = track(new THREE.CapsuleGeometry(0.28, 5.2, 6, 12).rotateX(Math.PI / 2));
  spineGeo.scale(1.0, 0.65, 1.0);
  const spine = new THREE.Mesh(spineGeo, hullMat);
  spine.position.set(0, 0.44, 0.75);
  root.add(spine);

  // Signature fixed starboard refueling probe ahead of canopy
  const probe = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.028, 0.036, 1.15, 8).rotateX(Math.PI / 2)),
    darkMetalMat,
  );
  probe.position.set(0.32, 0.3, -4.95);
  probe.rotation.y = 0.08;
  root.add(probe);

  // Semi-ventral kidney engine intakes with recessed cavity & fan blades
  const fanTex = createCompressorFanTexture(track);
  const fanMat = track(new THREE.MeshBasicMaterial({ map: fanTex }));
  const intakeGeo = track(new THREE.CylinderGeometry(0.36, 0.42, 4.8, 14).rotateX(Math.PI / 2));
  const lipGeo = track(new THREE.CylinderGeometry(0.34, 0.34, 0.16, 14).rotateX(Math.PI / 2));
  const fanGeo = track(new THREE.CircleGeometry(0.25, 14));
  for (const s of [-1, 1]) {
    const intake = new THREE.Mesh(intakeGeo, hullMat);
    intake.scale.set(1.12, 0.76, 1);
    intake.position.set(s * 0.74, -0.14, 0.35);
    const lip = new THREE.Mesh(lipGeo, darkMetalMat);
    lip.scale.set(1.05, 0.74, 1);
    lip.position.set(s * 0.74, -0.14, -2.06);
    const fan = new THREE.Mesh(fanGeo, fanMat);
    fan.position.set(s * 0.74, -0.14, -1.94);
    root.add(intake, lip, fan);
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
    noz.position.set(s * 0.37, 0.04, 5.45);
    const ab = new THREE.Mesh(coneGeo, abMat);
    ab.position.set(s * 0.37, 0.04, 5.85);
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.set(s * 0.37, 0.04, 5.85);
    root.add(noz, ab, core);
    afterburnerCones.push(ab);
    afterburnerCores.push(core);
  }

  // Gold-tinted ITO Flush Teardrop Canopy & Pilot
  const { canopyMesh, pilotGroup } = addDetailedCockpitAssembly(
    {
      root,
      center: [0, 0.46, -3.55],
      length: 2.75,
      width: 0.78,
      height: 0.56,
      goldTint: true,
      style: 'FRAMED',
      isSoftwareGl,
    },
    track,
  );

  // Close-coupled forward canards (high-mounted just behind cockpit, sweeping aft)
  const canardGeo = createExtrudedAirfoil(
    [
      [0, 0.7],
      [1.75, -0.35],
      [1.75, -0.92],
      [0, -0.52],
    ],
    0.07,
    track,
    0.015,
  );

  const leftCanard = new THREE.Mesh(canardGeo, hullMat);
  leftCanard.scale.x = -1;
  leftCanard.position.set(-0.62, 0.24, -2.05);
  const rightCanard = new THREE.Mesh(canardGeo, hullMat);
  rightCanard.position.set(0.62, 0.24, -2.05);
  root.add(leftCanard, rightCanard);

  // Signature French compound cranked swept delta wing (forward root LERX into swept delta) + wingtip MICA rails
  const deltaGeo = createExtrudedAirfoil(
    [
      [0.58, 3.35],
      [1.45, 1.55],
      [4.75, -1.55],
      [4.75, -2.65],
      [0.65, -2.45],
    ],
    0.11,
    track,
    0.02,
  );

  const rightWing = new THREE.Mesh(deltaGeo, hullMat);
  rightWing.position.set(0, 0.0, 1.45);
  rightWing.castShadow = !isSoftwareGl;
  const leftWing = rightWing.clone();
  leftWing.scale.x = -1;
  root.add(leftWing, rightWing);

  const railGeo = track(new THREE.BoxGeometry(0.11, 0.09, 1.95));
  const leftRail = new THREE.Mesh(railGeo, darkMetalMat);
  leftRail.position.set(-4.8, 0.0, 3.35);
  const rightRail = new THREE.Mesh(railGeo, darkMetalMat);
  rightRail.position.set(4.8, 0.0, 3.35);
  root.add(leftRail, rightRail);
  addWingtipNavLights(root, [-4.86, 0.0, 3.55], [4.86, 0.0, 3.55], track, 0.075);

  // Trailing-edge Elevons seated flush along delta trailing edge
  const elevonGeo = track(new THREE.BoxGeometry(2.75, 0.07, 0.52));
  const leftElevon = new THREE.Mesh(elevonGeo, hullMat);
  leftElevon.position.set(-2.65, 0.0, 3.92);
  const rightElevon = new THREE.Mesh(elevonGeo, hullMat);
  rightElevon.position.set(2.65, 0.0, 3.92);
  root.add(leftElevon, rightElevon);

  // Tall single aft-swept vertical fin with top Spectra EW pod & attached rudder
  const finGeo = createExtrudedVerticalFin(
    [
      [0, 0],
      [2.45, 0],
      [3.25, 2.38],
      [2.15, 2.38],
      [0.25, 0.45],
    ],
    0.1,
    track,
    0.02,
  );
  const finMesh = new THREE.Mesh(finGeo, hullMat);
  finMesh.position.set(0, 0.42, 2.15);
  finMesh.castShadow = !isSoftwareGl;

  const ewPod = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.24, 1.15)), accentMat);
  ewPod.position.set(0, 2.8, 4.85);
  const rudder = new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 1.65, 0.48)), hullMat);
  rudder.position.set(0, 1.56, 5.05);
  root.add(finMesh, ewPod, rudder);

  // Wingtip & Underwing MICA / Meteor Missiles
  const missileMeshes: THREE.Group[] = [];
  const mounts: Array<[number, number, number]> = [
    [-4.88, 0.0, 3.2],
    [4.88, 0.0, 3.2],
    [-2.15, -0.24, 1.95],
    [2.15, -0.24, 1.95],
    [-3.35, -0.24, 2.65],
    [3.35, -0.24, 2.65],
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
    [-1.65, -0.32, 1.65],
    [1.65, -0.32, 1.65],
    [-2.8, -0.32, 2.3],
    [2.8, -0.32, 2.3],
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
    leftWingtipLocal: new THREE.Vector3(-4.88, 0.0, 3.55),
    rightWingtipLocal: new THREE.Vector3(4.88, 0.0, 3.55),
    muzzleLocal: new THREE.Vector3(-0.74, -0.1, -2.2),
    exhaustLocal: new THREE.Vector3(0, 0.04, 6.0),
    cockpitEyeLocal: new THREE.Vector3(0, 0.88, -3.6),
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
