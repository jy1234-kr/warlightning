import * as THREE from 'three';
import type { TeamId } from '../shared/protocol';
import { createFlushBomberDeckGeometry } from './aircraftPartHelpers';

export interface B52Rig {
  root: THREE.Group;
  leftAileron: THREE.Mesh;
  rightAileron: THREE.Mesh;
  leftElevator: THREE.Mesh;
  rightElevator: THREE.Mesh;
  rudder: THREE.Mesh;
  exhaustCones: THREE.Mesh[];
  canopyMesh: THREE.Mesh;
  pilotGroup: THREE.Group;
  gearGroup: THREE.Group;
  fwdTruckPivot: THREE.Group;
  aftTruckPivot: THREE.Group;
  leftOutriggerPivot: THREE.Group;
  rightOutriggerPivot: THREE.Group;
  leftBayDoor: THREE.Mesh;
  rightBayDoor: THREE.Mesh;
  ordnanceMeshes: THREE.Group[];
  leftWingtipLocal: THREE.Vector3;
  rightWingtipLocal: THREE.Vector3;
  muzzleLocal: THREE.Vector3;
  dispose: () => void;
}

function createB52HullTexture(team: TeamId, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Classic USAF Strategic Air Command / ACC dark gunship grey finish
  ctx.fillStyle = team === 'BLUE' ? '#5e6873' : '#565d66';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 420; i++) {
    const x = ((i * 73) % 512);
    const y = ((i * 139) % 512);
    const w = 14 + (i % 5) * 9;
    const h = 10 + (i % 4) * 7;
    const shade = 78 + (i % 24);
    ctx.fillStyle = `rgba(${shade}, ${shade + 4}, ${shade + 8}, 0.25)`;
    ctx.fillRect(x, y, w, h);
  }

  // Heavy riveted bomber skin panel lines
  ctx.strokeStyle = 'rgba(15, 20, 28, 0.35)';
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

function createBomberOrdnanceMesh(accentColor: number): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x3b4739,
    roughness: 0.6,
    metalness: 0.25,
  });
  const bandMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.4,
    metalness: 0.3,
  });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.85, 10).rotateX(Math.PI / 2), bodyMat);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.46, 10).rotateX(-Math.PI / 2), bodyMat);
  nose.position.z = -1.14;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.148, 0.16, 10).rotateX(Math.PI / 2), bandMat);
  band.position.z = -0.68;
  const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.34), bodyMat);
  f1.position.z = 0.78;
  const f2 = f1.clone();
  f2.rotation.z = Math.PI / 2;
  g.add(body, nose, band, f1, f2);
  return g;
}

