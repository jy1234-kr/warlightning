import * as THREE from 'three';
import { isAfterburnerCapableUnit, type TeamId, type UnitType } from '../shared/protocol';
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

export type NewAircraftType =
  | 'MIG29'
  | 'SU30SM'
  | 'SU34'
  | 'SU35S'
  | 'FA18E'
  | 'F14'
  | 'M2000'
  | 'GRIPEN'
  | 'TORNADO'
  | 'AV8B'
  | 'E3'
  | 'KC135';

export interface ModernJetRig {
  unitType: NewAircraftType;
  root: THREE.Group;
  leftFlaperon: THREE.Mesh;
  rightFlaperon: THREE.Mesh;
  leftStab: THREE.Mesh;
  rightStab: THREE.Mesh;
  rudders: THREE.Mesh[];
  canards: THREE.Mesh[];
  leftWingPivot?: THREE.Group;
  rightWingPivot?: THREE.Group;
  swingTipBaseLocal?: THREE.Vector3;
  leftWingPylons: THREE.Group[];
  rightWingPylons: THREE.Group[];
  nozzlePivots: THREE.Group[];
  rotodome?: THREE.Group;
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

function getLiveryConfig(
  unitType: NewAircraftType,
  team: TeamId,
): {
  baseHex: string;
  camoHex: string;
  stripeHex: string;
  style: 'SPLINTER' | 'CAMO' | 'TACTICAL' | 'AIRLIFTER';
  accentColor: number;
} {
  const stripeHex = team === 'BLUE' ? '#2563eb' : '#e11d48';
  const accentColor = team === 'BLUE' ? 0x22a6f2 : 0xe5484d;
  switch (unitType) {
    case 'F14':
      return {
        baseHex: team === 'BLUE' ? '#9ba7b4' : '#85909b',
        camoHex: '#6c7988',
        stripeHex: team === 'BLUE' ? '#facc15' : '#e11d48',
        style: 'TACTICAL',
        accentColor,
      };
    case 'FA18E':
      return {
        baseHex: team === 'BLUE' ? '#8c97a4' : '#7b848f',
        camoHex: '#626d7a',
        stripeHex,
        style: 'TACTICAL',
        accentColor,
      };
    case 'M2000':
      return {
        baseHex: team === 'BLUE' ? '#7a90a8' : '#6e7f94',
        camoHex: '#50647a',
        stripeHex,
        style: 'CAMO',
        accentColor,
      };
    case 'GRIPEN':
      return {
        baseHex: team === 'BLUE' ? '#7b8590' : '#6c747e',
        camoHex: '#545d68',
        stripeHex,
        style: 'TACTICAL',
        accentColor,
      };
    case 'TORNADO':
      return {
        baseHex: team === 'BLUE' ? '#5c6654' : '#685b4b',
        camoHex: '#3f4738',
        stripeHex: team === 'BLUE' ? '#0284c7' : '#dc2626',
        style: 'CAMO',
        accentColor,
      };
    case 'AV8B':
      return {
        baseHex: team === 'BLUE' ? '#5e6b73' : '#556068',
        camoHex: '#414b52',
        stripeHex,
        style: 'TACTICAL',
        accentColor,
      };
    case 'E3':
    case 'KC135':
      return {
        baseHex: team === 'BLUE' ? '#d0d8e0' : '#a8b2bd',
        camoHex: '#7d8a99',
        stripeHex,
        style: 'AIRLIFTER',
        accentColor,
      };
    case 'MIG29':
      return {
        baseHex: team === 'BLUE' ? '#7c8ea0' : '#6b7b8c',
        camoHex: '#4a5a6a',
        stripeHex,
        style: 'CAMO',
        accentColor,
      };
    case 'SU30SM':
      return {
        baseHex: team === 'BLUE' ? '#5b768f' : '#43586b',
        camoHex: '#2e4152',
        stripeHex,
        style: 'SPLINTER',
        accentColor,
      };
    case 'SU34':
      return {
        baseHex: team === 'BLUE' ? '#4f7a8c' : '#3d6373',
        camoHex: '#c99352',
        stripeHex,
        style: 'CAMO',
        accentColor,
      };
    case 'SU35S':
    default:
      return {
        baseHex: team === 'BLUE' ? '#6a7f94' : '#4a5c6d',
        camoHex: '#324252',
        stripeHex,
        style: 'SPLINTER',
        accentColor,
      };
  }
}

export function isNewAircraftType(unitType: UnitType): unitType is NewAircraftType {
  return (
    unitType === 'MIG29' ||
    unitType === 'SU30SM' ||
    unitType === 'SU34' ||
    unitType === 'SU35S' ||
    unitType === 'FA18E' ||
    unitType === 'F14' ||
    unitType === 'M2000' ||
    unitType === 'GRIPEN' ||
    unitType === 'TORNADO' ||
    unitType === 'AV8B' ||
    unitType === 'E3' ||
    unitType === 'KC135'
  );
}

export function createModernJetModel(
  unitType: NewAircraftType,
  team: TeamId,
  isSoftwareGl: boolean,
  maxAnisotropy = 4,
): ModernJetRig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const livery = getLiveryConfig(unitType, team);
  const hullTex = createDetailedLiveryTexture(
    {
      baseHex: livery.baseHex,
      camoHex: livery.camoHex,
      stripeHex: livery.stripeHex,
      style: livery.style,
      maxAnisotropy,
    },
    track,
  );
  const fanTex = createCompressorFanTexture(track);

