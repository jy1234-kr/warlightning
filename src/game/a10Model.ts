import * as THREE from 'three';
import type { TeamId } from '../shared/protocol';
import { createSculptedCanopyGeometry } from './aircraftPartHelpers';

export interface A10Textures {
  fuseMap: THREE.Texture;
  cpitMap: THREE.Texture;
  glassMap: THREE.Texture;
  gearMap: THREE.Texture;
}

export interface A10Rig {
  root: THREE.Group;
  leftAileron: THREE.Mesh;
  rightAileron: THREE.Mesh;
  leftElevator: THREE.Mesh;
  rightElevator: THREE.Mesh;
  leftRudder: THREE.Mesh;
  rightRudder: THREE.Mesh;
  gau8Cluster: THREE.Group;
  leftExhaustGlow: THREE.Mesh;
  rightExhaustGlow: THREE.Mesh;
  canopyMesh: THREE.Mesh;
  pilotGroup: THREE.Group;
  gearGroup: THREE.Group;
  noseGearPivot: THREE.Group;
  leftMainGearPivot: THREE.Group;
  rightMainGearPivot: THREE.Group;
  bombMeshes: THREE.Group[];
  muzzleLocal: THREE.Vector3;
  dispose: () => void;
}

let cachedA10Textures: Promise<A10Textures> | null = null;

export function loadA10Textures(maxAnisotropy: number): Promise<A10Textures> {
  if (cachedA10Textures) return cachedA10Textures;

  const loader = new THREE.TextureLoader();
  const loadOne = (url: string): Promise<THREE.Texture> =>
    new Promise((resolve) => {
      loader.load(
        url,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = Math.min(8, maxAnisotropy || 4);
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.needsUpdate = true;
          resolve(tex);
        },
        undefined,
        () => {
          const canvas = document.createElement('canvas');
          canvas.width = 64;
          canvas.height = 64;
          const ctx = canvas.getContext('2d')!;
          ctx.fillStyle = '#6c747a';
          ctx.fillRect(0, 0, 64, 64);
          const fallback = new THREE.CanvasTexture(canvas);
          fallback.colorSpace = THREE.SRGBColorSpace;
          resolve(fallback);
        },
      );
    });

  cachedA10Textures = Promise.all([
    loadOne('/assets/aistudio/A10_fuse_9b70509b.jpg'),
    loadOne('/assets/aistudio/a10_Cpit_2b3a3971.jpg'),
    loadOne('/assets/aistudio/A10_glass_f817c10d.jpg'),
    loadOne('/assets/aistudio/A10_gear_f3b346f3.jpg'),
  ]).then(([fuseMap, cpitMap, glassMap, gearMap]) => ({
    fuseMap,
    cpitMap,
    glassMap,
    gearMap,
  }));

  return cachedA10Textures;
}

function createMk82BombMesh(accentColor: number): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x3b4836,
    roughness: 0.65,
    metalness: 0.25,
  });
  const bandMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.4,
    metalness: 0.3,
  });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.55, 10), bodyMat);
  body.rotation.x = Math.PI / 2;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.45, 10), bodyMat);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -1.0;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.146, 0.146, 0.14, 10), bandMat);
  band.rotation.x = Math.PI / 2;
  band.position.z = -0.62;

  const finGeo = new THREE.BoxGeometry(0.36, 0.02, 0.32);
  const f1 = new THREE.Mesh(finGeo, bodyMat);
  f1.position.z = 0.68;
  const f2 = f1.clone();
  f2.rotation.z = Math.PI / 2;
  g.add(body, nose, band, f1, f2);
  return g;
}

