import * as THREE from 'three';
import type { TeamId } from '../shared/protocol';
import { addWingtipNavLights, createDetailedBombMesh } from './aircraftPartHelpers';

export interface FalconTextures {
  hullMap: THREE.Texture;
  hullNormal: THREE.Texture;
  cockpitGlassMap: THREE.Texture;
  ejectSeatMap: THREE.Texture;
  pilotMap: THREE.Texture;
}

export interface FalconRig {
  root: THREE.Group;
  leftFlaperon: THREE.Mesh;
  rightFlaperon: THREE.Mesh;
  leftStab: THREE.Mesh;
  rightStab: THREE.Mesh;
  rudder: THREE.Mesh;
  afterburnerCone: THREE.Mesh;
  afterburnerCore: THREE.Mesh;
  afterburnerLight: THREE.PointLight | null;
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

let cachedTexturesPromise: Promise<FalconTextures> | null = null;

export function loadFalconTextures(maxAnisotropy: number): Promise<FalconTextures> {
  if (cachedTexturesPromise) return cachedTexturesPromise;

  const loader = new THREE.TextureLoader();
  const loadOne = (url: string, isSRGB: boolean): Promise<THREE.Texture> =>
    new Promise((resolve) => {
      loader.load(
        url,
        (tex) => {
          tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          tex.anisotropy = Math.min(8, maxAnisotropy || 4);
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.needsUpdate = true;
          resolve(tex);
        },
        undefined,
        () => {
          // Safe procedural fallback if a texture ever fails to load
          const canvas = document.createElement('canvas');
          canvas.width = 64;
          canvas.height = 64;
          const ctx = canvas.getContext('2d')!;
          ctx.fillStyle = isSRGB ? '#7d8894' : '#8080ff';
          ctx.fillRect(0, 0, 64, 64);
          const fallback = new THREE.CanvasTexture(canvas);
          fallback.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          resolve(fallback);
        },
      );
    });

  cachedTexturesPromise = Promise.all([
    loadOne('/assets/aistudio/F-16C_FightingFalcon_P01_367a3949.png', true),
    loadOne('/assets/aistudio/F-16C_FightingFalcon_N_722d0989.png', false),
    loadOne('/assets/aistudio/Glass_Cockpit_d0e7073c.png', true),
    loadOne('/assets/aistudio/Eject_Seat_821d3da9.png', true),
    loadOne('/assets/aistudio/Pilot_usa_ed40edc3.png', true),
  ]).then(([hullMap, hullNormal, cockpitGlassMap, ejectSeatMap, pilotMap]) => ({
    hullMap,
    hullNormal,
    cockpitGlassMap,
    ejectSeatMap,
    pilotMap,
  }));

  return cachedTexturesPromise;
}

function createSidewinderMesh(teamAccent: number): THREE.Group {
  const g = new THREE.Group();
  const bodyGeo = new THREE.CylinderGeometry(0.08, 0.08, 2.3, 10);
  bodyGeo.rotateX(Math.PI / 2);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xdbe2ea,
    roughness: 0.35,
    metalness: 0.3,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  g.add(body);

  const noseGeo = new THREE.ConeGeometry(0.08, 0.3, 10);
  noseGeo.rotateX(-Math.PI / 2);
  const noseMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.15,
    metalness: 0.85,
  });
  const nose = new THREE.Mesh(noseGeo, noseMat);
  nose.position.z = -1.3;
  g.add(nose);

  const finGeo = new THREE.BoxGeometry(0.42, 0.02, 0.25);
  const finMat = new THREE.MeshStandardMaterial({
    color: teamAccent,
    roughness: 0.45,
    metalness: 0.4,
  });
  const f1 = new THREE.Mesh(finGeo, finMat);
  f1.position.z = 0.85;
  const f2 = f1.clone();
  f2.rotation.z = Math.PI / 2;
  g.add(f1, f2);

  return g;
}