  const hullMat = track(
    new THREE.MeshStandardMaterial({ map: hullTex, roughness: 0.44, metalness: 0.36 }),
  );
  const radomeMat = track(
    new THREE.MeshStandardMaterial({
      color:
        unitType === 'SU30SM' || unitType === 'SU34' || unitType === 'SU35S' || unitType === 'MIG29'
          ? 0xe2e8f0
          : 0x2f3742,
      roughness: 0.62,
      metalness: 0.14,
    }),
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1a212b, roughness: 0.22, metalness: 0.88 }),
  );
  const titaniumMat = track(
    new THREE.MeshStandardMaterial({ color: 0x45505e, roughness: 0.28, metalness: 0.84 }),
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({ color: livery.accentColor, roughness: 0.42, metalness: 0.28 }),
  );
  const fanMat = track(new THREE.MeshBasicMaterial({ map: fanTex }));

  const isHeavySupport = unitType === 'E3' || unitType === 'KC135';
  const isDelta = unitType === 'M2000' || unitType === 'GRIPEN';
  const isFlankerFamily = unitType === 'SU30SM' || unitType === 'SU34' || unitType === 'SU35S';
  const isTwinEngine =
    unitType === 'F14' ||
    unitType === 'FA18E' ||
    unitType === 'MIG29' ||
    isFlankerFamily ||
    unitType === 'TORNADO';
  const isTwinTail =
    unitType === 'F14' || unitType === 'FA18E' || unitType === 'MIG29' || isFlankerFamily;
  const isSwing = unitType === 'F14' || unitType === 'TORNADO';
  const scaleFactor = isHeavySupport ? 1.82 : unitType === 'F14' || isFlankerFamily ? 1.12 : 1.0;

  // 1. Sculpted Lofted Fuselage (LatheGeometry) + Characteristic Nose/Spine/Tail Fairings
  const fuseLen = isHeavySupport ? 21.0 : 14.8 * scaleFactor;
  const fuseRad = isHeavySupport ? 1.52 : unitType === 'SU34' ? 0.92 : 0.72 * scaleFactor;

  const profile: THREE.Vector2[] = isHeavySupport
    ? [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.45, 0.65),
        new THREE.Vector2(1.08, 1.85),
        new THREE.Vector2(1.48, 3.8),
        new THREE.Vector2(1.52, 13.8),
        new THREE.Vector2(1.25, 17.6),
        new THREE.Vector2(0.68, 20.1),
        new THREE.Vector2(0.24, fuseLen),
      ]
    : [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.18, 0.75),
        new THREE.Vector2(0.42, 2.0),
        new THREE.Vector2(0.66, 3.8 * scaleFactor),
        new THREE.Vector2(fuseRad, 6.2 * scaleFactor),
        new THREE.Vector2(fuseRad * 0.95, 11.4 * scaleFactor),
        new THREE.Vector2(fuseRad * 0.56, fuseLen),
      ];

  const fuseGeo = track(new THREE.LatheGeometry(profile, 22));
  fuseGeo.rotateX(Math.PI / 2);
  fuseGeo.translate(0, 0, -fuseLen * 0.54);
  if (unitType === 'SU34') {
    fuseGeo.scale(1.36, 0.72, 1.0); // Wide duckbill platypus nose & side-by-side cockpit
  } else if (unitType === 'F14') {
    fuseGeo.scale(1.42, 0.7, 1.0); // Broad Tomcat pancake tunnel body
  } else if (!isHeavySupport) {
    fuseGeo.scale(1.08, 0.84, 1.0);
  }
  fuseGeo.computeVertexNormals();
  const fuseMesh = new THREE.Mesh(fuseGeo, hullMat);
  fuseMesh.castShadow = !isSoftwareGl;
  fuseMesh.receiveShadow = true;
  root.add(fuseMesh);

  // Dielectric Nose Radome + Nose Pitot Probe
  const radomeLen = isHeavySupport ? 1.45 : 2.15 * scaleFactor;
  const radomeGeo = track(new THREE.ConeGeometry(fuseRad * 0.52, radomeLen, 18).rotateX(-Math.PI / 2));
  const radome = new THREE.Mesh(radomeGeo, radomeMat);
  radome.position.set(0, -0.02, -fuseLen * 0.54 + radomeLen * 0.42);
  if (unitType === 'SU34') radome.scale.set(1.35, 0.54, 1);
  root.add(radome);

  if (!isHeavySupport) {
    const pitot = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.018, 0.032, 0.85, 8).rotateX(Math.PI / 2)),
      titaniumMat,
    );
    pitot.position.set(0, -0.02, -fuseLen * 0.54 - 0.35);
    root.add(pitot);
  }

  // Dorsal Avionics Spine & IRST / Refueling Probe Details
  if (!isHeavySupport) {
    const spineGeo = track(new THREE.CapsuleGeometry(0.32 * scaleFactor, 5.2 * scaleFactor, 6, 12).rotateX(Math.PI / 2));
    spineGeo.scale(1.0, 0.65, 1.0);
    const spine = new THREE.Mesh(spineGeo, hullMat);
    spine.position.set(0, fuseRad * 0.62, 0.4);
    root.add(spine);
  }

  if (isFlankerFamily || unitType === 'MIG29') {
    const irst = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 10, 10)), darkMetalMat);
    irst.position.set(unitType === 'SU34' ? 0 : 0.16, fuseRad * 0.66, -fuseLen * 0.35);
    root.add(irst);
  }

  if (unitType === 'SU34') {
    // Signature Su-34 broad duckbill chine fairing
    const duckChineGeo = createExtrudedAirfoil(
      [
        [0, fuseLen * 0.48],
        [0.85, fuseLen * 0.36],
        [1.18, fuseLen * 0.14],
        [0, fuseLen * 0.14],
      ],
      0.09,
      track,
      0.015,
    );
    const rDuck = new THREE.Mesh(duckChineGeo, hullMat);
    rDuck.position.set(0, -0.08, -fuseLen * 0.08);
    const lDuck = rDuck.clone();
    lDuck.scale.x = -1;
    root.add(rDuck, lDuck);
  }

  if (unitType === 'F14') {
    // Signature Tomcat central beaver-tail deck between twin nacelles
    const beaverTail = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.35, 0.22, 3.6)),
      hullMat,
    );
    beaverTail.position.set(0, 0.02, fuseLen * 0.45);
    root.add(beaverTail);
  }

  if (isFlankerFamily) {
    // Signature Flanker tail stinger boom between twin engines
    const stinger = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.16, 0.36, 4.1, 12).rotateX(Math.PI / 2)),
      hullMat,
    );
    stinger.position.set(0, 0.06, fuseLen * 0.48 + 1.4);
    root.add(stinger);
  }

  // 2. Sculpted Air Intakes (Hollow Recessed Lip + Compressor Fan Face + Splitter Plate)
  if (!isHeavySupport) {
    const isUnderIntake = unitType === 'F14' || unitType === 'MIG29' || isFlankerFamily;
    const isCheekIntake = unitType === 'TORNADO' || unitType === 'GRIPEN' || unitType === 'FA18E' || unitType === 'AV8B' || unitType === 'M2000';
    const intakeX =
      unitType === 'F14'
        ? 1.18
        : isFlankerFamily
          ? 1.1
          : unitType === 'MIG29'
            ? 0.92
            : unitType === 'FA18E'
              ? 1.0
              : unitType === 'TORNADO'
                ? 0.92
                : 0.84;
    const intakeY = isUnderIntake ? -0.3 : unitType === 'AV8B' ? 0.12 : unitType === 'TORNADO' ? 0.04 : -0.06;
    const intakeZ = unitType === 'TORNADO' ? -0.85 : isCheekIntake ? -1.4 : -0.6;
    const intakeLen = unitType === 'F14' || isFlankerFamily ? 7.0 : unitType === 'TORNADO' ? 6.4 : 4.8;
    const intakeW = unitType === 'TORNADO' ? 0.72 : 0.84 * scaleFactor;
    const intakeH = unitType === 'TORNADO' ? 0.88 : 0.72 * scaleFactor;

    const nacGeo = track(new THREE.BoxGeometry(intakeW, intakeH, intakeLen));
    const cowlGeo = track(new THREE.BoxGeometry(intakeW * 0.92, intakeH * 0.9, 0.24));
    const cavityGeo = track(new THREE.BoxGeometry(intakeW * 0.78, intakeH * 0.76, 0.3));
    const fanGeo = track(new THREE.CircleGeometry(0.24 * scaleFactor, 16));

    for (const s of [-1, 1]) {
      const nac = new THREE.Mesh(nacGeo, hullMat);
      nac.position.set(s * intakeX, intakeY, intakeZ + intakeLen * 0.32);
      nac.castShadow = !isSoftwareGl;
      if (unitType === 'FA18E') nac.rotation.z = s * 0.22;

      const lip = new THREE.Mesh(cowlGeo, darkMetalMat);
      lip.position.set(s * intakeX, intakeY, intakeZ - intakeLen * 0.18 - 0.12);
      lip.rotation.x = unitType === 'TORNADO' ? 0.18 : 0.22;
      if (unitType === 'FA18E') lip.rotation.z = s * 0.22;
      if (unitType === 'TORNADO') lip.rotation.y = s * -0.14;

      const cavity = new THREE.Mesh(cavityGeo, darkMetalMat);
      cavity.position.set(s * intakeX, intakeY, intakeZ - intakeLen * 0.18 - 0.04);

      const fan = new THREE.Mesh(fanGeo, fanMat);
      fan.position.set(s * intakeX, intakeY, intakeZ - intakeLen * 0.18 + 0.12);

      const splitter = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, intakeH * 0.85, 0.45)), titaniumMat);
      splitter.position.set(s * (intakeX - intakeW * 0.44), intakeY, intakeZ - intakeLen * 0.18 - 0.15);

      root.add(nac, lip, cavity, fan, splitter);
    }
  }

  // 3. Detailed Framed Canopy, HUD Combiner, Pilot(s) & Ejection Seat(s) — seated flush in spine
  const cockpitZ = isHeavySupport ? -fuseLen * 0.41 : unitType === 'TORNADO' ? -fuseLen * 0.29 : -fuseLen * 0.27;
  const cockpitY = isHeavySupport
    ? fuseRad * 0.46
    : unitType === 'F14'
      ? 0.44
      : unitType === 'SU34'
        ? 0.46
        : 0.48 * scaleFactor;
  const { canopyMesh, pilotGroup } = addDetailedCockpitAssembly(
    isHeavySupport
      ? {
          root,
          center: [0, cockpitY, cockpitZ],
          length: 2.25,
          width: 1.56,
          height: 0.62,
          sideBySide: true,
          style: 'BOMBER_DECK',
          isSoftwareGl,
        }
      : {
          root,
          center: [0, cockpitY, cockpitZ],
          length: unitType === 'F14' || unitType === 'SU30SM' || unitType === 'TORNADO' ? 3.35 : unitType === 'SU34' ? 2.95 : 2.7,
          width: unitType === 'SU34' ? 1.18 : 0.8 * (unitType === 'F14' ? 1.06 : 1.0),
          height: unitType === 'SU34' ? 0.54 : 0.56 * (unitType === 'F14' ? 1.04 : 1.0),
          tandem: unitType === 'F14' || unitType === 'SU30SM' || unitType === 'TORNADO',
          sideBySide: unitType === 'SU34',
          goldTint: unitType === 'FA18E' || unitType === 'GRIPEN',
          style: unitType === 'GRIPEN' ? 'BUBBLE' : 'FRAMED',
          isSoftwareGl,
        },
    track,
  );

  // 4. Sculpted Beveled Wings + LERX Strakes + Wingtip Rails & Nav Lights
  let leftWingPivot: THREE.Group | undefined;
  let rightWingPivot: THREE.Group | undefined;
  const leftWingPylons: THREE.Group[] = [];
  const rightWingPylons: THREE.Group[] = [];
  let leftFlaperon: THREE.Mesh;
  let rightFlaperon: THREE.Mesh;
  let wingSpan = 5.4 * scaleFactor;
  let leftNavPos: [number, number, number] = [-wingSpan, 0, 2.2];
  let rightNavPos: [number, number, number] = [wingSpan, 0, 2.2];

  if (isHeavySupport) {
    wingSpan = 16.8;
    const wGeo = createExtrudedAirfoil(
      [
        [0.9, 3.3],
        [16.8, -5.9],
        [16.8, -7.3],
        [0.9, -1.7],
      ],
      0.22,
      track,
      0.04,
    );
    const rw = new THREE.Mesh(wGeo, hullMat);
    rw.position.set(0, -0.05, 0.4);
    rw.rotation.z = 0.055; // Classic Boeing 707 dihedral
    rw.castShadow = !isSoftwareGl;
    const lw = rw.clone();
    lw.scale.x = -1;
    lw.rotation.z = -0.055;
    root.add(rw, lw);

    const flapGeo = track(new THREE.BoxGeometry(5.6, 0.12, 0.82));
    leftFlaperon = new THREE.Mesh(flapGeo, hullMat);
    leftFlaperon.position.set(-7.6, 0.25, 2.8);
    rightFlaperon = new THREE.Mesh(flapGeo, hullMat);
    rightFlaperon.position.set(7.6, 0.25, 2.8);
    root.add(leftFlaperon, rightFlaperon);
    leftNavPos = [-16.8, 0.85, 6.2];
    rightNavPos = [16.8, 0.85, 6.2];
    addWingtipNavLights(root, leftNavPos, rightNavPos, track, 0.12);
  } else if (isSwing) {
    wingSpan = unitType === 'F14' ? 7.5 : 5.95;
    leftWingPivot = new THREE.Group();
    rightWingPivot = new THREE.Group();
    const pivX = unitType === 'F14' ? 1.62 : 1.24;
    const pivY = unitType === 'F14' ? 0.14 : 0.2;
    const pivZ = unitType === 'F14' ? -0.45 : -0.35;
    leftWingPivot.position.set(-pivX, pivY, pivZ);
    rightWingPivot.position.set(pivX, pivY, pivZ);

    // Thicker fixed wing-glove overwing fairings so swept wing tucks inside without Z-fighting
    const gloveGeo = createExtrudedAirfoil(
      unitType === 'F14'
        ? [
            [0.62, 3.65],
            [pivX + 0.42, 0.65],
            [pivX + 0.42, -1.65],
            [0.62, -2.05],
          ]
        : [
            [0.54, 2.95],
            [pivX + 0.36, 0.42],
            [pivX + 0.36, -1.75],
            [0.54, -1.95],
          ],
      0.2,
      track,
      0.02,
    );
    const rGlove = new THREE.Mesh(gloveGeo, hullMat);
    rGlove.position.set(0, pivY + 0.01, pivZ + 0.15);
    const lGlove = rGlove.clone();
    lGlove.scale.x = -1;
    root.add(rGlove, lGlove);

    // Sleek variable-sweep outer wing panel (extends slightly inside glove root for seamless pivot)
    const spanLen = wingSpan - pivX;
    const swingGeo = createExtrudedAirfoil(
      unitType === 'F14'
        ? [
            [-0.35, 0.72],
            [spanLen, -1.25],
            [spanLen, -2.02],
            [-0.35, -0.82],
          ]
        : [
            [-0.25, 0.78],
            [spanLen, -1.2],
            [spanLen, -2.02],
            [-0.25, -0.88],
          ],
      0.11,
      track,
      0.018,
    );
    const rWing = new THREE.Mesh(swingGeo, hullMat);
    rWing.castShadow = !isSoftwareGl;
    const lWing = rWing.clone();
    lWing.scale.x = -1;

    // Trailing-edge flaperon aligned tightly with swept wing trailing edge
    const flapLen = unitType === 'F14' ? 3.2 : 2.55;
    const flapGeo = track(new THREE.BoxGeometry(flapLen, 0.065, 0.4));
    rightFlaperon = new THREE.Mesh(flapGeo, hullMat);
    rightFlaperon.position.set(spanLen * 0.5, 0, 1.44);
    rightFlaperon.rotation.y = -0.21;
    leftFlaperon = new THREE.Mesh(flapGeo, hullMat);
    leftFlaperon.position.set(-spanLen * 0.5, 0, 1.44);
    leftFlaperon.rotation.y = 0.21;

    rightWingPivot.add(rWing, rightFlaperon);
    leftWingPivot.add(lWing, leftFlaperon);

    // Nav lights parented inside wing pivots so they sweep with the wingtips!
    const navGeo = track(new THREE.SphereGeometry(0.075, 8, 8));
    const portLight = new THREE.Mesh(navGeo, track(new THREE.MeshBasicMaterial({ color: 0xff3b30 })));
    portLight.position.set(-spanLen, 0.02, 1.62);
    leftWingPivot.add(portLight);
    const stbdLight = new THREE.Mesh(navGeo, track(new THREE.MeshBasicMaterial({ color: 0x22c55e })));
    stbdLight.position.set(spanLen, 0.02, 1.62);
    rightWingPivot.add(stbdLight);

    root.add(leftWingPivot, rightWingPivot);
    leftNavPos = [-wingSpan, pivY, pivZ + 1.62];
    rightNavPos = [wingSpan, pivY, pivZ + 1.62];
  } else if (isDelta) {
    wingSpan = unitType === 'GRIPEN' ? 4.45 : 4.7;
    const deltaGeo = createExtrudedAirfoil(
      [
        [0.62, 3.2],
        [wingSpan, -2.3],
        [wingSpan, -3.3],
        [0.62, -3.15],
      ],
      0.11,
      track,
    );
    const rw = new THREE.Mesh(deltaGeo, hullMat);
    rw.castShadow = !isSoftwareGl;
    const lw = rw.clone();
    lw.scale.x = -1;
    root.add(rw, lw);

    if (unitType === 'GRIPEN') {
      const railGeo = track(new THREE.BoxGeometry(0.11, 0.09, 1.9));
      const lr = new THREE.Mesh(railGeo, darkMetalMat);
      lr.position.set(-wingSpan - 0.06, 0, 2.75);
      const rr = new THREE.Mesh(railGeo, darkMetalMat);
      rr.position.set(wingSpan + 0.06, 0, 2.75);
      root.add(lr, rr);
    }

    const elevonGeo = track(new THREE.BoxGeometry(2.7, 0.07, 0.54));
    leftFlaperon = new THREE.Mesh(elevonGeo, hullMat);
    leftFlaperon.position.set(-2.55, 0, 3.35);
    rightFlaperon = new THREE.Mesh(elevonGeo, hullMat);
    rightFlaperon.position.set(2.55, 0, 3.35);
    root.add(leftFlaperon, rightFlaperon);
    leftNavPos = [-wingSpan, 0.02, 2.75];
    rightNavPos = [wingSpan, 0.02, 2.75];
    addWingtipNavLights(root, leftNavPos, rightNavPos, track, 0.075);
  } else if (unitType === 'FA18E') {
    // Dedicated F/A-18E Super Hornet: broad rounded LERX + moderately-swept trapezoidal wings + true wingtip AIM-9 rails
    wingSpan = 5.95;
    const lerxGeo = createExtrudedAirfoil(
      [
        [0.48, 4.95],
        [1.05, 3.1],
        [1.62, 1.35],
        [1.62, -1.2],
        [0.62, -1.2],
      ],
      0.14,
      track,
      0.02,
    );
    const rLerx = new THREE.Mesh(lerxGeo, hullMat);
    rLerx.position.set(0, 0.06, 0.0);
    const lLerx = rLerx.clone();
    lLerx.scale.x = -1;
    root.add(rLerx, lLerx);

    const hornetWingGeo = createExtrudedAirfoil(
      [
        [1.2, 1.45],
        [wingSpan, -0.45],
        [wingSpan, -1.68],
        [1.2, -1.55],
      ],
      0.12,
      track,
    );
    const rw = new THREE.Mesh(hornetWingGeo, hullMat);
    rw.castShadow = !isSoftwareGl;
    const lw = rw.clone();
    lw.scale.x = -1;
    root.add(rw, lw);

    const railGeo = track(new THREE.BoxGeometry(0.12, 0.09, 2.05));
    const lr = new THREE.Mesh(railGeo, darkMetalMat);
    lr.position.set(-wingSpan - 0.05, 0.0, 1.05);
    const rr = new THREE.Mesh(railGeo, darkMetalMat);
    rr.position.set(wingSpan + 0.05, 0.0, 1.05);
    root.add(lr, rr);

    const flapGeo = track(new THREE.BoxGeometry(2.6, 0.07, 0.5));
    leftFlaperon = new THREE.Mesh(flapGeo, hullMat);
    leftFlaperon.position.set(-3.45, 0, 1.62);
    rightFlaperon = new THREE.Mesh(flapGeo, hullMat);
    rightFlaperon.position.set(3.45, 0, 1.62);
    root.add(leftFlaperon, rightFlaperon);

    leftNavPos = [-wingSpan - 0.05, 0.02, 1.55];
    rightNavPos = [wingSpan + 0.05, 0.02, 1.55];
    addWingtipNavLights(root, leftNavPos, rightNavPos, track, 0.075);
  } else {
    wingSpan = unitType === 'AV8B' ? 4.45 : isFlankerFamily ? 6.45 : 5.35 * scaleFactor;
    const sweepBack = unitType === 'AV8B' ? -2.9 : -3.45;
    const wGeo = createExtrudedAirfoil(
      isFlankerFamily || unitType === 'MIG29'
        ? [
            [0.62, 3.8],
            [1.65, 1.4],
            [wingSpan, sweepBack + 0.5],
            [wingSpan, sweepBack - 0.75],
            [1.45, -2.4],
            [0.62, -2.2],
          ]
        : [
            [0.68, 1.6],
            [wingSpan, sweepBack + 0.6],
            [wingSpan, sweepBack - 0.8],
            [0.68, -2.3],
          ],
      0.12,
      track,
    );
    const rw = new THREE.Mesh(wGeo, hullMat);
    rw.castShadow = !isSoftwareGl;
    const lw = rw.clone();
    lw.scale.x = -1;
    if (unitType === 'AV8B') {
      rw.position.y = 0.42;
      lw.position.y = 0.42;
      rw.rotation.z = -0.14; // Signature Harrier anhedral
      lw.rotation.z = 0.14;
      // Wingtip outrigger fairings
      const outGeo = track(new THREE.CapsuleGeometry(0.14, 1.0, 6, 8).rotateX(Math.PI / 2));
      const lo = new THREE.Mesh(outGeo, darkMetalMat);
      lo.position.set(-wingSpan + 0.15, -0.22, 2.35);
      const ro = new THREE.Mesh(outGeo, darkMetalMat);
      ro.position.set(wingSpan - 0.15, -0.22, 2.35);
      root.add(lo, ro);
    } else if (isFlankerFamily) {
      // Wingtip launch rails / Sorbtsiya ECM pods
      const railGeo = track(new THREE.CylinderGeometry(0.085, 0.085, 2.0, 10).rotateX(Math.PI / 2));
      const lr = new THREE.Mesh(railGeo, darkMetalMat);
      lr.position.set(-wingSpan - 0.05, 0.0, 3.15);
      const rr = new THREE.Mesh(railGeo, darkMetalMat);
      rr.position.set(wingSpan + 0.05, 0.0, 3.15);
      root.add(lr, rr);
    }
    root.add(rw, lw);

    const flapGeo = track(new THREE.BoxGeometry(2.4, 0.07, 0.45));
    leftFlaperon = new THREE.Mesh(flapGeo, hullMat);
    leftFlaperon.position.set(-wingSpan * 0.58, unitType === 'AV8B' ? -0.15 : 0, 2.25);
    rightFlaperon = new THREE.Mesh(flapGeo, hullMat);
    rightFlaperon.position.set(wingSpan * 0.58, unitType === 'AV8B' ? -0.15 : 0, 2.25);
    root.add(leftFlaperon, rightFlaperon);
    leftNavPos = [-wingSpan, unitType === 'AV8B' ? -0.12 : 0.02, 2.95];
    rightNavPos = [wingSpan, unitType === 'AV8B' ? -0.12 : 0.02, 2.95];
    addWingtipNavLights(root, leftNavPos, rightNavPos, track, 0.075);
  }

  // 5. Swept Beveled Canards (Su-30SM, Su-34, Gripen)
  const canards: THREE.Mesh[] = [];
  if (unitType === 'SU30SM' || unitType === 'SU34' || unitType === 'GRIPEN') {
    const canGeo = createExtrudedAirfoil(
      [
        [0, 0.5],
        [1.55, -0.35],
        [1.55, -0.82],
        [0, -0.45],
      ],
      0.07,
      track,
      0.015,
    );
    const rc = new THREE.Mesh(canGeo, hullMat);
    rc.position.set(0.78, 0.12, unitType === 'GRIPEN' ? -2.95 : -2.25);
    const lc = rc.clone();
    lc.scale.x = -1;
    lc.position.x = -0.78;
    root.add(lc, rc);
    canards.push(lc, rc);
  }

  // 6. Swept Beveled Horizontal Stabilators
  const stabSpan = isHeavySupport ? 5.2 : 2.65 * scaleFactor;
  const stabGeo = createExtrudedAirfoil(
    [
      [0.3, 0.85],
      [stabSpan, -0.55],
      [stabSpan, -1.45],
      [0.3, -1.05],
    ],
    0.08,
    track,
    0.02,
  );
  const rightStab = new THREE.Mesh(stabGeo, hullMat);
  rightStab.position.set(isTwinEngine ? 0.85 : 0.35, 0.1, fuseLen * 0.42);
  const leftStab = rightStab.clone();
  leftStab.scale.x = -1;
  leftStab.position.x = isTwinEngine ? -0.85 : -0.35;
  if (isDelta) {
    leftStab.visible = false;
    rightStab.visible = false;
  }
  root.add(leftStab, rightStab);

  // 7. Swept Beveled Vertical Tail Fins + Fin-Tip EW Pods + Animated Rudders
  const rudders: THREE.Mesh[] = [];
  const finH = isHeavySupport ? 4.8 : unitType === 'TORNADO' ? 2.95 : 2.35 * scaleFactor;
  const finBase = isHeavySupport ? 3.2 : unitType === 'TORNADO' ? 2.6 : 2.1 * scaleFactor;
  const finGeo = createExtrudedVerticalFin(
    [
      [0, 0],
      [finBase, 0],
      [finBase * 1.32, finH],
      [finBase * 0.86, finH],
      [0.35, 0.32],
    ],
    isHeavySupport ? 0.16 : 0.1,
    track,
    0.024,
  );
  const rudGeo = track(new THREE.BoxGeometry(0.08, finH * 0.72, isHeavySupport ? 0.65 : 0.46));

  if (isTwinTail) {
    const xOff = unitType === 'F14' ? 1.42 : isFlankerFamily ? 1.18 : 0.96 * scaleFactor;
    const cant = unitType === 'FA18E' ? 0.36 : unitType === 'MIG29' ? 0.15 : unitType === 'F14' ? 0.12 : 0.06;
    for (const side of [-1, 1]) {
      const finGroup = new THREE.Group();
      finGroup.position.set(side * xOff, 0.3, fuseLen * 0.26);
      finGroup.rotation.z = -side * cant;
      const fin = new THREE.Mesh(finGeo, hullMat);
      fin.castShadow = !isSoftwareGl;
      const tipBand = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.26, 0.95)), accentMat);
      tipBand.position.set(0, finH - 0.14, finBase * 1.08);
      const rud = new THREE.Mesh(rudGeo, hullMat);
      rud.position.set(0, finH * 0.48, finBase * 1.15);
      finGroup.add(fin, tipBand, rud);
      root.add(finGroup);
      rudders.push(rud);
    }
    // F-14 ventral twin strake fins under nacelles
    if (unitType === 'F14') {
      const ventGeo = track(new THREE.BoxGeometry(0.08, 0.55, 2.2));
      for (const side of [-1, 1]) {
        const vf = new THREE.Mesh(ventGeo, hullMat);
        vf.position.set(side * 1.05, -0.52, fuseLen * 0.34);
        vf.rotation.z = side * 0.22;
        root.add(vf);
      }
    }
  } else {
    const finGroup = new THREE.Group();
    finGroup.position.set(0, fuseRad * 0.52, fuseLen * 0.25);
    const fin = new THREE.Mesh(finGeo, hullMat);
    fin.castShadow = !isSoftwareGl;
    const tipBand = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.34, isHeavySupport ? 1.4 : 1.05)), accentMat);
    tipBand.position.set(0, finH - 0.18, finBase * 1.08);
    const rud = new THREE.Mesh(rudGeo, hullMat);
    rud.position.set(0, finH * 0.5, finBase * 1.16);
    finGroup.add(fin, tipBand, rud);
    root.add(finGroup);
    rudders.push(rud);
  }

  // 8. Special Aircraft Assemblies (E-3 Rotodome, KC-135 Boom, AV-8B Vector Nozzles, Feathered Nozzles)
  let rotodome: THREE.Group | undefined;
  const nozzlePivots: THREE.Group[] = [];
  const afterburnerCones: THREE.Mesh[] = [];
  const afterburnerCores: THREE.Mesh[] = [];

  const abMat = track(
    new THREE.MeshBasicMaterial({
      color: isHeavySupport || unitType === 'AV8B' ? 0xf59e0b : 0xff7b24,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const abCoreMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xbfefff,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  if (unitType === 'E3') {
    rotodome = new THREE.Group();
    rotodome.position.set(0, 3.85, 1.4);
    const strutL = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 2.7, 1.4)), hullMat);
    strutL.position.set(-0.92, -1.35, 0);
    strutL.rotation.z = -0.18;
    const strutR = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 2.7, 1.4)), hullMat);
    strutR.position.set(0.92, -1.35, 0);
    strutR.rotation.z = 0.18;
    const disk = new THREE.Mesh(track(new THREE.CylinderGeometry(4.0, 3.8, 0.72, 28)), radomeMat);
    const radomeTrim = new THREE.Mesh(track(new THREE.CylinderGeometry(4.05, 4.05, 0.16, 28)), hullMat);
    const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(8.05, 0.74, 1.15)), accentMat);
    rotodome.add(strutL, strutR, disk, radomeTrim, stripe);
    root.add(rotodome);
  }

  if (unitType === 'KC135') {
    const boomRoot = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.45, 1.6)), darkMetalMat);
    boomRoot.position.set(0, -1.0, fuseLen * 0.42);
    const boom = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.11, 0.18, 7.8, 10).rotateX(Math.PI / 2)),
      accentMat,
    );
    boom.position.set(0, -1.85, fuseLen * 0.46 + 3.0);
    boom.rotation.x = -0.25;
    const boomV = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.05, 0.55)), darkMetalMat);
    boomV.position.set(0, -2.55, fuseLen * 0.46 + 5.6);
    root.add(boomRoot, boom, boomV);
  }

  if (isHeavySupport) {
    // 4 Swept-pylon CFM56 Turbofan Pods with Fan Blades
    const podGeo = track(new THREE.CylinderGeometry(0.48, 0.42, 3.6, 16).rotateX(Math.PI / 2));
    const cowlRingGeo = track(new THREE.TorusGeometry(0.46, 0.06, 8, 16));
    const fanGeo = track(new THREE.CircleGeometry(0.42, 16));
    const pylonGeo = track(new THREE.BoxGeometry(0.24, 1.05, 2.1));
    const podCoords: Array<[number, number, number]> = [
      [-5.3, -0.82, -0.4],
      [-9.6, -0.72, 1.9],
      [5.3, -0.82, -0.4],
      [9.6, -0.72, 1.9],
    ];
    for (const [px, py, pz] of podCoords) {
      const pylon = new THREE.Mesh(pylonGeo, hullMat);
      pylon.position.set(px, py + 0.62, pz + 0.25);
      pylon.rotation.x = 0.18;
      const pod = new THREE.Mesh(podGeo, hullMat);
      pod.position.set(px, py, pz);
      const ring = new THREE.Mesh(cowlRingGeo, titaniumMat);
      ring.position.set(px, py, pz - 1.8);
      const fan = new THREE.Mesh(fanGeo, fanMat);
      fan.position.set(px, py, pz - 1.72);
      const noz = createFeatheredNozzleGroup(0.38, 0.85, track, darkMetalMat, titaniumMat);
      noz.position.set(px, py, pz + 1.85);
      const cone = new THREE.Mesh(track(new THREE.ConeGeometry(0.34, 1.6, 12).rotateX(Math.PI / 2).translate(0, 0, 0.8)), abMat);
      cone.position.set(px, py, pz + 2.15);
      const core = new THREE.Mesh(track(new THREE.ConeGeometry(0.18, 1.0, 8).rotateX(Math.PI / 2).translate(0, 0, 0.5)), abCoreMat);
      core.position.set(px, py, pz + 2.15);
      root.add(pylon, pod, ring, fan, noz, cone, core);
      afterburnerCones.push(cone);
      afterburnerCores.push(core);
    }
  } else if (unitType === 'AV8B') {
    const nozCoords: Array<[number, number, number]> = [
      [-0.82, -0.1, -0.85],
      [0.82, -0.1, -0.85],
      [-0.82, -0.1, 1.55],
      [0.82, -0.1, 1.55],
    ];
    for (const [nx, ny, nz] of nozCoords) {
      const piv = new THREE.Group();
      piv.position.set(nx, ny, nz);
      const noz = createFeatheredNozzleGroup(0.25, 0.72, track, darkMetalMat, titaniumMat);
      const cone = new THREE.Mesh(track(new THREE.ConeGeometry(0.22, 1.45, 10).rotateX(Math.PI / 2).translate(0, 0, 0.72)), abMat);
      cone.position.z = 0.25;
      const core = new THREE.Mesh(track(new THREE.ConeGeometry(0.11, 0.9, 8).rotateX(Math.PI / 2).translate(0, 0, 0.45)), abCoreMat);
      core.position.z = 0.25;
      piv.add(noz, cone, core);
      root.add(piv);
      nozzlePivots.push(piv);
      afterburnerCones.push(cone);
      afterburnerCores.push(core);
    }
  } else {
    const engineX = isTwinEngine
      ? [
          -(unitType === 'F14' ? 1.05 : isFlankerFamily ? 0.95 : 0.58),
          unitType === 'F14' ? 1.05 : isFlankerFamily ? 0.95 : 0.58,
        ]
      : [0];
    for (const ex of engineX) {
      const noz = createFeatheredNozzleGroup(0.42 * scaleFactor, 1.15, track, darkMetalMat, titaniumMat);
      noz.position.set(ex, 0.02, fuseLen * 0.47);
      const cone = new THREE.Mesh(
        track(new THREE.ConeGeometry(0.37 * scaleFactor, 3.1, 14).rotateX(Math.PI / 2).translate(0, 0, 1.55)),
        abMat,
      );
      cone.position.set(ex, 0.02, fuseLen * 0.47 + 0.5);
      const core = new THREE.Mesh(
        track(new THREE.ConeGeometry(0.2 * scaleFactor, 1.8, 10).rotateX(Math.PI / 2).translate(0, 0, 0.9)),
        abCoreMat,
      );
      core.position.set(ex, 0.02, fuseLen * 0.47 + 0.5);
      root.add(noz, cone, core);
      afterburnerCones.push(cone);
      afterburnerCores.push(core);
    }
  }

  // 9. Landing Gear + Wheel Struts & Gear Doors (anchored flush to belly, wing-root, or nacelles)
  const gearGroup = new THREE.Group();
  const strutMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.32, metalness: 0.78 }));
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.9, metalness: 0.04 }));
  const wheelBottomY = isHeavySupport ? -2.25 : -1.7;
  const noseGearY = isHeavySupport ? -1.08 : -fuseRad * 0.62;
  const noseGearZ = isHeavySupport ? -7.2 : unitType === 'AV8B' ? -4.4 : -fuseLen * 0.33;
  const noseWheelR = isHeavySupport ? 0.3 : 0.27;
  const noseStrutLen = Math.max(0.65, -wheelBottomY + noseGearY - noseWheelR);
  const noseStrutGeo = track(new THREE.CylinderGeometry(0.065, 0.055, noseStrutLen, 8));
  const noseWheelGeo = track(new THREE.CylinderGeometry(noseWheelR, noseWheelR, 0.19, 12).rotateZ(Math.PI / 2));

  const noseGearPivot = new THREE.Group();
  noseGearPivot.position.set(0, noseGearY, noseGearZ);
  noseGearPivot.add(new THREE.Mesh(noseStrutGeo, strutMat).translateY(-noseStrutLen * 0.5));
  if (isHeavySupport) {
    for (const nx of [-0.14, 0.14]) {
      noseGearPivot.add(new THREE.Mesh(noseWheelGeo, tireMat).translateX(nx).translateY(-noseStrutLen));
    }
  } else {
    noseGearPivot.add(new THREE.Mesh(noseWheelGeo, tireMat).translateY(-noseStrutLen));
  }

  const isUnderBodyIntake =
    unitType === 'F14' || unitType === 'MIG29' || isFlankerFamily;
  const mainGearX = isHeavySupport
    ? 2.25
    : unitType === 'AV8B'
      ? 0.48
      : unitType === 'F14' || isFlankerFamily
        ? 1.26
        : 1.04;
  const mainGearY = isHeavySupport
    ? -0.06
    : unitType === 'AV8B'
      ? -0.44
      : isUnderBodyIntake
        ? -0.38
        : -0.14;
  const mainGearZ = isHeavySupport ? 1.35 : 0.95;
  const mainWheelR = isHeavySupport ? 0.35 : 0.3;
  const mainStrutLen = Math.max(0.65, -wheelBottomY + mainGearY - mainWheelR);
  const mainStrutGeo = track(new THREE.CylinderGeometry(0.075, 0.065, mainStrutLen, 8));
  const mainWheelGeo = track(new THREE.CylinderGeometry(mainWheelR, mainWheelR, 0.21, 12).rotateZ(Math.PI / 2));

  const buildMainGear = (side: -1 | 1): THREE.Group => {
    const piv = new THREE.Group();
    piv.position.set(side * mainGearX, mainGearY, mainGearZ);
    piv.add(new THREE.Mesh(mainStrutGeo, strutMat).translateY(-mainStrutLen * 0.5));
    if (isHeavySupport) {
      for (const mx of [-0.18, 0.18]) {
        for (const mz of [-0.34, 0.34]) {
          piv.add(new THREE.Mesh(mainWheelGeo, tireMat).translateX(mx).translateY(-mainStrutLen).translateZ(mz));
        }
      }
    } else {
      piv.add(new THREE.Mesh(mainWheelGeo, tireMat).translateY(-mainStrutLen));
    }
    return piv;
  };
  const leftMainGearPivot = buildMainGear(-1);
  const rightMainGearPivot = buildMainGear(1);
  gearGroup.add(noseGearPivot, leftMainGearPivot, rightMainGearPivot);

  if (unitType === 'AV8B') {
    const outStrutLen = 1.24;
    const outStrutGeo = track(new THREE.CylinderGeometry(0.04, 0.035, outStrutLen, 8));
    const outWheelGeo = track(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 10).rotateZ(Math.PI / 2));
    for (const s of [-1, 1]) {
      const outG = new THREE.Group();
      outG.position.set(s * 4.3, -0.22, 2.35);
      outG.add(
        new THREE.Mesh(outStrutGeo, strutMat).translateY(-outStrutLen * 0.5),
        new THREE.Mesh(outWheelGeo, tireMat).translateY(-outStrutLen),
      );
      gearGroup.add(outG);
    }
  }
  root.add(gearGroup);

  // 10. Underwing Missiles + Dedicated Underwing / Belly Bomb Racks (Swiveling Pylons on Tornado!)
  const ordnanceMeshes: THREE.Group[] = [];
  const bombMeshes: THREE.Group[] = [];
  if (!isHeavySupport) {
    if (unitType === 'TORNADO' && leftWingPivot && rightWingPivot) {
      // Tornado underwing AIM-9 / Storm Shadow stations ride on counter-rotating wing pylons
      const mInner: Array<{ side: -1 | 1; pos: [number, number, number]; long: boolean }> = [
        { side: -1, pos: [-1.45, -0.3, 0.35], long: false },
        { side: 1, pos: [1.45, -0.3, 0.35], long: false },
        { side: -1, pos: [-2.6, -0.32, 0.72], long: true },
        { side: 1, pos: [2.6, -0.32, 0.72], long: true },
      ];
      for (const mc of mInner) {
        const pylonGrp = new THREE.Group();
        pylonGrp.position.set(...mc.pos);
        const pylonStub = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.24, 0.85)), darkMetalMat);
        pylonStub.position.set(0, 0.14, 0);
        const m = createDetailedMissileMesh(mc.long, team, track);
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
      // 2 belly Sparrow/AIM-9 missiles on fuselage tunnel
      for (const bx of [-0.48, 0.48]) {
        const m = createDetailedMissileMesh(true, team, track);
        m.position.set(bx, -0.58, 0.45);
        root.add(m);
        ordnanceMeshes.push(m);
      }
      // Belly tandem Storm Shadow / Paveway + 2 swiveling outer wing pylon bombs
      for (const [bx, by, bz] of [
        [-0.42, -0.68, 0.1],
        [0.42, -0.68, 0.1],
      ] as Array<[number, number, number]>) {
        const b = createDetailedBombMesh('AGM', team, track);
        b.position.set(bx, by, bz);
        root.add(b);
        bombMeshes.push(b);
      }
      for (const bp of [
        { side: -1 as const, pos: [-1.95, -0.44, 0.48] as [number, number, number] },
        { side: 1 as const, pos: [1.95, -0.44, 0.48] as [number, number, number] },
        { side: -1 as const, pos: [-3.15, -0.44, 0.92] as [number, number, number] },
        { side: 1 as const, pos: [3.15, -0.44, 0.92] as [number, number, number] },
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
    } else {
      const missileCoords: Array<{ pos: [number, number, number]; long: boolean }> =
        unitType === 'F14'
          ? [
              // Fixed F-14 wing-glove shoulder rails + belly tunnel Phoenix/Sparrow stations
              { pos: [-1.45, -0.18, -0.15], long: false },
              { pos: [1.45, -0.18, -0.15], long: false },
              { pos: [-1.35, -0.32, 0.75], long: true },
              { pos: [1.35, -0.32, 0.75], long: true },
              { pos: [-0.55, -0.58, 0.6], long: true },
              { pos: [0.55, -0.58, 0.6], long: true },
            ]
          : unitType === 'FA18E'
            ? [
                { pos: [-wingSpan - 0.05, 0.0, 1.0], long: false },
                { pos: [wingSpan + 0.05, 0.0, 1.0], long: false },
                { pos: [-2.45, -0.32, 0.55], long: true },
                { pos: [2.45, -0.32, 0.55], long: true },
                { pos: [-3.65, -0.32, 0.9], long: false },
                { pos: [3.65, -0.32, 0.9], long: false },
              ]
            : [
                { pos: [-wingSpan - 0.04, unitType === 'AV8B' ? -0.15 : 0.0, 2.75], long: false },
                { pos: [wingSpan + 0.04, unitType === 'AV8B' ? -0.15 : 0.0, 2.75], long: false },
                { pos: [-2.15, -0.34, 0.75], long: true },
                { pos: [2.15, -0.34, 0.75], long: true },
                { pos: [-3.2, -0.34, 1.4], long: false },
                { pos: [3.2, -0.34, 1.4], long: false },
              ];
      for (const mc of missileCoords) {
        const m = createDetailedMissileMesh(mc.long, team, track);
        m.position.set(...mc.pos);
        root.add(m);
        ordnanceMeshes.push(m);
      }

      const bombKind: 'GBU' | 'MK82' | 'AGM' =
        unitType === 'SU34' || unitType === 'FA18E' ? 'AGM' : 'GBU';
      const bombCoords: Array<[number, number, number]> =
        unitType === 'SU34'
          ? [
              [-0.42, -0.68, 0.1],
              [0.42, -0.68, 0.1],
              [-1.75, -0.44, 0.45],
              [1.75, -0.44, 0.45],
              [-2.65, -0.44, 1.05],
              [2.65, -0.44, 1.05],
            ]
          : unitType === 'F14'
            ? [
                [-0.55, -0.58, -1.0],
                [0.55, -0.58, -1.0],
                [-1.32, -0.38, -0.25],
                [1.32, -0.38, -0.25],
              ]
            : [
                [-1.8, -0.42, 0.6],
                [1.8, -0.42, 0.6],
                [-2.75, -0.42, 1.15],
                [2.75, -0.42, 1.15],
              ];
      for (const [bx, by, bz] of bombCoords) {
        const b = createDetailedBombMesh(bombKind, team, track);
        b.position.set(bx, by, bz);
        root.add(b);
        bombMeshes.push(b);
      }
    }
  }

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
      ? new THREE.Vector3(...rightNavPos).sub(rightWingPivot.position)
      : undefined,
    leftWingPylons,
    rightWingPylons,
    nozzlePivots,
    rotodome,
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
    leftWingtipLocal: new THREE.Vector3(...leftNavPos),
    rightWingtipLocal: new THREE.Vector3(...rightNavPos),
    muzzleLocal: new THREE.Vector3(0.35, -0.25, -fuseLen * 0.5 - 1.2),
    exhaustLocal: new THREE.Vector3(0, 0.02, fuseLen * 0.5 + 0.8),
    cockpitEyeLocal: new THREE.Vector3(0, cockpitY + 0.34, cockpitZ - 0.15),
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function updateModernJetRigAnimation(
  rig: ModernJetRig,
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
  vtolHover: boolean,
  wingSweep: number,
): void {
  const aileron = rollInput * 0.42;
  const elev = pitchInput * 0.42;
  rig.leftFlaperon.rotation.x = elev - aileron;
  rig.rightFlaperon.rotation.x = elev + aileron;
  rig.leftStab.rotation.x = -elev * 0.86 - aileron * 0.25;
  rig.rightStab.rotation.x = -elev * 0.86 + aileron * 0.25;
  for (const r of rig.rudders) r.rotation.y = -yawInput * 0.42;
  for (const c of rig.canards) c.rotation.x = elev * 0.55;

  if (rig.leftWingPivot && rig.rightWingPivot) {
    const s = THREE.MathUtils.clamp(wingSweep, 0, 1);
    const maxSweep = rig.unitType === 'F14' ? 0.82 : 0.72;
    const sweepAngle = s * maxSweep;
    // Left (-X) rotates +Y to sweep aft (+Z); Right (+X) rotates -Y to sweep aft (+Z)
    rig.leftWingPivot.rotation.y = sweepAngle;
    rig.rightWingPivot.rotation.y = -sweepAngle;
    // Counter-rotate underwing pylons so Tornado weapons sweep with wings while staying aligned -Z forward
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

  if (rig.nozzlePivots.length > 0) {
    const targetPitch = vtolHover ? -1.45 : -0.05;
    for (const piv of rig.nozzlePivots) {
      piv.rotation.x = THREE.MathUtils.lerp(piv.rotation.x, targetPitch, 0.16);
    }
  }

  if (rig.rotodome) {
    rig.rotodome.rotation.y = time * 1.65;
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

  const abCapable = isAfterburnerCapableUnit(rig.unitType);
  const useBurner = abCapable && afterburner;
  const flicker = 0.92 + Math.sin(time * 47) * 0.08 + Math.cos(time * 71) * 0.05;
  const thrustScale = useBurner
    ? 1.56 * flicker
    : abCapable
      ? Math.max(0.22, throttle * 0.65 * flicker)
      : Math.max(0.14, throttle * 0.42 * flicker);
  for (const cone of rig.afterburnerCones) {
    cone.visible = abCapable ? throttle > 0.14 || useBurner || vtolHover : throttle > 0.22;
    cone.scale.set(
      useBurner ? 1.06 : abCapable ? 0.72 : 0.56,
      useBurner ? 1.06 : abCapable ? 0.72 : 0.56,
      thrustScale,
    );
  }
  for (const core of rig.afterburnerCores) {
    core.visible = abCapable && (useBurner || throttle > 0.55 || vtolHover);
    core.scale.set(useBurner ? 1.0 : 0.65, useBurner ? 1.0 : 0.65, thrustScale * 0.95);
  }

  rig.pilotGroup.visible = !isCockpitView;
  rig.canopyMesh.visible = !isCockpitView;
}