export function createA10Model(
  textures: A10Textures,
  team: TeamId,
  isSoftwareGl: boolean,
): A10Rig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const teamAccent = team === 'BLUE' ? 0x22a6f2 : 0xe5484d;
  const hullTint = team === 'BLUE' ? 0xcad2d9 : 0xb2a89d;

  // Primary A-10 fuselage/wing texture (A10_fuse_9b70509b.jpg)
  const hullMat = track(
    new THREE.MeshStandardMaterial({
      color: hullTint,
      map: textures.fuseMap,
      roughness: 0.56,
      metalness: 0.32,
    }),
  );

  // Cockpit instrument & tub texture (a10_Cpit_2b3a3971.jpg)
  const cpitMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.cpitMap,
      roughness: 0.52,
      metalness: 0.25,
    }),
  );

  // Landing gear & turbine texture (A10_gear_f3b346f3.jpg)
  const gearMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.gearMap,
      roughness: 0.62,
      metalness: 0.38,
    }),
  );

  const darkSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e242c,
      roughness: 0.28,
      metalness: 0.86,
    }),
  );

  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: teamAccent,
      roughness: 0.58,
      metalness: 0.2,
    }),
  );

  // 1. Rugged Tubular A-10 Fuselage (LatheGeometry aligned to -Z forward)
  const fuseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.38, 0.5),
    new THREE.Vector2(0.72, 1.5),
    new THREE.Vector2(0.86, 3.2),
    new THREE.Vector2(0.88, 7.6),
    new THREE.Vector2(0.72, 11.2),
    new THREE.Vector2(0.42, 13.6),
    new THREE.Vector2(0.0, 14.0),
  ];
  const fuseGeo = track(new THREE.LatheGeometry(fuseProfile, 22));
  fuseGeo.rotateX(Math.PI / 2);
  fuseGeo.translate(0, 0, -6.9);
  fuseGeo.scale(1.04, 0.96, 1.0);
  fuseGeo.computeVertexNormals();
  const fuselage = new THREE.Mesh(fuseGeo, hullMat);
  fuselage.castShadow = !isSoftwareGl;
  fuselage.receiveShadow = true;
  root.add(fuselage);

  // 2. GAU-8/A Avenger 30mm 7-Barrel Rotary Cannon in Nose Chin
  const gau8Cluster = new THREE.Group();
  gau8Cluster.position.set(-0.1, -0.34, -7.15);
  const barrelGeo = track(new THREE.CylinderGeometry(0.036, 0.036, 1.5, 6));
  barrelGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const b = new THREE.Mesh(barrelGeo, darkSteelMat);
    b.position.set(Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0);
    gau8Cluster.add(b);
  }
  const centerBarrel = new THREE.Mesh(barrelGeo, darkSteelMat);
  gau8Cluster.add(centerBarrel);
  const collar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.17, 0.17, 0.16, 12)), darkSteelMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.z = -0.55;
  gau8Cluster.add(collar);
  root.add(gau8Cluster);

  // 3. Thick Straight Wide-Span Low-Mounted Wings (Signature Warthog Silhouette)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0.8, -1.65);
  wingShape.lineTo(7.45, -1.05);
  wingShape.lineTo(7.45, 0.95);
  wingShape.lineTo(0.8, 1.45);
  wingShape.closePath();

  const wingGeo = track(
    new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.05,
      bevelSegments: 2,
    }),
  );
  wingGeo.rotateX(Math.PI / 2);

  const rightWing = new THREE.Mesh(wingGeo, hullMat);
  rightWing.position.set(0, -0.38, 0.15);
  rightWing.castShadow = !isSoftwareGl;
  rightWing.receiveShadow = true;

  const leftWing = rightWing.clone();
  leftWing.scale.x = -1;
  root.add(rightWing, leftWing);

  // Main landing gear wing pods (distinctive A-10 forward nacelles)
  const podGeo = track(new THREE.CapsuleGeometry(0.32, 1.8, 6, 12));
  podGeo.rotateX(Math.PI / 2);
  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(podGeo, hullMat);
    pod.position.set(side * 2.55, -0.45, -1.2);
    root.add(pod);
  }

  // Animated Ailerons
  const aileronGeo = track(new THREE.BoxGeometry(2.8, 0.1, 0.55));
  const leftAileron = new THREE.Mesh(aileronGeo, hullMat);
  leftAileron.position.set(-5.7, -0.42, 1.25);
  const rightAileron = new THREE.Mesh(aileronGeo, hullMat);
  rightAileron.position.set(5.7, -0.42, 1.25);
  root.add(leftAileron, rightAileron);

  // 4. Twin High-Mounted TF34 Turbofan Engine Nacelles
  const nacelleGeo = track(new THREE.CylinderGeometry(0.68, 0.62, 3.8, 18));
  nacelleGeo.rotateX(Math.PI / 2);
  const fanGeo = track(new THREE.CircleGeometry(0.56, 16));
  const glowMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xff9f43,
      transparent: true,
      opacity: 0.72,
    }),
  );

  const exhaustMeshes: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const pylon = new THREE.Mesh(track(new THREE.BoxGeometry(0.9, 0.22, 1.55)), hullMat);
    pylon.position.set(side * 0.92, 0.48, 2.75);
    pylon.rotation.z = side * 0.42;

    const nacelle = new THREE.Mesh(nacelleGeo, hullMat);
    nacelle.position.set(side * 1.48, 0.85, 2.9);
    nacelle.castShadow = !isSoftwareGl;

    const intakeRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.63, 0.08, 8, 18)), darkSteelMat);
    intakeRing.position.set(side * 1.48, 0.85, 1.0);

    const fanFace = new THREE.Mesh(fanGeo, gearMat);
    fanFace.position.set(side * 1.48, 0.85, 1.06);
    fanFace.rotation.y = Math.PI;

    const exhaustCone = new THREE.Mesh(track(new THREE.ConeGeometry(0.42, 1.4, 12)), glowMat);
    exhaustCone.rotation.x = Math.PI / 2;
    exhaustCone.position.set(side * 1.48, 0.85, 5.2);

    root.add(pylon, nacelle, intakeRing, fanFace, exhaustCone);
    exhaustMeshes.push(exhaustCone);
  }
  const [leftExhaustGlow, rightExhaustGlow] = exhaustMeshes;

  // 5. Wide Horizontal Stabilizer + Twin Vertical H-Tail Fins
  const hStab = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 0.14, 1.55)), hullMat);
  hStab.position.set(0, 0.15, 5.85);
  hStab.castShadow = !isSoftwareGl;
  root.add(hStab);

  const elevGeo = track(new THREE.BoxGeometry(2.35, 0.1, 0.5));
  const leftElevator = new THREE.Mesh(elevGeo, hullMat);
  leftElevator.position.set(-1.35, 0.15, 6.75);
  const rightElevator = new THREE.Mesh(elevGeo, hullMat);
  rightElevator.position.set(1.35, 0.15, 6.75);
  root.add(leftElevator, rightElevator);

  const vFinGeo = track(new THREE.BoxGeometry(0.14, 2.05, 1.55));
  const rudderGeo = track(new THREE.BoxGeometry(0.1, 1.75, 0.55));
  const rudders: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(vFinGeo, hullMat);
    fin.position.set(side * 2.75, 0.98, 5.95);
    fin.castShadow = !isSoftwareGl;
    const band = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.34, 1.56)), accentMat);
    band.position.set(side * 2.75, 1.75, 5.95);
    const r = new THREE.Mesh(rudderGeo, hullMat);
    r.position.set(side * 2.75, 0.98, 6.85);
    root.add(fin, band, r);
    rudders.push(r);
  }
  const [leftRudder, rightRudder] = rudders;

  // 6. Cockpit Instrument Panel, Seat & Pilot (a10_Cpit_2b3a3971.jpg)
  const tub = new THREE.Mesh(track(new THREE.BoxGeometry(0.86, 0.4, 2.4)), cpitMat);
  tub.position.set(0, 0.54, -3.55);
  const dash = new THREE.Mesh(track(new THREE.BoxGeometry(0.8, 0.36, 0.24)), cpitMat);
  dash.position.set(0, 0.82, -4.55);
  root.add(tub, dash);

  const pilotGroup = new THREE.Group();
  const suitMat = track(new THREE.MeshStandardMaterial({ color: 0x3b4d3e, roughness: 0.7 }));
  const visorMat = track(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.14, metalness: 0.9 }));
  const torso = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.19, 0.3, 6, 10)), suitMat);
  torso.position.set(0, 0.76, -3.45);
  const helmet = new THREE.Mesh(track(new THREE.SphereGeometry(0.16, 12, 10)), suitMat);
  helmet.position.set(0, 1.06, -3.48);
  const visor = new THREE.Mesh(track(new THREE.SphereGeometry(0.148, 12, 10)), visorMat);
  visor.position.set(0, 1.06, -3.54);
  pilotGroup.add(torso, helmet, visor);
  root.add(pilotGroup);

  // 7. Flush Armored Bubble Canopy (A10_glass_f817c10d.jpg)
  const canopyGeo = createSculptedCanopyGeometry(0.88, 0.56, 2.75, track, false);
  const canopyMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd0e9ff,
      map: textures.glassMap,
      roughness: 0.09,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transmission: isSoftwareGl ? 0 : 0.6,
      ior: 1.5,
      thickness: 0.25,
      transparent: true,
      opacity: isSoftwareGl ? 0.45 : 0.72,
      depthWrite: false,
    }),
  );
  const canopyMesh = new THREE.Mesh(canopyGeo, canopyMat);
  canopyMesh.position.set(0, 0.72, -3.55);
  canopyMesh.renderOrder = 5;
  root.add(canopyMesh);

  // 8. 6 Underwing Mk-82 Heavy Bombs
  const bombMeshes: THREE.Group[] = [];
  const bombSlots: Array<[number, number, number]> = [
    [-1.7, -0.78, -0.1],
    [1.7, -0.78, -0.1],
    [-3.6, -0.78, -0.1],
    [3.6, -0.78, -0.1],
    [-4.9, -0.78, -0.1],
    [4.9, -0.78, -0.1],
  ];
  for (const [bx, by, bz] of bombSlots) {
    const b = createMk82BombMesh(teamAccent);
    b.position.set(bx, by, bz);
    root.add(b);
    bombMeshes.push(b);
  }

  // 9. Retractable Heavy Tricycle Landing Gear (A10_gear_f3b346f3.jpg)
  const gearGroup = new THREE.Group();
  const strutGeo = track(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 8));
  const tireGeo = track(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 12));
  tireGeo.rotateZ(Math.PI / 2);

  const noseGearPivot = new THREE.Group();
  noseGearPivot.position.set(0.22, -0.4, -4.6);
  const noseStrut = new THREE.Mesh(strutGeo, gearMat);
  noseStrut.position.set(0, -0.5, 0);
  const noseTire = new THREE.Mesh(tireGeo, gearMat);
  noseTire.position.set(0, -0.95, 0);
  noseGearPivot.add(noseStrut, noseTire);
  gearGroup.add(noseGearPivot);

  const buildMainGearPivot = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 2.55, -0.4, -0.75);
    const mainStrut = new THREE.Mesh(strutGeo, gearMat);
    mainStrut.position.set(0, -0.5, 0);
    const mainTire = new THREE.Mesh(tireGeo, gearMat);
    mainTire.position.set(0, -0.95, 0);
    pivot.add(mainStrut, mainTire);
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
    leftElevator,
    rightElevator,
    leftRudder,
    rightRudder,
    gau8Cluster,
    leftExhaustGlow,
    rightExhaustGlow,
    canopyMesh,
    pilotGroup,
    gearGroup,
    noseGearPivot,
    leftMainGearPivot,
    rightMainGearPivot,
    bombMeshes,
    muzzleLocal: new THREE.Vector3(-0.1, -0.34, -8.0),
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function updateA10RigAnimation(
  rig: A10Rig,
  throttle: number,
  afterburner: boolean,
  pitchInput: number,
  rollInput: number,
  yawInput: number,
  bombsRemaining: number,
  isFiringGau8: boolean,
  time: number,
  isCockpitView: boolean,
  gearAmount: number,
): void {
  const aileron = rollInput * 0.4;
  const elev = pitchInput * 0.35;
  rig.leftAileron.rotation.x = -aileron;
  rig.rightAileron.rotation.x = aileron;
  rig.leftElevator.rotation.x = -elev;
  rig.rightElevator.rotation.x = -elev;
  rig.leftRudder.rotation.y = -yawInput * 0.42;
  rig.rightRudder.rotation.y = -yawInput * 0.42;

  if (isFiringGau8) {
    rig.gau8Cluster.rotation.z += 0.55;
  }

  for (let i = 0; i < rig.bombMeshes.length; i++) {
    rig.bombMeshes[i].visible = i < bombsRemaining;
  }

  const g = THREE.MathUtils.clamp(gearAmount, 0, 1);
  const retract = 1 - g;
  rig.gearGroup.visible = g > 0.03;
  if (rig.gearGroup.visible) {
    const tuckScale = THREE.MathUtils.clamp(g * 1.45, 0.25, 1);
    rig.noseGearPivot.rotation.x = retract * 1.48;
    rig.noseGearPivot.position.y = -0.4 + retract * 0.25;
    rig.noseGearPivot.scale.setScalar(tuckScale);

    // A-10 main gear retracts forward into the signature wing fairing pods
    rig.leftMainGearPivot.rotation.x = -retract * 1.45;
    rig.leftMainGearPivot.position.y = -0.4 + retract * 0.12;
    rig.leftMainGearPivot.scale.setScalar(tuckScale);

    rig.rightMainGearPivot.rotation.x = -retract * 1.45;
    rig.rightMainGearPivot.position.y = -0.4 + retract * 0.12;
    rig.rightMainGearPivot.scale.setScalar(tuckScale);
  }

  const flicker = 0.9 + Math.sin(time * 42) * 0.1;
  const exhaustScale = afterburner ? 1.25 * flicker : Math.max(0.25, throttle * 0.75 * flicker);
  rig.leftExhaustGlow.scale.set(0.85, 0.85, exhaustScale);
  rig.rightExhaustGlow.scale.set(0.85, 0.85, exhaustScale);

  rig.pilotGroup.visible = !isCockpitView;
  rig.canopyMesh.visible = !isCockpitView;
}
