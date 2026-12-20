import * as THREE from 'three';
import type { TeamId, UnitType } from '../shared/protocol';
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

export type StealthStrikeType = 'F22' | 'SU57' | 'SU24' | 'F117';

export function isStealthStrikeType(unitType: UnitType): unitType is StealthStrikeType {
  return unitType === 'F22' || unitType === 'SU57' || unitType === 'SU24' || unitType === 'F117';
}

export interface StealthStrikeRig {
  unitType: StealthStrikeType;
  root: THREE.Group;
  leftFlaperon: THREE.Mesh;
  rightFlaperon: THREE.Mesh;
  leftStab?: THREE.Mesh;
  rightStab?: THREE.Mesh;
  rudders: THREE.Mesh[];
  canards: THREE.Mesh[];
  leftWingPivot?: THREE.Group;
  rightWingPivot?: THREE.Group;
  swingTipBaseLocal?: THREE.Vector3;
  leftWingPylons: THREE.Group[];
  rightWingPylons: THREE.Group[];
  tvcPaddles: THREE.Mesh[];
  afterburnerCones: THREE.Mesh[];
  afterburnerCores: THREE.Mesh[];
  canopyMesh: THREE.Mesh;
  pilotGroup: THREE.Group;
  gearGroup: THREE.Group;
  noseGearPivot: THREE.Group;
  leftMainGearPivot: THREE.Group;
  rightMainGearPivot: THREE.Group;
  ordnanceMeshes: THREE.Group[];
  bombMeshes: THREE.Group[];
  leftWingtipLocal: THREE.Vector3;
  rightWingtipLocal: THREE.Vector3;
  muzzleLocal: THREE.Vector3;
  exhaustLocal: THREE.Vector3;
  cockpitEyeLocal: THREE.Vector3;
  dispose: () => void;
}

function createStealthPixelTexture(
  opts: {
    baseHex: string;
    patchA: string;
    patchB: string;
    stripeHex: string;
    isFacetedBlack?: boolean;
    maxAnisotropy: number;
  },
  track: <T extends { dispose: () => void }>(d: T) => T,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = opts.baseHex;
  ctx.fillRect(0, 0, 512, 512);

  if (opts.isFacetedBlack) {
    // F-117 RAM coating subtle faceted charcoal panels & tape seams
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(38, 44, 54, 0.38)' : 'rgba(12, 15, 20, 0.45)';
      ctx.beginPath();
      const x = ((i * 113) % 512) - 40;
      const y = ((i * 179) % 512) - 40;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 95, y + 25);
      ctx.lineTo(x + 45, y + 110);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.16)';
    ctx.lineWidth = 1.2;
    for (let p = 0; p < 512; p += 64) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p + 64, 512);
      ctx.stroke();
    }
  } else {
    // Digital stealth splinter patches (Su-57 / F-22 metallic sheen)
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = i % 2 === 0 ? opts.patchA : opts.patchB;
      ctx.beginPath();
      const x = ((i * 97) % 512) - 32;
      const y = ((i * 149) % 512) - 32;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 88 + (i % 4) * 18, y + 14);
      ctx.lineTo(x + 62, y + 84 + (i % 3) * 20);
      ctx.lineTo(x - 18, y + 54);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.lineWidth = 1.2;
    for (let p = 0; p < 512; p += 48) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(512, p);
      ctx.stroke();
    }
  }

  // Low-visibility team identification band
  ctx.fillStyle = opts.stripeHex;
  ctx.fillRect(0, 488, 512, 16);

  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, opts.maxAnisotropy || 4);
  return tex;
}