export function createB52Model(
  team: TeamId,
  isSoftwareGl: boolean,
  maxAnisotropy = 4,
): B52Rig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const teamAccent = team === 'BLUE' ? 0x22a6f2 : 0xe5484d;
  const hullTex = track(createB52HullTexture(team, maxAnisotropy));

  const hullMat = track(
    new THREE.MeshStandardMaterial({
      map: hullTex,
      roughness: 0.58,
      metalness: 0.28,
    }),
  );

  const darkSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1b2129,
      roughness: 0.28,
      metalness: 0.85,
    }),
  );

  const radomeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x252b34,
      roughness: 0.72,
      metalness: 0.14,
    }),
  );

  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: teamAccent,
      roughness: 0.56,
      metalness: 0.2,
    }),
  );

  const tireMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x15171c,
      roughness: 0.9,
      metalness: 0.06,
    }),
  );

  // 1. Long Cylindrical Strategic Bomber Fuselage (-Z forward, length ~23m)
  const fuseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.42, 0.55),
    new THREE.Vector2(0.76, 1.45),
    new THREE.Vector2(0.95, 2.8),
    new THREE.Vector2(1.02, 5.2),
    new THREE.Vector2(1.04, 15.8),
    new THREE.Vector2(0.84, 19.6),
    new THREE.Vector2(0.52, 22.4),
    new THREE.Vector2(0.28, 23.2),
  ];
  const fuseGeo = track(new THREE.LatheGeometry(fuseProfile, 22));
  fuseGeo.rotateX(Math.PI / 2);
  fuseGeo.translate(0, 0.35, -11.6);
  fuseGeo.scale(0.92, 1.08, 1.0);
  fuseGeo.computeVertexNormals();
  const fuselage = new THREE.Mesh(fuseGeo, hullMat);
  fuselage.castShadow = !isSoftwareGl;
  fuselage.receiveShadow = true;
  root.add(fuselage);

  // Nose radar & FLIR/EO chin blisters
  const radome = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.44, 1.3, 18).rotateX(-Math.PI / 2)),
    radomeMat,
  );
  radome.position.set(0, 0.32, -11.05);
  root.add(radome);

  for (const side of [-1, 1]) {
    const sensorPod = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.14, 0.55, 6, 10).rotateX(Math.PI / 2)), darkSteelMat);
    sensorPod.position.set(side * 0.42, -0.42, -9.2);
    root.add(sensorPod);
  }

  // Tail M61 Vulcan remote gun turret fairing
  const tailTurret = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.32, 1.15, 12).rotateX(Math.PI / 2)), darkSteelMat);
  tailTurret.position.set(0, 0.42, 11.4);
  root.add(tailTurret);

  // 2. Massive High-Mounted 35°-Swept Wings (~28m Wingspan) with Slight Anhedral Droop
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0.75, -2.5);
  wingShape.lineTo(13.6, 4.9);
  wingShape.lineTo(13.6, 6.2);
  wingShape.lineTo(0.75, 1.85);
  wingShape.closePath();

  const wingGeo = track(
    new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.2,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    }),
  );
  wingGeo.rotateX(Math.PI / 2);

  const rightWing = new THREE.Mesh(wingGeo, hullMat);
  rightWing.position.set(0, 0.95, -1.0);
  rightWing.rotation.z = -0.045; // Characteristic B-52 wing droop
  rightWing.castShadow = !isSoftwareGl;
  rightWing.receiveShadow = true;

  const leftWing = rightWing.clone();
  leftWing.scale.x = -1;
  leftWing.rotation.z = 0.045;
  root.add(rightWing, leftWing);

  // Wing accent bands
  const stripeGeo = track(new THREE.BoxGeometry(2.6, 0.05, 0.36));
  for (const side of [-1, 1]) {
    const stripe = new THREE.Mesh(stripeGeo, accentMat);
    stripe.position.set(side * 9.8, 0.65, 3.0);
    stripe.rotation.y = side * -0.52;
    root.add(stripe);
  }

  // Animated Ailerons / Spoilers
  const aileronGeo = track(new THREE.BoxGeometry(3.2, 0.08, 0.55));
  const leftAileron = new THREE.Mesh(aileronGeo, hullMat);
  leftAileron.position.set(-10.4, 0.52, 4.2);
  const rightAileron = new THREE.Mesh(aileronGeo, hullMat);
  rightAileron.position.set(10.4, 0.52, 4.2);
  root.add(leftAileron, rightAileron);

  // 3. Signature 8 Turbofan Engines in 4 Twin Underwing Pods
  const podBodyGeo = track(new THREE.BoxGeometry(1.12, 0.68, 3.35));
  const engineBarrelGeo = track(new THREE.CylinderGeometry(0.28, 0.25, 3.45, 14).rotateX(Math.PI / 2));
  const intakeRingGeo = track(new THREE.TorusGeometry(0.27, 0.045, 8, 14));
  const pylonGeo = track(new THREE.BoxGeometry(0.28, 0.95, 2.2));
  const exhaustGeo = track(new THREE.ConeGeometry(0.22, 1.35, 10).rotateX(Math.PI / 2));
  const exhaustMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xff9f43,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  const exhaustCones: THREE.Mesh[] = [];
  const podStations: Array<{ x: number; y: number; z: number }> = [
    { x: -4.2, y: -0.05, z: -0.35 },
    { x: -7.7, y: -0.24, z: 1.55 },
    { x: 4.2, y: -0.05, z: -0.35 },
    { x: 7.7, y: -0.24, z: 1.55 },
  ];

  for (const st of podStations) {
    const pylon = new THREE.Mesh(pylonGeo, hullMat);
    pylon.position.set(st.x, st.y + 0.52, st.z + 0.2);
    pylon.rotation.x = 0.16;

    const podBox = new THREE.Mesh(podBodyGeo, hullMat);
    podBox.position.set(st.x, st.y, st.z);
    podBox.castShadow = !isSoftwareGl;
    root.add(pylon, podBox);

    for (const twin of [-0.3, 0.3]) {
      const barrel = new THREE.Mesh(engineBarrelGeo, hullMat);
      barrel.position.set(st.x + twin, st.y - 0.04, st.z);
      const lip = new THREE.Mesh(intakeRingGeo, darkSteelMat);
      lip.position.set(st.x + twin, st.y - 0.04, st.z - 1.73);
      const nozzle = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.22, 0.26, 0.45, 12).rotateX(Math.PI / 2)),
        darkSteelMat,
      );
      nozzle.position.set(st.x + twin, st.y - 0.04, st.z + 1.78);
      const cone = new THREE.Mesh(exhaustGeo, exhaustMat);
      cone.position.set(st.x + twin, st.y - 0.04, st.z + 2.58);
      root.add(barrel, lip, nozzle, cone);
      exhaustCones.push(cone);
    }
  }

  // 4. Swept Horizontal Stabilizers + Massive Tall Vertical Tail Fin
  const hStabShape = new THREE.Shape();
  hStabShape.moveTo(0.45, -0.6);
  hStabShape.lineTo(4.45, 1.85);
  hStabShape.lineTo(4.45, 2.7);
  hStabShape.lineTo(0.45, 1.65);
  hStabShape.closePath();

  const hStabGeo = track(
    new THREE.ExtrudeGeometry(hStabShape, {
      depth: 0.11,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    }),
  );
  hStabGeo.rotateX(Math.PI / 2);
  const rightStab = new THREE.Mesh(hStabGeo, hullMat);
  rightStab.position.set(0, 0.56, 9.05);
  const leftStab = rightStab.clone();
  leftStab.scale.x = -1;
  root.add(rightStab, leftStab);

  const elevGeo = track(new THREE.BoxGeometry(3.2, 0.09, 0.55));
  const leftElevator = new THREE.Mesh(elevGeo, hullMat);
  leftElevator.position.set(-2.5, 0.52, 11.45);
  const rightElevator = new THREE.Mesh(elevGeo, hullMat);
  rightElevator.position.set(2.5, 0.52, 11.45);
  root.add(leftElevator, rightElevator);

  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.lineTo(3.6, 0);
  tailShape.lineTo(4.45, 3.85);
  tailShape.lineTo(3.0, 3.85);
  tailShape.lineTo(0.9, 0.6);
  tailShape.closePath();

  const tailGeo = track(
    new THREE.ExtrudeGeometry(tailShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.035,
      bevelSegments: 2,
    }),
  );
  tailGeo.rotateY(-Math.PI / 2);
  tailGeo.translate(0.08, 1.15, 7.1);
  const tailFin = new THREE.Mesh(tailGeo, hullMat);
  tailFin.castShadow = !isSoftwareGl;
  root.add(tailFin);

  const tailBand = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 0.42, 1.5)), accentMat);
  tailBand.position.set(0, 4.45, 10.75);
  root.add(tailBand);

  const rudder = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 2.75, 0.72)), hullMat);
  rudder.position.set(0, 2.95, 11.5);
  root.add(rudder);

  // 5. Flight Deck Windows, Pilots & Flush Contoured Glazing
  const pilotGroup = new THREE.Group();
  const suitMat = track(new THREE.MeshStandardMaterial({ color: 0x3a483c, roughness: 0.7 }));
  const helmetMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 }));
  for (const sx of [-0.26, 0.26]) {
    const torso = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.14, 0.24, 5, 8)), suitMat);
    torso.position.set(sx, 1.02, -9.1);
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.125, 10, 8)), helmetMat);
    head.position.set(sx, 1.26, -9.1);
    pilotGroup.add(torso, head);
  }
  root.add(pilotGroup);

  const canopyGeo = createFlushBomberDeckGeometry(1.38, 0.42, 2.15, track);
  const canopyMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xbfe7ff,
      roughness: 0.1,
      metalness: 0.1,
      clearcoat: 1.0,
      transmission: isSoftwareGl ? 0 : 0.52,
      ior: 1.5,
      thickness: 0.2,
      transparent: true,
      opacity: isSoftwareGl ? 0.5 : 0.74,
      depthWrite: false,
    }),
  );
  const canopyMesh = new THREE.Mesh(canopyGeo, canopyMat);
  canopyMesh.position.set(0, 1.18, -9.35);
  canopyMesh.renderOrder = 5;
  root.add(canopyMesh);

  // 6. Bomb Bay Doors + Underwing Heavy Pylons (AGM-86 / GBU-12 / Mk.82)
  const bayDoorGeo = track(new THREE.BoxGeometry(0.46, 0.08, 4.8));
  const leftBayDoor = new THREE.Mesh(bayDoorGeo, darkSteelMat);
  leftBayDoor.position.set(-0.46, -0.68, 0.4);
  const rightBayDoor = new THREE.Mesh(bayDoorGeo, darkSteelMat);
  rightBayDoor.position.set(0.46, -0.68, 0.4);
  root.add(leftBayDoor, rightBayDoor);

  const ordnanceMeshes: THREE.Group[] = [];
  const pylonBarGeo = track(new THREE.BoxGeometry(0.18, 0.45, 2.2));
  for (const side of [-1, 1]) {
    const hsalPylon = new THREE.Mesh(pylonBarGeo, hullMat);
    hsalPylon.position.set(side * 2.55, 0.36, -0.55);
    root.add(hsalPylon);
    for (let k = 0; k < 4; k++) {
      const ord = createBomberOrdnanceMesh(teamAccent);
      ord.position.set(side * (2.25 + (k % 2) * 0.6), -0.02 - Math.floor(k / 2) * 0.22, -0.95 + Math.floor(k / 2) * 0.7);
      root.add(ord);
      ordnanceMeshes.push(ord);
    }
  }

  // 7. Retractable Tandem Quad-Truck Bicycle Landing Gear + Wingtip Outriggers
  const gearGroup = new THREE.Group();
  const strutGeo = track(new THREE.CylinderGeometry(0.08, 0.08, 0.92, 8));
  const mainTireGeo = track(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12).rotateZ(Math.PI / 2));
  const outriggerStrutGeo = track(new THREE.CylinderGeometry(0.045, 0.045, 1.38, 8));
  const outriggerTireGeo = track(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 10).rotateZ(Math.PI / 2));

  const buildTruckPivot = (zPos: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(0, -0.34, zPos);
    const strut = new THREE.Mesh(strutGeo, darkSteelMat);
    strut.position.set(0, -0.44, 0);
    pivot.add(strut);
    for (const sx of [-0.36, 0.36]) {
      for (const sz of [-0.38, 0.38]) {
        const w = new THREE.Mesh(mainTireGeo, tireMat);
        w.position.set(sx, -0.86, sz);
        pivot.add(w);
      }
    }
    gearGroup.add(pivot);
    return pivot;
  };

  const fwdTruckPivot = buildTruckPivot(-4.8);
  const aftTruckPivot = buildTruckPivot(3.4);

  const buildOutriggerPivot = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 11.4, 0.28, 4.1);
    const strut = new THREE.Mesh(outriggerStrutGeo, darkSteelMat);
    strut.position.set(0, -0.68, 0);
    const wheel = new THREE.Mesh(outriggerTireGeo, tireMat);
    wheel.position.set(0, -1.42, 0);
    pivot.add(strut, wheel);
    gearGroup.add(pivot);
    return pivot;
  };

  const leftOutriggerPivot = buildOutriggerPivot(-1);
  const rightOutriggerPivot = buildOutriggerPivot(1);
  root.add(gearGroup);

  return {
    root,
    leftAileron,
    rightAileron,
    leftElevator,
    rightElevator,
    rudder,
    exhaustCones,
    canopyMesh,
    pilotGroup,
    gearGroup,
    fwdTruckPivot,
    aftTruckPivot,
    leftOutriggerPivot,
    rightOutriggerPivot,
    leftBayDoor,
    rightBayDoor,
    ordnanceMeshes,
    leftWingtipLocal: new THREE.Vector3(-13.6, 0.38, 5.6),
    rightWingtipLocal: new THREE.Vector3(13.6, 0.38, 5.6),
    muzzleLocal: new THREE.Vector3(0, 0.4, -11.5),
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function updateB52RigAnimation(
  rig: B52Rig,
  throttle: number,
  pitchInput: number,
  rollInput: number,
  yawInput: number,
  bombsRemaining: number,
  time: number,
  isCockpitView: boolean,
  gearAmount: number,
): void {
  const aileron = rollInput * 0.34;
  const elev = pitchInput * 0.32;
  rig.leftAileron.rotation.x = -aileron;
  rig.rightAileron.rotation.x = aileron;
  rig.leftElevator.rotation.x = -elev;
  rig.rightElevator.rotation.x = -elev;
  rig.rudder.rotation.y = -yawInput * 0.36;

  // Articulated tandem truck & outrigger retraction
  const g = THREE.MathUtils.clamp(gearAmount, 0, 1);
  const retract = 1 - g;
  rig.gearGroup.visible = g > 0.03;
  if (rig.gearGroup.visible) {
    const tuckScale = THREE.MathUtils.clamp(g * 1.45, 0.25, 1);
    rig.fwdTruckPivot.rotation.x = -retract * 1.45;
    rig.fwdTruckPivot.position.y = -0.34 + retract * 0.42;
    rig.fwdTruckPivot.scale.setScalar(tuckScale);

    rig.aftTruckPivot.rotation.x = retract * 1.45;
    rig.aftTruckPivot.position.y = -0.34 + retract * 0.42;
    rig.aftTruckPivot.scale.setScalar(tuckScale);

    rig.leftOutriggerPivot.rotation.z = retract * 1.42;
    rig.leftOutriggerPivot.scale.setScalar(tuckScale);
    rig.rightOutriggerPivot.rotation.z = -retract * 1.42;
    rig.rightOutriggerPivot.scale.setScalar(tuckScale);
  }

  // Bay doors open slightly when carrying bombs
  const bayOpen = bombsRemaining > 0 ? 0.55 : 0;
  rig.leftBayDoor.rotation.z = -bayOpen;
  rig.rightBayDoor.rotation.z = bayOpen;

  for (let i = 0; i < rig.ordnanceMeshes.length; i++) {
    rig.ordnanceMeshes[i].visible = i < bombsRemaining;
  }

  const flicker = 0.92 + Math.sin(time * 38) * 0.08;
  const exhaustScale = Math.max(0.22, throttle * 0.85 * flicker);
  for (const cone of rig.exhaustCones) {
    cone.visible = throttle > 0.08;
    cone.scale.set(0.85, 0.85, exhaustScale);
  }

  rig.pilotGroup.visible = !isCockpitView;
  rig.canopyMesh.visible = !isCockpitView;
}