export function createFalconModel(
  textures: FalconTextures,
  team: TeamId,
  isSoftwareGl: boolean,
  isLocalPlayer: boolean,
): FalconRig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  const teamAccentColor = team === 'BLUE' ? 0x22a6f2 : 0xe5484d;
  const hullTint = team === 'BLUE' ? 0xcfd6de : 0xb9b0a8;

  // Primary textured F-16C hull material using user's P01 albedo + N normal map
  const hullMat = track(
    new THREE.MeshStandardMaterial({
      color: hullTint,
      map: textures.hullMap,
      normalMap: textures.hullNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.48,
      metalness: 0.42,
    }),
  );

  // Dark metallic engine / intake / trim material (contrasting roughness & metalness)
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x202730,
      roughness: 0.24,
      metalness: 0.86,
    }),
  );

  // Team squadron accent paint (matte tactical stripe)
  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: teamAccentColor,
      roughness: 0.62,
      metalness: 0.18,
    }),
  );

  // Radome nose cone matte composite
  const radomeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      roughness: 0.72,
      metalness: 0.12,
    }),
  );

  // 1. Nose Radome & Forward Fuselage (LatheGeometry aligned to -Z forward)
  const fuseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.22, 0.65),
    new THREE.Vector2(0.45, 1.8),
    new THREE.Vector2(0.68, 3.2),
    new THREE.Vector2(0.82, 5.0),
    new THREE.Vector2(0.86, 8.2),
    new THREE.Vector2(0.76, 11.4),
    new THREE.Vector2(0.62, 13.0),
  ];
  const fuseGeo = track(new THREE.LatheGeometry(fuseProfile, 24));
  fuseGeo.rotateX(Math.PI / 2); // +Y lathe becomes +Z, tip at z=0 -> translate so nose is at -6.8
  fuseGeo.translate(0, 0, -6.8);
  fuseGeo.scale(1.06, 0.78, 1.0);
  fuseGeo.computeVertexNormals();
  if (fuseGeo.index) {
    fuseGeo.computeTangents();
  }
  const fuselageMesh = new THREE.Mesh(fuseGeo, hullMat);
  fuselageMesh.castShadow = !isSoftwareGl;
  fuselageMesh.receiveShadow = true;
  root.add(fuselageMesh);

  // Radome tip cap
  const radomeGeo = track(new THREE.ConeGeometry(0.36, 1.35, 20));
  radomeGeo.rotateX(-Math.PI / 2);
  const radomeMesh = new THREE.Mesh(radomeGeo, radomeMat);
  radomeMesh.position.set(0, -0.05, -6.25);
  radomeMesh.castShadow = !isSoftwareGl;
  root.add(radomeMesh);

  // 2. Blended Dorsal Spine & Side Strakes (LERX)
  const lerxShape = new THREE.Shape();
  lerxShape.moveTo(0.45, -3.5);
  lerxShape.quadraticCurveTo(1.35, -1.8, 1.55, 0.2);
  lerxShape.lineTo(1.55, 2.8);
  lerxShape.lineTo(0.55, 3.4);
  lerxShape.closePath();

  const lerxGeo = track(
    new THREE.ExtrudeGeometry(lerxShape, {
      depth: 0.26,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 2,
    }),
  );
  lerxGeo.rotateX(Math.PI / 2);
  const lerxRight = new THREE.Mesh(lerxGeo, hullMat);
  lerxRight.position.set(0, 0.06, 0);
  const lerxLeft = lerxRight.clone();
  lerxLeft.scale.x = -1;
  root.add(lerxRight, lerxLeft);

  // Dorsal spine fairing behind cockpit
  const spineGeo = track(new THREE.BoxGeometry(0.7, 0.42, 4.9));
  const spineMesh = new THREE.Mesh(spineGeo, hullMat);
  spineMesh.position.set(0, 0.56, 1.65);
  root.add(spineMesh);

  // 3. Ventral Chin Air Intake Scoop
  const intakeOuterGeo = track(new THREE.BoxGeometry(1.18, 0.62, 3.8));
  const intakeOuter = new THREE.Mesh(intakeOuterGeo, hullMat);
  intakeOuter.position.set(0, -0.62, -1.6);
  intakeOuter.castShadow = !isSoftwareGl;
  root.add(intakeOuter);

  const intakeLipGeo = track(new THREE.BoxGeometry(1.02, 0.46, 0.16));
  const intakeLip = new THREE.Mesh(intakeLipGeo, darkMetalMat);
  intakeLip.position.set(0, -0.62, -3.48);
  root.add(intakeLip);

  // 4. Swept Delta Main Wings + Animated Flaperons
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0.85, -0.5);
  wingShape.lineTo(4.75, 2.35);
  wingShape.lineTo(4.75, 3.25);
  wingShape.lineTo(0.85, 3.15);
  wingShape.closePath();

  const wingGeo = track(
    new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.11,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.04,
      bevelSegments: 2,
    }),
  );
  wingGeo.rotateX(Math.PI / 2);

  const rightWing = new THREE.Mesh(wingGeo, hullMat);
  rightWing.position.set(0, 0.04, 0);
  rightWing.castShadow = !isSoftwareGl;
  rightWing.receiveShadow = true;

  const leftWing = rightWing.clone();
  leftWing.scale.x = -1;
  root.add(rightWing, leftWing);

  // Wing accent tactical stripes
  const stripeGeo = track(new THREE.BoxGeometry(1.8, 0.03, 0.22));
  const rStripe = new THREE.Mesh(stripeGeo, accentMat);
  rStripe.position.set(2.9, 0.07, 1.9);
  rStripe.rotation.y = -0.56;
  const lStripe = new THREE.Mesh(stripeGeo, accentMat);
  lStripe.position.set(-2.9, 0.07, 1.9);
  lStripe.rotation.y = 0.56;
  root.add(rStripe, lStripe);

  // Animated flaperons
  const flaperonGeo = track(new THREE.BoxGeometry(2.3, 0.07, 0.46));
  const rightFlaperon = new THREE.Mesh(flaperonGeo, hullMat);
  rightFlaperon.position.set(2.45, 0.01, 3.35);
  const leftFlaperon = new THREE.Mesh(flaperonGeo, hullMat);
  leftFlaperon.position.set(-2.45, 0.01, 3.35);
  root.add(rightFlaperon, leftFlaperon);

  // 5. Wingtip Missile Launch Rails + AIM-9X Missiles
  const railGeo = track(new THREE.BoxGeometry(0.12, 0.14, 1.85));
  const rRail = new THREE.Mesh(railGeo, darkMetalMat);
  rRail.position.set(4.82, 0.0, 2.75);
  const lRail = rRail.clone();
  lRail.position.x = -4.82;
  root.add(rRail, lRail);
  addWingtipNavLights(root, [-4.86, 0.0, 3.3], [4.86, 0.0, 3.3], track, 0.07);

  const missileMeshes: THREE.Group[] = [];
  const missileSlots: Array<[number, number, number]> = [
    [-4.88, 0.0, 2.65],
    [4.88, 0.0, 2.65],
    [-2.85, -0.22, 2.2],
    [2.85, -0.22, 2.2],
  ];
  for (const [mx, my, mz] of missileSlots) {
    const m = createSidewinderMesh(teamAccentColor);
    m.position.set(mx, my, mz);
    root.add(m);
    missileMeshes.push(m);
  }

  const bombMeshes: THREE.Group[] = [];
  const bombSlots: Array<[number, number, number]> = [
    [-1.75, -0.34, 1.55],
    [1.75, -0.34, 1.55],
    [-2.75, -0.34, 2.1],
    [2.75, -0.34, 2.1],
  ];
  for (const [bx, by, bz] of bombSlots) {
    const b = createDetailedBombMesh('GBU', team, track);
    b.position.set(bx, by, bz);
    root.add(b);
    bombMeshes.push(b);
  }

  // 6. All-Moving Horizontal Stabilators
  const stabShape = new THREE.Shape();
  stabShape.moveTo(0.55, -0.35);
  stabShape.lineTo(2.65, 1.15);
  stabShape.lineTo(2.65, 1.75);
  stabShape.lineTo(0.6, 1.7);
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
  rightStab.position.set(0, -0.02, 4.7);
  const leftStab = rightStab.clone();
  leftStab.scale.x = -1;
  root.add(rightStab, leftStab);

  // 7. Tall Swept Vertical Tail Fin + Animated Rudder
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.lineTo(2.5, 0);
  tailShape.lineTo(3.45, 2.65);
  tailShape.lineTo(2.55, 2.65);
  tailShape.lineTo(0.8, 0.45);
  tailShape.closePath();

  const tailGeo = track(
    new THREE.ExtrudeGeometry(tailShape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    }),
  );
  tailGeo.rotateY(-Math.PI / 2);
  tailGeo.translate(0.05, 0.45, 2.8);
  const tailFin = new THREE.Mesh(tailGeo, hullMat);
  tailFin.castShadow = !isSoftwareGl;
  root.add(tailFin);

  // Tail team band
  const tailBandGeo = track(new THREE.BoxGeometry(0.14, 0.36, 1.12));
  const tailBand = new THREE.Mesh(tailBandGeo, accentMat);
  tailBand.position.set(0, 2.68, 5.65);
  root.add(tailBand);

  // Animated rudder
  const rudderGeo = track(new THREE.BoxGeometry(0.08, 1.75, 0.55));
  const rudder = new THREE.Mesh(rudderGeo, hullMat);
  rudder.position.set(0, 1.55, 6.15);
  root.add(rudder);

  // 8. Cockpit Tub + HUD Combiner Glass
  const tubGeo = track(new THREE.BoxGeometry(0.78, 0.42, 2.35));
  const tubMesh = new THREE.Mesh(tubGeo, darkMetalMat);
  tubMesh.position.set(0, 0.42, -3.15);
  root.add(tubMesh);

  const hudGlassGeo = track(new THREE.PlaneGeometry(0.36, 0.28));
  const hudGlassMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x34f5a8,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const hudGlass = new THREE.Mesh(hudGlassGeo, hudGlassMat);
  hudGlass.position.set(0, 0.94, -4.05);
  hudGlass.rotation.x = -0.52;
  root.add(hudGlass);

  // 9. ACES II Ejection Seat (Textured with user's Eject_Seat_821d3da9.png)
  const seatMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.ejectSeatMap,
      roughness: 0.68,
      metalness: 0.22,
    }),
  );
  const seatGroup = new THREE.Group();
  const seatBack = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.78, 0.16)), seatMat);
  seatBack.position.set(0, 0.78, -2.52);
  seatBack.rotation.x = -0.22;
  const seatHeadrest = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.28, 0.2)), seatMat);
  seatHeadrest.position.set(0, 1.18, -2.44);
  const seatPan = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.14, 0.48)), seatMat);
  seatPan.position.set(0, 0.46, -2.76);
  seatGroup.add(seatBack, seatHeadrest, seatPan);
  root.add(seatGroup);

  // 10. Seated USAF Fighter Pilot (Textured with user's Pilot_usa_ed40edc3.png)
  const pilotGroup = new THREE.Group();
  const pilotMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.pilotMap,
      roughness: 0.58,
      metalness: 0.12,
    }),
  );
  const visorMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      roughness: 0.12,
      metalness: 0.92,
    }),
  );
  const torso = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.2, 0.34, 6, 12)), pilotMat);
  torso.position.set(0, 0.72, -2.76);
  torso.rotation.x = -0.2;
  const helmet = new THREE.Mesh(track(new THREE.SphereGeometry(0.175, 16, 14)), pilotMat);
  helmet.position.set(0, 1.07, -2.82);
  const visor = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.165, 14, 10, 0, Math.PI, 0.2, 1.1)),
    visorMat,
  );
  visor.position.set(0, 1.08, -2.85);
  visor.rotation.y = Math.PI;
  pilotGroup.add(torso, helmet, visor);
  root.add(pilotGroup);

  // 11. Sculpted Bubble Canopy (Textured with user's Glass_Cockpit_d0e7073c.png)
  const canopyGeo = track(new THREE.CapsuleGeometry(0.46, 2.05, 10, 20));
  canopyGeo.rotateX(Math.PI / 2);
  canopyGeo.scale(1.0, 0.9, 1.0);
  const canopyMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xbfe7ff,
      map: textures.cockpitGlassMap,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transmission: isSoftwareGl ? 0 : 0.62,
      ior: 1.5,
      thickness: 0.25,
      transparent: true,
      opacity: isSoftwareGl ? 0.42 : 0.72,
      depthWrite: false,
    }),
  );
  const canopyMesh = new THREE.Mesh(canopyGeo, canopyMat);
  canopyMesh.position.set(0, 0.78, -3.05);
  canopyMesh.renderOrder = 5;
  root.add(canopyMesh);

  // 12. P&W F100 Exhaust Nozzle + Dynamic Afterburner Plume
  const nozzleGeo = track(new THREE.CylinderGeometry(0.49, 0.58, 0.95, 16, 1, true));
  nozzleGeo.rotateX(Math.PI / 2);
  const nozzleMesh = new THREE.Mesh(nozzleGeo, darkMetalMat);
  nozzleMesh.position.set(0, 0, 6.25);
  root.add(nozzleMesh);

  const burnerOuterGeo = track(new THREE.ConeGeometry(0.44, 3.6, 16, 1, true));
  burnerOuterGeo.rotateX(Math.PI / 2);
  burnerOuterGeo.translate(0, 0, 1.8);
  const burnerOuterMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xff7b24,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const afterburnerCone = new THREE.Mesh(burnerOuterGeo, burnerOuterMat);
  afterburnerCone.position.set(0, 0, 6.55);
  root.add(afterburnerCone);

  const burnerCoreGeo = track(new THREE.ConeGeometry(0.24, 2.1, 12));
  burnerCoreGeo.rotateX(Math.PI / 2);
  burnerCoreGeo.translate(0, 0, 1.05);
  const burnerCoreMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xa5e8ff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const afterburnerCore = new THREE.Mesh(burnerCoreGeo, burnerCoreMat);
  afterburnerCore.position.set(0, 0, 6.55);
  root.add(afterburnerCore);

  let afterburnerLight: THREE.PointLight | null = null;
  if (isLocalPlayer && !isSoftwareGl) {
    afterburnerLight = new THREE.PointLight(0xff8c3a, 1.8, 22, 2);
    afterburnerLight.position.set(0, 0, 7.6);
    root.add(afterburnerLight);
  }

  // 13. Retractable Tricycle Landing Gear (Nose + Main Struts + Tires)
  const gearGroup = new THREE.Group();
  const tireMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x16181d,
      roughness: 0.9,
      metalness: 0.05,
    }),
  );
  const strutGeo = track(new THREE.CylinderGeometry(0.05, 0.05, 0.95, 8));
  const noseTireGeo = track(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 12));
  noseTireGeo.rotateZ(Math.PI / 2);
  const mainTireGeo = track(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 12));
  mainTireGeo.rotateZ(Math.PI / 2);

  // Nose gear pivot
  const noseGearPivot = new THREE.Group();
  noseGearPivot.position.set(0, -0.34, -3.6);
  const noseStrut = new THREE.Mesh(strutGeo, darkMetalMat);
  noseStrut.position.set(0, -0.48, 0);
  const noseTire = new THREE.Mesh(noseTireGeo, tireMat);
  noseTire.position.set(0, -0.94, 0);
  noseGearPivot.add(noseStrut, noseTire);
  gearGroup.add(noseGearPivot);

  // Left & Right main gear pivots
  const buildMainGearPivot = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.9, -0.34, 1.45);
    const mainStrut = new THREE.Mesh(strutGeo, darkMetalMat);
    mainStrut.position.set(side * 0.25, -0.44, 0);
    mainStrut.rotation.z = side * 0.22;
    const mainTire = new THREE.Mesh(mainTireGeo, tireMat);
    mainTire.position.set(side * 0.38, -0.9, 0);
    pivot.add(mainStrut, mainTire);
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
    rudder,
    afterburnerCone,
    afterburnerCore,
    afterburnerLight,
    canopyMesh,
    pilotGroup,
    gearGroup,
    noseGearPivot,
    leftMainGearPivot,
    rightMainGearPivot,
    missileMeshes,
    bombMeshes,
    leftWingtipLocal: new THREE.Vector3(-4.9, 0.0, 3.3),
    rightWingtipLocal: new THREE.Vector3(4.9, 0.0, 3.3),
    muzzleLocal: new THREE.Vector3(0, 0.1, -6.9),
    exhaustLocal: new THREE.Vector3(0, 0, 6.65),
    cockpitEyeLocal: new THREE.Vector3(0, 1.12, -3.15),
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function updateFalconRigAnimation(
  rig: FalconRig,
  throttle: number,
  afterburner: boolean,
  pitchInput: number,
  rollInput: number,
  yawInput: number,
  missilesRemaining: number,
  bombsRemaining: number,
  time: number,
  isCockpitView: boolean,
  gearAmount = 0,
): void {
  // Control surface deflections
  const targetAileron = rollInput * 0.42;
  const targetElev = pitchInput * 0.36;
  rig.leftFlaperon.rotation.x = targetElev - targetAileron;
  rig.rightFlaperon.rotation.x = targetElev + targetAileron;
  rig.leftStab.rotation.x = -targetElev * 0.75 - targetAileron * 0.25;
  rig.rightStab.rotation.x = -targetElev * 0.75 + targetAileron * 0.25;
  rig.rudder.rotation.y = -yawInput * 0.42;

  // Articulated landing gear retraction into wheel bays
  const g = THREE.MathUtils.clamp(gearAmount, 0, 1);
  const retract = 1 - g;
  rig.gearGroup.visible = g > 0.03;
  if (rig.gearGroup.visible) {
    const tuckScale = THREE.MathUtils.clamp(g * 1.45, 0.22, 1);
    rig.noseGearPivot.rotation.x = retract * 1.48;
    rig.noseGearPivot.position.y = -0.34 + retract * 0.28;
    rig.noseGearPivot.scale.setScalar(tuckScale);

    rig.leftMainGearPivot.rotation.z = retract * 1.38;
    rig.leftMainGearPivot.position.y = -0.34 + retract * 0.28;
    rig.leftMainGearPivot.scale.setScalar(tuckScale);

    rig.rightMainGearPivot.rotation.z = -retract * 1.38;
    rig.rightMainGearPivot.position.y = -0.34 + retract * 0.28;
    rig.rightMainGearPivot.scale.setScalar(tuckScale);
  }

  // Missile & Bomb pylons visibility
  for (let i = 0; i < rig.missileMeshes.length; i++) {
    rig.missileMeshes[i].visible = i < missilesRemaining;
  }
  for (let i = 0; i < rig.bombMeshes.length; i++) {
    rig.bombMeshes[i].visible = i < bombsRemaining;
  }

  // Afterburner plume flicker & scale
  const flicker = 0.92 + Math.sin(time * 48) * 0.08 + Math.cos(time * 73) * 0.05;
  const thrustScale = afterburner ? 1.45 * flicker : Math.max(0.18, throttle * 0.58 * flicker);
  rig.afterburnerCone.scale.set(
    afterburner ? 1.05 : 0.72,
    afterburner ? 1.05 : 0.72,
    thrustScale,
  );
  rig.afterburnerCore.scale.set(
    afterburner ? 1.0 : 0.65,
    afterburner ? 1.0 : 0.65,
    thrustScale * 0.95,
  );
  rig.afterburnerCone.visible = throttle > 0.15 || afterburner;
  rig.afterburnerCore.visible = afterburner || throttle > 0.55;
  if (rig.afterburnerLight) {
    rig.afterburnerLight.intensity = afterburner ? 3.2 * flicker : throttle * 1.1;
  }

  // Hide pilot head & canopy shell in first-person Cockpit Camera so view stays clear
  rig.pilotGroup.visible = !isCockpitView;
  rig.canopyMesh.visible = !isCockpitView;
}