export function createStealthStrikeModel(
  unitType: StealthStrikeType,
  team: TeamId,
  isSoftwareGl: boolean,
  maxAnisotropy = 4,
): StealthStrikeRig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const accentColor = team === 'BLUE' ? 0x38bdf8 : 0xf43f5e;
  const stripeHex = team === 'BLUE' ? '#2563eb' : '#e11d48';

  const hullTex =
    unitType === 'SU24'
      ? createDetailedLiveryTexture(
          {
            baseHex: team === 'BLUE' ? '#708294' : '#657268',
            camoHex: team === 'BLUE' ? '#4f5e6e' : '#4a5448',
            stripeHex,
            style: 'CAMO',
            maxAnisotropy,
          },
          track,
        )
      : createStealthPixelTexture(
          unitType === 'F22'
            ? {
                baseHex: team === 'BLUE' ? '#677483' : '#5b6673',
                patchA: '#4c5764',
                patchB: '#7d8a99',
                stripeHex,
                maxAnisotropy,
              }
            : unitType === 'SU57'
              ? {
                  baseHex: team === 'BLUE' ? '#62798f' : '#556778',
                  patchA: '#35495c',
                  patchB: '#90a6ba',
                  stripeHex,
                  maxAnisotropy,
                }
              : {
                  baseHex: '#181c24',
                  patchA: '#232833',
                  patchB: '#101319',
                  stripeHex,
                  isFacetedBlack: true,
                  maxAnisotropy,
                },
          track,
        );

  const hullMat = track(
    new THREE.MeshStandardMaterial({
      map: hullTex,
      roughness: unitType === 'F117' ? 0.72 : unitType === 'F22' ? 0.34 : 0.44,
      metalness: unitType === 'F117' ? 0.22 : unitType === 'F22' ? 0.52 : 0.38,
    }),
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x161c24, roughness: 0.24, metalness: 0.86 }),
  );
  const titaniumMat = track(
    new THREE.MeshStandardMaterial({ color: 0x475261, roughness: 0.28, metalness: 0.84 }),
  );
  const radomeMat = track(
    new THREE.MeshStandardMaterial({
      color: unitType === 'SU24' ? 0xe2e8f0 : unitType === 'F117' ? 0x141820 : 0x3b4450,
      roughness: 0.58,
      metalness: 0.16,
    }),
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.45, metalness: 0.28 }),
  );
  const fanMat = track(new THREE.MeshBasicMaterial({ map: createCompressorFanTexture(track) }));

  const rudders: THREE.Mesh[] = [];
  const canards: THREE.Mesh[] = [];
  const tvcPaddles: THREE.Mesh[] = [];
  const leftWingPylons: THREE.Group[] = [];
  const rightWingPylons: THREE.Group[] = [];
  const afterburnerCones: THREE.Mesh[] = [];
  const afterburnerCores: THREE.Mesh[] = [];
  const ordnanceMeshes: THREE.Group[] = [];
  const bombMeshes: THREE.Group[] = [];

  const abMat = track(
    new THREE.MeshBasicMaterial({
      color: unitType === 'F117' ? 0xd97706 : 0xff7b24,
      transparent: true,
      opacity: unitType === 'F117' ? 0.45 : 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const abCoreMat = track(
    new THREE.MeshBasicMaterial({
      color: unitType === 'F117' ? 0xfbbf24 : 0xbfefff,
      transparent: true,
      opacity: unitType === 'F117' ? 0.55 : 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  let leftFlaperon: THREE.Mesh;
  let rightFlaperon: THREE.Mesh;
  let leftStab: THREE.Mesh | undefined;
  let rightStab: THREE.Mesh | undefined;
  let leftWingPivot: THREE.Group | undefined;
  let rightWingPivot: THREE.Group | undefined;
  let canopyMesh: THREE.Mesh;
  let pilotGroup: THREE.Group;
  let leftWingtipLocal = new THREE.Vector3(-6.5, 0, 2.5);
  let rightWingtipLocal = new THREE.Vector3(6.5, 0, 2.5);
  let muzzleLocal = new THREE.Vector3(0.4, -0.1, -6.5);
  let exhaustLocal = new THREE.Vector3(0, 0, 7.6);
  let cockpitEyeLocal = new THREE.Vector3(0, 1.05, -4.4);
  let gearFuseZ = -4.5;
  let gearNoseY = -0.45;
  let gearMainX = 1.6;
  let gearMainY = -0.58;

  if (unitType === 'F22') {
    // === F-22A RAPTOR ===
    // 1. Chined Stealth Fuselage + Diamond Radome
    const fuseLen = 15.8;
    const profile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.24, 0.9),
      new THREE.Vector2(0.58, 2.4),
      new THREE.Vector2(0.86, 4.6),
      new THREE.Vector2(1.06, 7.8),
      new THREE.Vector2(1.04, 12.2),
      new THREE.Vector2(0.76, fuseLen),
    ];
    const fuseGeo = track(new THREE.LatheGeometry(profile, 20));
    fuseGeo.rotateX(Math.PI / 2);
    fuseGeo.translate(0, 0, -8.3);
    fuseGeo.scale(1.42, 0.62, 1.0);
    fuseGeo.computeVertexNormals();
    const fuse = new THREE.Mesh(fuseGeo, hullMat);
    fuse.castShadow = !isSoftwareGl;
    fuse.receiveShadow = true;
    root.add(fuse);

    // Chined sharp stealth nose edge shelf
    const chineGeo = createExtrudedAirfoil(
      [
        [0, 8.2],
        [0.92, 5.2],
        [1.42, 2.4],
        [1.48, -1.6],
        [0, -1.6],
      ],
      0.11,
      track,
      0.02,
    );
    const rChine = new THREE.Mesh(chineGeo, hullMat);
    rChine.position.set(0, -0.05, -0.2);
    const lChine = rChine.clone();
    lChine.scale.x = -1;
    root.add(rChine, lChine);

    // Twin Caret Side Intakes tucked under chines
    const intakeGeo = track(new THREE.BoxGeometry(0.82, 0.62, 5.4));
    const lipGeo = track(new THREE.BoxGeometry(0.82, 0.6, 0.24));
    const fanGeo = track(new THREE.CircleGeometry(0.25, 14));
    for (const s of [-1, 1]) {
      const nac = new THREE.Mesh(intakeGeo, hullMat);
      nac.position.set(s * 0.96, -0.18, 0.45);
      nac.rotation.z = s * 0.12;
      const lip = new THREE.Mesh(lipGeo, darkMetalMat);
      lip.position.set(s * 0.98, -0.18, -2.3);
      lip.rotation.x = 0.28;
      lip.rotation.y = s * -0.16;
      const fan = new THREE.Mesh(fanGeo, fanMat);
      fan.position.set(s * 0.96, -0.18, -2.05);
      root.add(nac, lip, fan);
    }

    // Gold RAM-tinted stealth canopy seated flush on spine
    const cpit = addDetailedCockpitAssembly(
      {
        root,
        center: [0, 0.44, -4.5],
        length: 2.85,
        width: 0.84,
        height: 0.56,
        goldTint: true,
        style: 'STEALTH',
        isSoftwareGl,
      },
      track,
    );
    canopyMesh = cpit.canopyMesh;
    pilotGroup = cpit.pilotGroup;

    // Clipped Diamond Trapezoidal Main Wings (42 deg LE sweep, forward trailing sweep)
    const wingGeo = createExtrudedAirfoil(
      [
        [1.15, 2.2],
        [6.75, -1.95],
        [6.75, -2.95],
        [1.25, -2.35],
      ],
      0.13,
      track,
    );
    const rw = new THREE.Mesh(wingGeo, hullMat);
    rw.castShadow = !isSoftwareGl;
    const lw = rw.clone();
    lw.scale.x = -1;
    root.add(rw, lw);

    const flapGeo = track(new THREE.BoxGeometry(3.2, 0.07, 0.48));
    leftFlaperon = new THREE.Mesh(flapGeo, hullMat);
    leftFlaperon.position.set(-3.7, 0, 2.65);
    leftFlaperon.rotation.y = 0.1;
    rightFlaperon = new THREE.Mesh(flapGeo, hullMat);
    rightFlaperon.position.set(3.7, 0, 2.65);
    rightFlaperon.rotation.y = -0.1;
    root.add(leftFlaperon, rightFlaperon);

    // Matching Cropped Diamond Horizontal Stabilators
    const stabGeo = createExtrudedAirfoil(
      [
        [1.1, 0.95],
        [4.1, -0.85],
        [4.1, -1.75],
        [1.1, -1.35],
      ],
      0.08,
      track,
      0.018,
    );
    rightStab = new THREE.Mesh(stabGeo, hullMat);
    rightStab.position.set(0.15, 0.04, 6.25);
    leftStab = rightStab.clone();
    leftStab.scale.x = -1;
    leftStab.position.x = -0.15;
    root.add(leftStab, rightStab);

    // Broad Outward-Canted (28 deg) Twin Stealth Tail Fins
    const finGeo = createExtrudedVerticalFin(
      [
        [0, 0],
        [2.65, 0],
        [3.15, 2.45],
        [1.75, 2.45],
        [0.25, 0.3],
      ],
      0.1,
      track,
      0.02,
    );
    const rudGeo = track(new THREE.BoxGeometry(0.08, 1.75, 0.52));
    for (const s of [-1, 1]) {
      const fg = new THREE.Group();
      fg.position.set(s * 1.12, 0.32, 3.85);
      fg.rotation.z = -s * 0.48;
      const fin = new THREE.Mesh(finGeo, hullMat);
      fin.castShadow = !isSoftwareGl;
      const band = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.22, 1.15)), accentMat);
      band.position.set(0, 2.34, 2.42);
      const rud = new THREE.Mesh(rudGeo, hullMat);
      rud.position.set(0, 1.25, 2.55);
      fg.add(fin, band, rud);
      root.add(fg);
      rudders.push(rud);
    }

    // Signature F-22 2D Pitch-Vectoring Rectangular Nozzles + Paddles
    const boxOuterGeo = track(new THREE.BoxGeometry(0.95, 0.46, 1.15));
    const paddleGeo = track(new THREE.BoxGeometry(0.86, 0.08, 0.62));
    for (const ex of [-0.62, 0.62]) {
      const housing = new THREE.Mesh(boxOuterGeo, titaniumMat);
      housing.position.set(ex, 0.04, 7.2);
      const topPaddle = new THREE.Mesh(paddleGeo, darkMetalMat);
      topPaddle.position.set(ex, 0.24, 7.75);
      const botPaddle = new THREE.Mesh(paddleGeo, darkMetalMat);
      botPaddle.position.set(ex, -0.16, 7.75);
      tvcPaddles.push(topPaddle, botPaddle);

      const cone = new THREE.Mesh(
        track(new THREE.ConeGeometry(0.32, 2.75, 12).rotateX(Math.PI / 2).translate(0, 0, 1.38)),
        abMat,
      );
      cone.scale.set(1.2, 0.62, 1);
      cone.position.set(ex, 0.04, 7.75);
      const core = new THREE.Mesh(
        track(new THREE.ConeGeometry(0.17, 1.65, 10).rotateX(Math.PI / 2).translate(0, 0, 0.82)),
        abCoreMat,
      );
      core.scale.set(1.15, 0.62, 1);
      core.position.set(ex, 0.04, 7.75);
      root.add(housing, topPaddle, botPaddle, cone, core);
      afterburnerCones.push(cone);
      afterburnerCores.push(core);
    }

    // Internal Weapon Bays (recessed flush belly missiles & JDAMs)
    const mCoords: Array<[number, number, number]> = [
      [-0.86, -0.38, -0.2],
      [0.86, -0.38, -0.2],
      [-0.36, -0.46, 0.45],
      [0.36, -0.46, 0.45],
      [-0.36, -0.46, 1.65],
      [0.36, -0.46, 1.65],
    ];
    for (let i = 0; i < mCoords.length; i++) {
      const m = createDetailedMissileMesh(i >= 2, team, track);
      m.position.set(...mCoords[i]);
      root.add(m);
      ordnanceMeshes.push(m);
    }
    for (const [bx, by, bz] of [
      [-0.38, -0.5, 0.6],
      [0.38, -0.5, 0.6],
    ] as Array<[number, number, number]>) {
      const b = createDetailedBombMesh('GBU', team, track);
      b.position.set(bx, by, bz);
      root.add(b);
      bombMeshes.push(b);
    }

    leftWingtipLocal = new THREE.Vector3(-6.75, 0, 2.7);
    rightWingtipLocal = new THREE.Vector3(6.75, 0, 2.7);
    muzzleLocal = new THREE.Vector3(0.55, 0.08, -4.8);
    exhaustLocal = new THREE.Vector3(0, 0.04, 7.9);
    cockpitEyeLocal = new THREE.Vector3(0, 0.88, -4.5);
    gearFuseZ = -4.9;
    gearNoseY = -0.42;
    gearMainX = 1.55;
    gearMainY = -0.06;
  } else if (unitType === 'SU57') {
    // === Su-57 FELON ===
    const fuseLen = 16.4;
    const profile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.24, 0.9),
      new THREE.Vector2(0.56, 2.5),
      new THREE.Vector2(0.84, 4.8),
      new THREE.Vector2(0.96, 8.2),
      new THREE.Vector2(0.9, 12.6),
      new THREE.Vector2(0.58, fuseLen),
    ];
    const fuseGeo = track(new THREE.LatheGeometry(profile, 20));
    fuseGeo.rotateX(Math.PI / 2);
    fuseGeo.translate(0, 0, -8.5);
    fuseGeo.scale(1.52, 0.56, 1.0);
    fuseGeo.computeVertexNormals();
    const fuse = new THREE.Mesh(fuseGeo, hullMat);
    fuse.castShadow = !isSoftwareGl;
    fuse.receiveShadow = true;
    root.add(fuse);

    // Nose Chine + IRST Orb + Tail Stinger between wide nacelles
    const chineGeo = createExtrudedAirfoil(
      [
        [0, 8.3],
        [0.95, 5.1],
        [1.55, 2.2],
        [1.55, -2.0],
        [0, -2.0],
      ],
      0.1,
      track,
      0.018,
    );
    const rChine = new THREE.Mesh(chineGeo, hullMat);
    rChine.position.set(0, -0.02, -0.2);
    const lChine = rChine.clone();
    lChine.scale.x = -1;
    const irst = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 10, 10)), darkMetalMat);
    irst.position.set(0.2, 0.56, -5.9);
    const stinger = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.16, 0.34, 3.2, 12).rotateX(Math.PI / 2)),
      hullMat,
    );
    stinger.position.set(0, 0.04, 7.6);
    root.add(rChine, lChine, irst, stinger);

    // Wide-spaced Twin Engine Nacelles (creating flat central weapon bay tunnel)
    const nacGeo = track(new THREE.BoxGeometry(0.95, 0.72, 7.4));
    const lipGeo = track(new THREE.BoxGeometry(0.88, 0.64, 0.28));
    const fanGeo = track(new THREE.CircleGeometry(0.28, 14));
    for (const s of [-1, 1]) {
      const nac = new THREE.Mesh(nacGeo, hullMat);
      nac.position.set(s * 1.18, -0.18, 2.75);
      const lip = new THREE.Mesh(lipGeo, darkMetalMat);
      lip.position.set(s * 1.18, -0.18, -1.05);
      lip.rotation.x = 0.22;
      const fan = new THREE.Mesh(fanGeo, fanMat);
      fan.position.set(s * 1.18, -0.18, -0.82);
      root.add(nac, lip, fan);
    }

    const cpit = addDetailedCockpitAssembly(
      {
        root,
        center: [0, 0.44, -4.65],
        length: 2.95,
        width: 0.84,
        height: 0.54,
        goldTint: true,
        style: 'STEALTH',
        isSoftwareGl,
      },
      track,
    );
    canopyMesh = cpit.canopyMesh;
    pilotGroup = cpit.pilotGroup;

    // Signature Animated LEVCONs (Leading-Edge Vortex Controllers)
    const levGeo = createExtrudedAirfoil(
      [
        [0, 1.35],
        [1.15, 0.45],
        [1.25, -1.15],
        [0, -1.15],
      ],
      0.08,
      track,
      0.015,
    );
    for (const s of [-1, 1]) {
      const lev = new THREE.Mesh(levGeo, hullMat);
      lev.position.set(s * 0.85, 0.04, -1.75);
      if (s === -1) lev.scale.x = -1;
      root.add(lev);
      canards.push(lev);
    }

    // Wide Blended Trapezoidal Stealth Wings
    const wingGeo = createExtrudedAirfoil(
      [
        [1.35, 1.85],
        [7.05, -2.1],
        [7.05, -3.25],
        [1.35, -3.25],
      ],
      0.13,
      track,
    );
    const rw = new THREE.Mesh(wingGeo, hullMat);
    rw.castShadow = !isSoftwareGl;
    const lw = rw.clone();
    lw.scale.x = -1;
    root.add(rw, lw);

    const flapGeo = track(new THREE.BoxGeometry(3.4, 0.07, 0.52));
    leftFlaperon = new THREE.Mesh(flapGeo, hullMat);
    leftFlaperon.position.set(-4.1, 0, 3.15);
    rightFlaperon = new THREE.Mesh(flapGeo, hullMat);
    rightFlaperon.position.set(4.1, 0, 3.15);
    root.add(leftFlaperon, rightFlaperon);

    // Swept Stabilators + Outward-Canted Compact All-Moving Tail Fins
    const stabGeo = createExtrudedAirfoil(
      [
        [1.45, 0.95],
        [4.25, -0.95],
        [4.25, -1.75],
        [1.45, -1.25],
      ],
      0.08,
      track,
      0.018,
    );
    rightStab = new THREE.Mesh(stabGeo, hullMat);
    rightStab.position.set(0.2, 0.04, 6.45);
    leftStab = rightStab.clone();
    leftStab.scale.x = -1;
    leftStab.position.x = -0.2;
    root.add(leftStab, rightStab);

    const finGeo = createExtrudedVerticalFin(
      [
        [0, 0],
        [2.05, 0],
        [2.55, 2.05],
        [1.35, 2.05],
        [0.2, 0.25],
      ],
      0.09,
      track,
      0.02,
    );
    const rudGeo = track(new THREE.BoxGeometry(0.08, 1.5, 0.44));
    for (const s of [-1, 1]) {
      const fg = new THREE.Group();
      fg.position.set(s * 1.45, 0.25, 4.45);
      fg.rotation.z = -s * 0.44;
      const fin = new THREE.Mesh(finGeo, hullMat);
      const band = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.2, 0.95)), accentMat);
      band.position.set(0, 1.95, 1.92);
      const rud = new THREE.Mesh(rudGeo, hullMat);
      rud.position.set(0, 1.0, 2.0);
      fg.add(fin, band, rud);
      root.add(fg);
      rudders.push(rud);
    }

    // Twin Wide-Spaced 3D TVC Feathered Nozzles
    for (const ex of [-1.18, 1.18]) {
      const noz = createFeatheredNozzleGroup(0.45, 1.18, track, darkMetalMat, titaniumMat);
      noz.position.set(ex, -0.04, 6.9);
      const cone = new THREE.Mesh(
        track(new THREE.ConeGeometry(0.38, 3.25, 14).rotateX(Math.PI / 2).translate(0, 0, 1.62)),
        abMat,
      );
      cone.position.set(ex, -0.04, 7.45);
      const core = new THREE.Mesh(
        track(new THREE.ConeGeometry(0.21, 1.95, 10).rotateX(Math.PI / 2).translate(0, 0, 0.98)),
        abCoreMat,
      );
      core.position.set(ex, -0.04, 7.45);
      root.add(noz, cone, core);
      afterburnerCones.push(cone);
      afterburnerCores.push(core);
    }

    // Internal Tunnel Weapon Bays + Optional Underwing Stations
    const mCoords: Array<[number, number, number]> = [
      [-1.05, -0.42, 0.15],
      [1.05, -0.42, 0.15],
      [-0.45, -0.44, 0.3],
      [0.45, -0.44, 0.3],
      [-0.45, -0.44, 2.6],
      [0.45, -0.44, 2.6],
    ];
    for (let i = 0; i < mCoords.length; i++) {
      const m = createDetailedMissileMesh(i >= 2, team, track);
      m.position.set(...mCoords[i]);
      root.add(m);
      ordnanceMeshes.push(m);
    }
    for (const [bx, by, bz] of [
      [-0.45, -0.5, 1.2],
      [0.45, -0.5, 1.2],
      [-2.8, -0.34, 1.1],
      [2.8, -0.34, 1.1],
    ] as Array<[number, number, number]>) {
      const b = createDetailedBombMesh('GBU', team, track);
      b.position.set(bx, by, bz);
      root.add(b);
      bombMeshes.push(b);
    }

    leftWingtipLocal = new THREE.Vector3(-7.05, 0, 2.95);
    rightWingtipLocal = new THREE.Vector3(7.05, 0, 2.95);
    muzzleLocal = new THREE.Vector3(0.75, 0.06, -4.6);
    exhaustLocal = new THREE.Vector3(0, 0, 7.8);
    cockpitEyeLocal = new THREE.Vector3(0, 0.88, -4.65);
    gearFuseZ = -4.95;
    gearNoseY = -0.4;
    gearMainX = 1.22;
    gearMainY = -0.44;
  } else if (unitType === 'SU24') {
    // === Su-24M FENCER (Variable-Sweep Supersonic Interdictor / Tactical Bomber) ===
    const fuseLen = 16.4;
    const fencerProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.28, 0.95),
      new THREE.Vector2(0.58, 2.4),
      new THREE.Vector2(0.84, 4.8),
      new THREE.Vector2(0.92, 8.6),
      new THREE.Vector2(0.88, 13.4),
      new THREE.Vector2(0.64, fuseLen),
    ];
    const fuseGeo = track(new THREE.LatheGeometry(fencerProfile, 20));
    fuseGeo.rotateX(Math.PI / 2);
    fuseGeo.translate(0, 0.04, -9.8);
    fuseGeo.scale(1.22, 0.78, 1.0);
    fuseGeo.computeVertexNormals();
    const fuseBody = new THREE.Mesh(fuseGeo, hullMat);
    fuseBody.castShadow = !isSoftwareGl;
    fuseBody.receiveShadow = true;

    const spineGeo = track(new THREE.CapsuleGeometry(0.42, 7.2, 6, 12).rotateX(Math.PI / 2));
    spineGeo.scale(1.15, 0.68, 1.0);
    const spine = new THREE.Mesh(spineGeo, hullMat);
    spine.position.set(0, 0.44, 0.6);

    const radome = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.42, 2.15, 16).rotateX(-Math.PI / 2)),
      radomeMat,
    );
    radome.scale.set(1.1, 0.8, 1);
    radome.position.set(0, 0.0, -8.8);
    const pitot = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.02, 0.036, 1.15, 8).rotateX(Math.PI / 2)),
      titaniumMat,
    );
    pitot.position.set(0, 0.0, -10.35);
    root.add(fuseBody, spine, radome, pitot);

    // Side-by-Side Twin Crew Cockpit (Distinctive Su-24M nose, flush with upper deck)
    const cpit = addDetailedCockpitAssembly(
      {
        root,
        center: [0, 0.48, -5.25],
        length: 2.85,
        width: 1.2,
        height: 0.54,
        sideBySide: true,
        style: 'FRAMED',
        isSoftwareGl,
      },
      track,
    );
    canopyMesh = cpit.canopyMesh;
    pilotGroup = cpit.pilotGroup;

    // Large Rectangular Shoulder Side Intakes + Boundary-Layer Splitter Plates
    const intakeBoxGeo = track(new THREE.BoxGeometry(0.7, 0.86, 5.4));
    const lipGeo = track(new THREE.BoxGeometry(0.68, 0.8, 0.24));
    const fanGeo = track(new THREE.CircleGeometry(0.28, 14));
    for (const s of [-1, 1]) {
      const box = new THREE.Mesh(intakeBoxGeo, hullMat);
      box.position.set(s * 1.12, 0.08, -0.7);
      const lip = new THREE.Mesh(lipGeo, darkMetalMat);
      lip.position.set(s * 1.12, 0.08, -3.45);
      lip.rotation.y = s * -0.14;
      const fan = new THREE.Mesh(fanGeo, fanMat);
      fan.position.set(s * 1.12, 0.08, -3.25);
      const split = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.86, 0.65)), titaniumMat);
      split.position.set(s * 0.78, 0.08, -3.5);
      root.add(box, lip, fan, split);
    }

    // Thicker Blended Fixed Wing Gloves + High-Shoulder Variable-Sweep Wings
    const gloveGeo = createExtrudedAirfoil(
      [
        [0.65, 3.05],
        [1.92, 0.55],
        [1.92, -1.75],
        [0.65, -2.05],
      ],
      0.2,
      track,
      0.02,
    );
    const rGlove = new THREE.Mesh(gloveGeo, hullMat);
    rGlove.position.set(0, 0.4, -0.2);
    const lGlove = rGlove.clone();
    lGlove.scale.x = -1;
    root.add(rGlove, lGlove);

    leftWingPivot = new THREE.Group();
    rightWingPivot = new THREE.Group();
    const pivX = 1.62;
    leftWingPivot.position.set(-pivX, 0.42, -0.35);
    rightWingPivot.position.set(pivX, 0.42, -0.35);

    const spanLen = 5.45;
    const swingGeo = createExtrudedAirfoil(
      [
        [-0.3, 0.82],
        [spanLen, -1.15],
        [spanLen, -2.05],
        [-0.3, -0.95],
      ],
      0.12,
      track,
      0.018,
    );
    const rWing = new THREE.Mesh(swingGeo, hullMat);
    rWing.castShadow = !isSoftwareGl;
    const lWing = rWing.clone();
    lWing.scale.x = -1;

    const flapGeo = track(new THREE.BoxGeometry(2.9, 0.075, 0.44));
    rightFlaperon = new THREE.Mesh(flapGeo, hullMat);
    rightFlaperon.position.set(spanLen * 0.5, 0, 1.48);
    rightFlaperon.rotation.y = -0.2;
    leftFlaperon = new THREE.Mesh(flapGeo, hullMat);
    leftFlaperon.position.set(-spanLen * 0.5, 0, 1.48);
    leftFlaperon.rotation.y = 0.2;

    // Wingtip navlights parented inside swing pivots so they move with the wings
    const navGeo = track(new THREE.SphereGeometry(0.075, 8, 8));
    const portLight = new THREE.Mesh(navGeo, track(new THREE.MeshBasicMaterial({ color: 0xff3b30 })));
    portLight.position.set(-spanLen, 0.02, 1.6);
    const stbdLight = new THREE.Mesh(navGeo, track(new THREE.MeshBasicMaterial({ color: 0x22c55e })));
    stbdLight.position.set(spanLen, 0.02, 1.6);

    rightWingPivot.add(rWing, rightFlaperon, stbdLight);
    leftWingPivot.add(lWing, leftFlaperon, portLight);
    root.add(leftWingPivot, rightWingPivot);

    // Tall Single Swept Vertical Fin + Dorsal Spine Fillet + Twin Ventral Fins
    const finGeo = createExtrudedVerticalFin(
      [
        [0, 0],
        [2.75, 0],
        [3.75, 2.85],
        [2.45, 2.85],
        [0.45, 0.55],
      ],
      0.11,
      track,
      0.02,
    );
    const fin = new THREE.Mesh(finGeo, hullMat);
    fin.position.set(0, 0.56, 3.35);
    const tipBand = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.28, 1.25)), accentMat);
    tipBand.position.set(0, 3.32, 6.45);
    const rud = new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 2.05, 0.54)), hullMat);
    rud.position.set(0, 1.94, 6.65);
    root.add(fin, tipBand, rud);
    rudders.push(rud);

    const ventGeo = track(new THREE.BoxGeometry(0.08, 0.48, 2.1));
    for (const s of [-1, 1]) {
      const vf = new THREE.Mesh(ventGeo, hullMat);
      vf.position.set(s * 0.68, -0.54, 5.1);
      vf.rotation.z = s * 0.26;
      root.add(vf);
    }

    // Horizontal Stabilators
    const stabGeo = createExtrudedAirfoil(
      [
        [0.72, 0.85],
        [3.35, -0.7],
        [3.35, -1.65],
        [0.72, -1.1],
      ],
      0.09,
      track,
    );
    rightStab = new THREE.Mesh(stabGeo, hullMat);
    rightStab.position.set(0.2, 0.08, 5.6);
    leftStab = rightStab.clone();
    leftStab.scale.x = -1;
    leftStab.position.x = -0.2;
    root.add(leftStab, rightStab);

    // Twin Close-Set Afterburner Nozzles
    for (const ex of [-0.52, 0.52]) {
      const noz = createFeatheredNozzleGroup(0.39, 1.15, track, darkMetalMat, titaniumMat);
      noz.position.set(ex, 0.02, 6.5);
      const cone = new THREE.Mesh(
        track(new THREE.ConeGeometry(0.35, 3.0, 12).rotateX(Math.PI / 2).translate(0, 0, 1.5)),
        abMat,
      );
      cone.position.set(ex, 0.02, 7.0);
      const core = new THREE.Mesh(
        track(new THREE.ConeGeometry(0.19, 1.8, 10).rotateX(Math.PI / 2).translate(0, 0, 0.9)),
        abCoreMat,
      );
      core.position.set(ex, 0.02, 7.0);
      root.add(noz, cone, core);
      afterburnerCones.push(cone);
      afterburnerCores.push(core);
    }

    // Heavy Strike Ordnance on Fixed Glove + Counter-Rotating Swiveling Wing Pylons
    for (const [mx, my, mz] of [
      [-1.4, -0.05, 0.1],
      [1.4, -0.05, 0.1],
    ] as Array<[number, number, number]>) {
      const m = createDetailedMissileMesh(false, team, track);
      m.position.set(mx, my, mz);
      root.add(m);
      ordnanceMeshes.push(m);
    }
    for (const mc of [
      { side: -1 as const, pos: [-2.05, -0.32, 0.55] as [number, number, number] },
      { side: 1 as const, pos: [2.05, -0.32, 0.55] as [number, number, number] },
    ]) {
      const pylonGrp = new THREE.Group();
      pylonGrp.position.set(...mc.pos);
      const pylonStub = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.24, 0.85)), darkMetalMat);
      pylonStub.position.set(0, 0.14, 0);
      const m = createDetailedMissileMesh(false, team, track);
      pylonGrp.add(pylonStub, m);
      if (mc.side === -1) {
        leftWingPivot.add(pylonGrp);
        leftWingPylons.push(pylonGrp);
      } else {
        rightWingPivot.add(pylonGrp);
        rightWingPylons.push(pylonGrp);
      }
      ordnanceMeshes.push(m);
    }

    // Belly hardpoints + Swiveling underwing AGM/Bomb pylons
    for (const [bx, by, bz] of [
      [-0.45, -0.74, -0.4],
      [0.45, -0.74, -0.4],
      [-0.45, -0.74, 1.7],
      [0.45, -0.74, 1.7],
    ] as Array<[number, number, number]>) {
      const b = createDetailedBombMesh('AGM', team, track);
      b.position.set(bx, by, bz);
      root.add(b);
      bombMeshes.push(b);
    }
    for (const bp of [
      { side: -1 as const, pos: [-1.15, -0.42, 0.3] as [number, number, number] },
      { side: 1 as const, pos: [1.15, -0.42, 0.3] as [number, number, number] },
    ]) {
      const pylonGrp = new THREE.Group();
      pylonGrp.position.set(...bp.pos);
      const b = createDetailedBombMesh('AGM', team, track);
      pylonGrp.add(b);
      if (bp.side === -1) {
        leftWingPivot.add(pylonGrp);
        leftWingPylons.push(pylonGrp);
      } else {
        rightWingPivot.add(pylonGrp);
        rightWingPylons.push(pylonGrp);
      }
      bombMeshes.push(b);
    }

    leftWingtipLocal = new THREE.Vector3(-7.05, 0.42, 1.25);
    rightWingtipLocal = new THREE.Vector3(7.05, 0.42, 1.25);
    muzzleLocal = new THREE.Vector3(0.45, -0.35, -4.5);
    exhaustLocal = new THREE.Vector3(0, 0.02, fuseLen * 0.46);
    cockpitEyeLocal = new THREE.Vector3(-0.32, 0.88, -5.25);
    gearFuseZ = -6.2;
    gearNoseY = -0.58;
    gearMainX = 1.08;
    gearMainY = -0.6;
  } else {
    // === F-117A NIGHTHAWK (Pure Faceted Obsidian Stealth Diamond matching reference photo) ===
    const facetHullMat = track(
      new THREE.MeshStandardMaterial({
        map: hullTex,
        color: 0x262c36,
        roughness: 0.74,
        metalness: 0.24,
        flatShading: true,
      }),
    );
    const edgeGreyMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x47515e,
        roughness: 0.68,
        metalness: 0.28,
        flatShading: true,
      }),
    );
    const gridBarMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x0b0e13,
        roughness: 0.85,
        metalness: 0.35,
      }),
    );

    // 1. Razor-flat Arrowhead Flying-Wing Planform with Signature 'W' Sawtooth Trailing Edge
    const deltaWingGeo = createExtrudedAirfoil(
      [
        [0.0, 7.85], // Sharp chisel nose apex
        [6.65, -2.55], // 67.5 deg swept leading edge
        [6.65, -3.72], // Faceted wingtip
        [4.12, -2.42], // Outer 'W' sawtooth notch
        [2.05, -5.05], // Inner trailing chevron
        [0.0, -4.02], // Center rear notch
      ],
      0.13,
      track,
      0.01,
    );
    const rw = new THREE.Mesh(deltaWingGeo, facetHullMat);
    rw.position.set(0, -0.05, 0);
    rw.castShadow = !isSoftwareGl;
    rw.receiveShadow = true;
    const lw = rw.clone();
    lw.scale.x = -1;
    root.add(rw, lw);

    // 2. True Flat-Faceted Stealth Pyramid Upper Centerbody (crisp sharp planar triangles!)
    const V = {
      nose: [0, 0.08, -7.75],
      winApex: [0, 0.96, -3.35],
      spineMid: [0, 0.84, -1.15],
      spineAft: [0, 0.44, 1.85],
      tailCtr: [0, 0.11, 4.02],
      // Right-hand side chine & facet knee vertices
      rNoseSh: [0.85, 0.11, -5.65],
      rWinKnee: [0.76, 0.48, -3.45],
      rIntakeIn: [1.18, 0.32, -2.85],
      rIntakeOut: [2.35, 0.12, -1.55],
      rMidKnee: [2.85, 0.12, 0.45],
      rTailOut: [2.02, 0.11, 4.88],
      rChineMid: [1.85, 0.09, -3.55],
      rChineAft: [3.8, 0.09, 1.25],
    };
    const pyrPos: number[] = [];
    const pushTri = (a: number[], b: number[], c: number[]) => {
      pyrPos.push(...a, ...b, ...c);
    };
    for (const s of [1, -1]) {
      const m = (p: number[]) => [p[0] * s, p[1], p[2]];
      const tri = (a: number[], b: number[], c: number[]) => {
        if (s === 1) pushTri(m(a), m(b), m(c));
        else pushTri(m(a), m(c), m(b));
      };
      // Forward stealth diamond prow facets (catches dramatic two-tone glint like photo!)
      tri(V.nose, V.rNoseSh, V.winApex);
      tri(V.rNoseSh, V.rWinKnee, V.winApex);
      tri(V.rNoseSh, V.rChineMid, V.rWinKnee);
      tri(V.rWinKnee, V.rChineMid, V.rIntakeIn);
      tri(V.winApex, V.rWinKnee, V.spineMid);
      tri(V.rWinKnee, V.rIntakeIn, V.spineMid);
      // Mid-body intake shoulder deck & dorsal spine slopes
      tri(V.rChineMid, V.rIntakeOut, V.rIntakeIn);
      tri(V.rIntakeIn, V.rIntakeOut, V.spineMid);
      tri(V.spineMid, V.rIntakeOut, V.rMidKnee);
      tri(V.spineMid, V.rMidKnee, V.spineAft);
      // Aft deck tapering down cleanly to rear V-tail & W trailing edge
      tri(V.spineAft, V.rMidKnee, V.rTailOut);
      tri(V.spineAft, V.rTailOut, V.tailCtr);
      tri(V.rMidKnee, V.rChineAft, V.rTailOut);
    }
    const pyrGeo = track(new THREE.BufferGeometry());
    pyrGeo.setAttribute('position', new THREE.Float32BufferAttribute(pyrPos, 3));
    pyrGeo.computeVertexNormals();
    const upperPyramid = new THREE.Mesh(pyrGeo, facetHullMat);
    upperPyramid.castShadow = !isSoftwareGl;
    upperPyramid.receiveShadow = true;
    root.add(upperPyramid);

    // Subtle crisp edge RAM-tape contrast strips along forward pyramid ridge & sawtooth nose
    const noseTapeGeo = track(new THREE.BoxGeometry(0.05, 0.025, 4.35));
    const ridgeTape = new THREE.Mesh(noseTapeGeo, edgeGreyMat);
    ridgeTape.position.set(0, 0.54, -5.52);
    ridgeTape.rotation.x = 0.2;
    root.add(ridgeTape);

    // 4 Signature Nose Air-Data / Pitot Spikes flanking the chisel prow (clearly visible in photo!)
    const spikeGeo = track(new THREE.ConeGeometry(0.032, 0.65, 4).rotateX(-Math.PI / 2));
    for (const [sx, sy, sz] of [
      [-0.36, 0.08, -7.45],
      [0.36, 0.08, -7.45],
      [-0.78, 0.08, -6.75],
      [0.78, 0.08, -6.75],
    ]) {
      const sp = new THREE.Mesh(spikeGeo, edgeGreyMat);
      sp.position.set(sx, sy, sz);
      root.add(sp);
    }

    // 3. Flush Recessed 5-Pane Angular Cockpit Windows (matte gold-tinted stealth glazing!)
    const glassPaneMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x3b3524,
        emissive: 0x1a150b,
        emissiveIntensity: 0.35,
        roughness: 0.08,
        metalness: 0.72,
        clearcoat: 1.0,
        transparent: true,
        opacity: isSoftwareGl ? 0.78 : 0.88,
        side: THREE.DoubleSide,
      }),
    );
    const paneGeo = new THREE.BufferGeometry();
    const pVerts: number[] = [];
    const addPane = (a: number[], b: number[], c: number[], d: number[]) => {
      pVerts.push(...a, ...b, ...c, ...a, ...c, ...d);
    };
    // Left & right forward windscreen panes flush against upper prow slope
    for (const s of [1, -1]) {
      addPane(
        [0.03 * s, 0.94, -3.55],
        [0.32 * s, 0.72, -3.65],
        [0.24 * s, 0.44, -4.95],
        [0.03 * s, 0.56, -5.05],
      );
      // Angled side quarter windows
      addPane(
        [0.36 * s, 0.7, -3.5],
        [0.64 * s, 0.48, -3.28],
        [0.72 * s, 0.42, -2.15],
        [0.32 * s, 0.68, -2.25],
      );
    }
    paneGeo.setAttribute('position', new THREE.Float32BufferAttribute(pVerts, 3));
    paneGeo.computeVertexNormals();
    canopyMesh = new THREE.Mesh(track(paneGeo), glassPaneMat);
    canopyMesh.renderOrder = 5;
    root.add(canopyMesh);

    pilotGroup = new THREE.Group();
    const helm = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.11, 10, 8)),
      track(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3 })),
    );
    helm.position.set(0, 0.58, -3.45);
    pilotGroup.add(helm);
    root.add(pilotGroup);

    // 4. Iconic Recessed RAM-Grid Rectangular Intake Apertures on Forward Cheek Facets
    for (const s of [-1, 1]) {
      const intakeGrp = new THREE.Group();
      intakeGrp.position.set(s * 1.48, 0.24, -2.72);
      intakeGrp.rotation.y = s * -0.58;
      // Dark interior pit
      const pit = new THREE.Mesh(track(new THREE.BoxGeometry(1.18, 0.38, 0.14)), gridBarMat);
      // Crisp outer bevel frame bezel
      const topBar = new THREE.Mesh(track(new THREE.BoxGeometry(1.26, 0.055, 0.24)), edgeGreyMat);
      topBar.position.y = 0.2;
      const botBar = topBar.clone();
      botBar.position.y = -0.2;
      const inBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.055, 0.44, 0.24)), edgeGreyMat);
      inBar.position.x = -0.6;
      const outBar = inBar.clone();
      outBar.position.x = 0.6;
      intakeGrp.add(pit, topBar, botBar, inBar, outBar);
      // Radar-blocking intake mesh grid bars (highly recognizable in F117 photo!)
      for (const gx of [-0.36, -0.12, 0.12, 0.36]) {
        const vBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.025, 0.38, 0.18)), facetHullMat);
        vBar.position.set(gx, 0, -0.02);
        intakeGrp.add(vBar);
      }
      for (const gy of [-0.08, 0.08]) {
        const hBar = new THREE.Mesh(track(new THREE.BoxGeometry(1.16, 0.022, 0.18)), facetHullMat);
        hBar.position.set(0, gy, -0.02);
        intakeGrp.add(hBar);
      }
      root.add(intakeGrp);
    }

    // 5. Twin Outward-Canted Butterfly V-Tail Fins (~36° cant) with Swept Matching Rudders
    const vFinGeo = createExtrudedVerticalFin(
      [
        [0.0, 0.0],
        [2.25, 0.0],
        [3.15, 2.2],
        [2.15, 2.2],
        [0.25, 0.28],
      ],
      0.08,
      track,
      0.014,
    );
    const vRudGeo = createExtrudedVerticalFin(
      [
        [0.0, 0.0],
        [0.36, 0.0],
        [0.92, 1.56],
        [0.54, 1.56],
      ],
      0.062,
      track,
      0.01,
    );
    for (const s of [-1, 1]) {
      const vg = new THREE.Group();
      vg.position.set(s * 0.88, 0.16, 2.48);
      vg.rotation.z = -s * 0.64;
      const fin = new THREE.Mesh(vFinGeo, facetHullMat);
      fin.castShadow = !isSoftwareGl;
      const band = new THREE.Mesh(track(new THREE.BoxGeometry(0.095, 0.15, 0.92)), accentMat);
      band.position.set(0, 2.1, 2.6);
      const rud = new THREE.Mesh(vRudGeo, edgeGreyMat);
      rud.position.set(0, 0.34, 2.12);
      vg.add(fin, band, rud);
      root.add(vg);
      rudders.push(rud);
    }

    // 6. Flush Angled Outboard Elevons
    const elevGeo = track(new THREE.BoxGeometry(2.45, 0.06, 0.38));
    leftFlaperon = new THREE.Mesh(elevGeo, edgeGreyMat);
    leftFlaperon.position.set(-4.35, -0.01, 2.98);
    leftFlaperon.rotation.y = 0.48;
    rightFlaperon = new THREE.Mesh(elevGeo, edgeGreyMat);
    rightFlaperon.position.set(4.35, -0.01, 2.98);
    rightFlaperon.rotation.y = -0.48;
    root.add(leftFlaperon, rightFlaperon);

    // 7. Recessed Slotted Platypus IR-Suppressed Exhaust Shrouds
    const slotGeo = track(new THREE.BoxGeometry(1.18, 0.14, 0.85));
    for (const ex of [-0.7, 0.7]) {
      const shroud = new THREE.Mesh(slotGeo, gridBarMat);
      shroud.position.set(ex, 0.06, 4.08);
      const glow = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.075, 0.58)), abMat);
      glow.position.set(ex, 0.06, 4.48);
      const core = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.05, 0.34)), abCoreMat);
      core.position.set(ex, 0.06, 4.44);
      root.add(shroud, glow, core);
      afterburnerCones.push(glow);
      afterburnerCores.push(core);
    }

    // Internal Bomb Bay carrying Twin GBU-12 Paveway II Laser-Guided Bombs
    for (const [bx, by, bz] of [
      [-0.44, -0.24, 0.0],
      [0.44, -0.24, 0.0],
    ] as Array<[number, number, number]>) {
      const b = createDetailedBombMesh('GBU', team, track);
      b.position.set(bx, by, bz);
      root.add(b);
      bombMeshes.push(b);
    }

    leftWingtipLocal = new THREE.Vector3(-6.65, -0.04, 3.12);
    rightWingtipLocal = new THREE.Vector3(6.65, -0.04, 3.12);
    muzzleLocal = new THREE.Vector3(0, -0.08, -6.8);
    exhaustLocal = new THREE.Vector3(0, 0.06, 4.55);
    cockpitEyeLocal = new THREE.Vector3(0, 0.92, -3.55);
    gearFuseZ = -4.2;
    gearNoseY = -0.06;
    gearMainX = 1.55;
    gearMainY = -0.06;
  }

  if (unitType !== 'SU24') {
    addWingtipNavLights(root, leftWingtipLocal.toArray(), rightWingtipLocal.toArray(), track, 0.075);
  }

  // Shared Tricycle Retractable Landing Gear (flush mounted per airframe)
  const gearGroup = new THREE.Group();
  const strutMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.34, metalness: 0.78 }));
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.9, metalness: 0.05 }));
  const wheelRadius = 0.29;
  const wheelBottomTarget = -1.68;
  const noseStrutLen = Math.max(0.75, -wheelBottomTarget + gearNoseY - wheelRadius);
  const mainStrutLen = Math.max(0.75, -wheelBottomTarget + gearMainY - wheelRadius);
  const noseStrutGeo = track(new THREE.CylinderGeometry(0.065, 0.055, noseStrutLen, 8));
  const mainStrutGeo = track(new THREE.CylinderGeometry(0.065, 0.055, mainStrutLen, 8));
  const wheelGeo = track(new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.2, 12).rotateZ(Math.PI / 2));

  const noseGearPivot = new THREE.Group();
  noseGearPivot.position.set(0, gearNoseY, gearFuseZ);
  noseGearPivot.add(
    new THREE.Mesh(noseStrutGeo, strutMat).translateY(-noseStrutLen * 0.5),
    new THREE.Mesh(wheelGeo, tireMat).translateY(-noseStrutLen),
  );
  const leftMainGearPivot = new THREE.Group();
  leftMainGearPivot.position.set(-gearMainX, gearMainY, 0.9);
  leftMainGearPivot.add(
    new THREE.Mesh(mainStrutGeo, strutMat).translateY(-mainStrutLen * 0.5),
    new THREE.Mesh(wheelGeo, tireMat).translateY(-mainStrutLen),
  );
  const rightMainGearPivot = new THREE.Group();
  rightMainGearPivot.position.set(gearMainX, gearMainY, 0.9);
  rightMainGearPivot.add(
    new THREE.Mesh(mainStrutGeo, strutMat).translateY(-mainStrutLen * 0.5),
    new THREE.Mesh(wheelGeo, tireMat).translateY(-mainStrutLen),
  );
  gearGroup.add(noseGearPivot, leftMainGearPivot, rightMainGearPivot);
  root.add(gearGroup);

  return {
    unitType,
    root,
    leftFlaperon,
    rightFlaperon,
    leftStab,
    rightStab,
    rudders,
    canards,
    leftWingPivot,
    rightWingPivot,
    swingTipBaseLocal: rightWingPivot
      ? rightWingtipLocal.clone().sub(rightWingPivot.position)
      : undefined,
    leftWingPylons,
    rightWingPylons,
    tvcPaddles,
    afterburnerCones,
    afterburnerCores,
    canopyMesh,
    pilotGroup,
    gearGroup,
    noseGearPivot,
    leftMainGearPivot,
    rightMainGearPivot,
    ordnanceMeshes,
    bombMeshes,
    leftWingtipLocal,
    rightWingtipLocal,
    muzzleLocal,
    exhaustLocal,
    cockpitEyeLocal,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function updateStealthStrikeRigAnimation(
  rig: StealthStrikeRig,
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
  wingSweep: number,
): void {
  const aileron = rollInput * 0.42;
  const elev = pitchInput * 0.42;
  rig.leftFlaperon.rotation.x = elev - aileron;
  rig.rightFlaperon.rotation.x = elev + aileron;
  if (rig.leftStab && rig.rightStab) {
    rig.leftStab.rotation.x = -elev * 0.86 - aileron * 0.22;
    rig.rightStab.rotation.x = -elev * 0.86 + aileron * 0.22;
  }
  for (const r of rig.rudders) r.rotation.y = -yawInput * 0.42;
  for (const c of rig.canards) c.rotation.x = elev * 0.5;
  for (const p of rig.tvcPaddles) p.rotation.x = -elev * 0.55;

  if (rig.leftWingPivot && rig.rightWingPivot) {
    const s = THREE.MathUtils.clamp(wingSweep, 0, 1);
    const sweepAngle = s * 0.72;
    // Left (-X) rotates +Y to sweep aft (+Z); Right (+X) rotates -Y to sweep aft (+Z)
    rig.leftWingPivot.rotation.y = sweepAngle;
    rig.rightWingPivot.rotation.y = -sweepAngle;
    for (const p of rig.leftWingPylons) p.rotation.y = -sweepAngle;
    for (const p of rig.rightWingPylons) p.rotation.y = sweepAngle;
    if (rig.swingTipBaseLocal) {
      const cosA = Math.cos(sweepAngle);
      const sinA = Math.sin(sweepAngle);
      const rx = rig.swingTipBaseLocal.x * cosA - rig.swingTipBaseLocal.z * sinA;
      const rz = rig.swingTipBaseLocal.x * sinA + rig.swingTipBaseLocal.z * cosA;
      rig.rightWingtipLocal.set(
        rig.rightWingPivot.position.x + rx,
        rig.rightWingPivot.position.y + rig.swingTipBaseLocal.y,
        rig.rightWingPivot.position.z + rz,
      );
      rig.leftWingtipLocal.set(
        rig.leftWingPivot.position.x - rx,
        rig.leftWingPivot.position.y + rig.swingTipBaseLocal.y,
        rig.leftWingPivot.position.z + rz,
      );
    }
  }

  const g = THREE.MathUtils.clamp(gearAmount, 0, 1);
  const retract = 1 - g;
  rig.gearGroup.visible = g > 0.03;
  if (rig.gearGroup.visible) {
    const tuckScale = THREE.MathUtils.clamp(g * 1.45, 0.22, 1);
    rig.noseGearPivot.rotation.x = -retract * 1.45;
    rig.noseGearPivot.scale.setScalar(tuckScale);
    rig.leftMainGearPivot.rotation.z = retract * 1.4;
    rig.leftMainGearPivot.scale.setScalar(tuckScale);
    rig.rightMainGearPivot.rotation.z = -retract * 1.4;
    rig.rightMainGearPivot.scale.setScalar(tuckScale);
  }

  for (let i = 0; i < rig.ordnanceMeshes.length; i++) {
    rig.ordnanceMeshes[i].visible = i < missilesRemaining;
  }
  for (let i = 0; i < rig.bombMeshes.length; i++) {
    rig.bombMeshes[i].visible = i < bombsRemaining;
  }

  const flicker = 0.92 + Math.sin(time * 47) * 0.08 + Math.cos(time * 71) * 0.05;
  const thrustScale = afterburner ? 1.56 * flicker : Math.max(0.22, throttle * 0.65 * flicker);
  for (const cone of rig.afterburnerCones) {
    cone.visible = rig.unitType === 'F117' ? throttle > 0.2 : throttle > 0.14 || afterburner;
    if (rig.unitType === 'F117') {
      cone.scale.set(1, 1, 0.7 + throttle * 0.45);
    } else {
      cone.scale.set(afterburner ? 1.06 : 0.72, afterburner ? 1.06 : 0.72, thrustScale);
    }
  }
  for (const core of rig.afterburnerCores) {
    core.visible = rig.unitType !== 'F117' && (afterburner || throttle > 0.55);
    core.scale.set(afterburner ? 1.0 : 0.65, afterburner ? 1.0 : 0.65, thrustScale * 0.95);
  }

  rig.pilotGroup.visible = !isCockpitView;
  rig.canopyMesh.visible = !isCockpitView;
}
