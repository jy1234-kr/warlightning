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

export type NavalAttackType = 'A6' | 'EA6B' | 'EA18G';

export function isNavalAttackType(unitType: UnitType): unitType is NavalAttackType {
  return unitType === 'A6' || unitType === 'EA6B' || unitType === 'EA18G';
}

export interface NavalAttackRig {
  unitType: NavalAttackType;
  root: THREE.Group;
  leftFlaperon: THREE.Mesh;
  rightFlaperon: THREE.Mesh;
  leftStab: THREE.Mesh;
  rightStab: THREE.Mesh;
  rudders: THREE.Mesh[];
  jammerProps: THREE.Group[];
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

function createAlq99JammingPod(
  hullMat: THREE.Material,
  darkMetalMat: THREE.Material,
  radomeMat: THREE.Material,
  track: <T extends { dispose: () => void }>(d: T) => T,
): { pod: THREE.Group; ratProp: THREE.Group } {
  const pod = new THREE.Group();
  // Iconic AN/ALQ-99 tactical jamming pod with nose RAM-air turbine (RAT) propeller
  const pylon = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.34, 1.15)), darkMetalMat);
  pylon.position.set(0, 0.34, 0.05);
  const body = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.24, 0.24, 2.75, 14).rotateX(Math.PI / 2)),
    hullMat,
  );
  const nose = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.24, 12, 10)),
    radomeMat,
  );
  nose.scale.set(1, 1, 1.85);
  nose.position.z = -1.35;
  const tail = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.24, 0.85, 12).rotateX(Math.PI / 2)),
    hullMat,
  );
  tail.position.z = 1.78;
  // Underside canoe antenna fairing
  const fairing = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.14, 1.75)), darkMetalMat);
  fairing.position.set(0, -0.22, -0.1);
  // Small ram-air turbine prop at front tip
  const ratProp = new THREE.Group();
  ratProp.position.set(0, 0, -1.82);
  const bladeGeo = track(new THREE.BoxGeometry(0.03, 0.3, 0.015));
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(bladeGeo, darkMetalMat);
    b.rotation.z = (i * Math.PI) / 2;
    ratProp.add(b);
  }
  pod.add(pylon, body, nose, tail, fairing, ratProp);
  return { pod, ratProp };
}

export function createNavalAttackModel(
  unitType: NavalAttackType,
  team: TeamId,
  isSoftwareGl: boolean,
  maxAnisotropy = 4,
): NavalAttackRig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const teamAccent = team === 'BLUE' ? 0x22a6f2 : 0xe5484d;
  const hullTex = createDetailedLiveryTexture(
    {
      baseHex:
        unitType === 'EA18G'
          ? team === 'BLUE'
            ? '#a3aeb9'
            : '#8c949e'
          : unitType === 'EA6B'
            ? team === 'BLUE'
              ? '#9da7b2'
              : '#8a9199'
            : team === 'BLUE'
              ? '#939da8'
              : '#7d868f',
      camoHex:
        unitType === 'A6'
          ? team === 'BLUE'
            ? '#6c7785'
            : '#5f6873'
          : team === 'BLUE'
            ? '#7c8896'
            : '#6f7782',
      stripeHex: team === 'BLUE' ? '#f59e0b' : '#dc2626',
      style: 'TACTICAL',
      maxAnisotropy,
    },
    track,
  );

  const hullMat = track(
    new THREE.MeshStandardMaterial({ map: hullTex, roughness: 0.48, metalness: 0.28 }),
  );
  const radomeMat = track(
    new THREE.MeshStandardMaterial({
      color: unitType === 'A6' ? 0x232933 : unitType === 'EA6B' ? 0x3b434d : 0xb8c2cc,
      roughness: 0.52,
      metalness: 0.16,
    }),
  );
  const tankMat = track(
    new THREE.MeshStandardMaterial({ color: 0xd0d7de, roughness: 0.44, metalness: 0.18 }),
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1a222c, roughness: 0.26, metalness: 0.85 }),
  );
  const titaniumMat = track(
    new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.28, metalness: 0.84 }),
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({ color: teamAccent, roughness: 0.44, metalness: 0.28 }),
  );
  const fanTex = createCompressorFanTexture(track);
  const fanMat = track(new THREE.MeshBasicMaterial({ map: fanTex }));

  const rudders: THREE.Mesh[] = [];
  const jammerProps: THREE.Group[] = [];
  const afterburnerCones: THREE.Mesh[] = [];
  const afterburnerCores: THREE.Mesh[] = [];
  const missileMeshes: THREE.Group[] = [];
  const bombMeshes: THREE.Group[] = [];

  const abMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const coreMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  let leftFlaperon: THREE.Mesh;
  let rightFlaperon: THREE.Mesh;
  let leftStab: THREE.Mesh;
  let rightStab: THREE.Mesh;
  let canopyMesh: THREE.Mesh;
  let pilotGroup: THREE.Group;
  let leftWingtipLocal = new THREE.Vector3(-6.4, 0.1, 1.5);
  let rightWingtipLocal = new THREE.Vector3(6.4, 0.1, 1.5);
  let muzzleLocal = new THREE.Vector3(0, -0.2, -6.2);
  let exhaustLocal = new THREE.Vector3(0, 0.0, 5.2);
  let cockpitEyeLocal = new THREE.Vector3(-0.32, 1.0, -3.5);
  let noseGearZ = -4.2;
  let mainGearX = 1.65;
  let mainGearY = -0.5;

  if (unitType === 'A6' || unitType === 'EA6B') {
    // === A-6E INTRUDER & EA-6B PROWLER (Distinctive Grumman Carrier Tadpole Silhouette) ===
    const isProwler = unitType === 'EA6B';
    const stretch = isProwler ? 1.45 : 0.0;
    const fuseLen = 13.8 + stretch;

    const tadpoleProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.36, 0.48),
      new THREE.Vector2(0.68, 1.25),
      new THREE.Vector2(0.92, 2.45 + stretch * 0.4),
      new THREE.Vector2(0.98, 4.9 + stretch * 0.75),
      new THREE.Vector2(0.88, 7.6 + stretch),
      new THREE.Vector2(0.62, 10.6 + stretch),
      new THREE.Vector2(0.38, 12.6 + stretch),
      new THREE.Vector2(0.18, fuseLen),
    ];
    const fuseGeo = track(new THREE.LatheGeometry(tadpoleProfile, 22));
    fuseGeo.rotateX(Math.PI / 2);
    fuseGeo.translate(0, 0.06, -6.8 - stretch);
    fuseGeo.scale(1.06, 0.94, 1.0);
    fuseGeo.computeVertexNormals();
    const fuse = new THREE.Mesh(fuseGeo, hullMat);
    fuse.castShadow = !isSoftwareGl;
    fuse.receiveShadow = true;
    root.add(fuse);

    // Classic bulbous blunt Grumman radome
    const radomeGeo = track(new THREE.SphereGeometry(0.76, 18, 14));
    radomeGeo.scale(1.04, 0.88, 1.85);
    const radome = new THREE.Mesh(radomeGeo, radomeMat);
    radome.position.set(0, -0.02, -6.05 - stretch);
    root.add(radome);

    // Signature fixed bent aerial refueling probe right in front of windscreen
    const probeShaft = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.042, 0.055, 1.45, 8).rotateX(Math.PI / 2)),
      hullMat,
    );
    probeShaft.position.set(0, 0.62, -5.85 - stretch);
    probeShaft.rotation.x = 0.2;
    const probeTip = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.032, 0.042, 0.35, 8).rotateX(Math.PI / 2)),
      darkMetalMat,
    );
    probeTip.position.set(0, 0.77, -6.58 - stretch);
    root.add(probeShaft, probeTip);

    // Side-by-side cockpit (A-6E: 2-seat wide bubble; EA-6B: 4-seat dual gold-tinted canopies!)
    const cpit = addDetailedCockpitAssembly(
      {
        root,
        center: [0, 0.62, -3.65 - stretch * 0.68],
        length: isProwler ? 2.55 : 2.8,
        width: 1.38,
        height: 0.64,
        sideBySide: true,
        goldTint: isProwler,
        style: 'FRAMED',
        isSoftwareGl,
      },
      track,
    );
    canopyMesh = cpit.canopyMesh;
    pilotGroup = cpit.pilotGroup;

    if (isProwler) {
      // Rear dual-ECMO gold-tinted cockpit bubble behind forward pilot canopy
      addDetailedCockpitAssembly(
        {
          root,
          center: [0, 0.58, -1.65 - stretch * 0.32],
          length: 2.25,
          width: 1.3,
          height: 0.58,
          sideBySide: true,
          goldTint: true,
          style: 'FRAMED',
          isSoftwareGl,
        },
        track,
      );
    }

    // Twin iconic side-mounted J52 turbojet nacelles nestled under mid-wing root
    const nacGeo = track(new THREE.CylinderGeometry(0.46, 0.38, 4.95, 14).rotateX(Math.PI / 2));
    const lipGeo = track(new THREE.CylinderGeometry(0.45, 0.45, 0.16, 14).rotateX(Math.PI / 2));
    const cavityGeo = track(new THREE.CircleGeometry(0.39, 14));
    const fanGeo = track(new THREE.CircleGeometry(0.32, 12));
    const coneGeo = track(new THREE.ConeGeometry(0.28, 1.9, 10).rotateX(Math.PI / 2).translate(0, 0, 0.95));
    const coreGeo = track(new THREE.ConeGeometry(0.15, 1.1, 8).rotateX(Math.PI / 2).translate(0, 0, 0.55));
    for (const s of [-1, 1]) {
      const nac = new THREE.Mesh(nacGeo, hullMat);
      nac.position.set(s * 1.12, -0.14, 0.05);
      nac.castShadow = !isSoftwareGl;
      const lip = new THREE.Mesh(lipGeo, darkMetalMat);
      lip.position.set(s * 1.12, -0.14, -2.42);
      const cavity = new THREE.Mesh(cavityGeo, darkMetalMat);
      cavity.position.set(s * 1.12, -0.14, -2.49);
      cavity.rotation.y = Math.PI;
      const fan = new THREE.Mesh(fanGeo, fanMat);
      fan.position.set(s * 1.12, -0.14, -2.35);
      fan.rotation.y = Math.PI;
      // Downturned J52 exhaust tailpipe just behind wing trailing edge
      const noz = createFeatheredNozzleGroup(0.34, 0.95, track, darkMetalMat, titaniumMat);
      noz.position.set(s * 1.04, -0.22, 2.55);
      noz.rotation.y = s * 0.08;
      noz.rotation.x = 0.08;
      const ab = new THREE.Mesh(coneGeo, abMat);
      ab.position.set(s * 1.04, -0.22, 3.0);
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.set(s * 1.04, -0.22, 3.0);
      root.add(nac, lip, cavity, fan, noz, ab, core);
      afterburnerCones.push(ab);
      afterburnerCores.push(core);
    }

    // Mid-High Broad Moderate-Sweep Carrier Wings (25° sweep, iconic long span!)
    const wingGeo = createExtrudedAirfoil(
      [
        [1.05, 1.85],
        [7.35, -1.05],
        [7.35, -2.18],
        [1.05, -1.75],
      ],
      0.16,
      track,
      0.024,
    );
    const rWing = new THREE.Mesh(wingGeo, hullMat);
    rWing.position.set(0, 0.16, 0.25);
    rWing.castShadow = !isSoftwareGl;
    const lWing = rWing.clone();
    lWing.scale.x = -1;
    root.add(lWing, rWing);

    // Full-span flush trailing-edge flaperons
    const flapGeo = track(new THREE.BoxGeometry(4.1, 0.075, 0.52));
    leftFlaperon = new THREE.Mesh(flapGeo, hullMat);
    leftFlaperon.position.set(-4.3, 0.22, 2.15);
    leftFlaperon.rotation.y = 0.06;
    rightFlaperon = new THREE.Mesh(flapGeo, hullMat);
    rightFlaperon.position.set(4.3, 0.22, 2.15);
    rightFlaperon.rotation.y = -0.06;
    root.add(leftFlaperon, rightFlaperon);

    // Swept horizontal tailplane flanking slender rear tail cone
    const stabGeo = createExtrudedAirfoil(
      [
        [0.32, 0.72],
        [3.15, -0.62],
        [3.15, -1.35],
        [0.32, -1.05],
      ],
      0.09,
      track,
      0.018,
    );
    rightStab = new THREE.Mesh(stabGeo, hullMat);
    rightStab.position.set(0, 0.08, 5.25);
    leftStab = rightStab.clone();
    leftStab.scale.x = -1;
    root.add(leftStab, rightStab);

    // Tall Swept Vertical Tail + Swept Rudder + Iconic EA-6B Football Receiver Pod!
    const vFinGeo = createExtrudedVerticalFin(
      [
        [0.0, 0.0],
        [2.25, 0.0],
        [3.25, 2.75],
        [2.05, 2.75],
        [0.25, 0.35],
      ],
      0.11,
      track,
      0.02,
    );
    const fin = new THREE.Mesh(vFinGeo, hullMat);
    fin.position.set(0, 0.36, 3.25);
    fin.castShadow = !isSoftwareGl;
    const rudGeo = createExtrudedVerticalFin(
      [
        [0.0, 0.0],
        [0.38, 0.0],
        [1.0, 2.0],
        [0.62, 2.0],
      ],
      0.08,
      track,
      0.014,
    );
    const rud = new THREE.Mesh(rudGeo, accentMat);
    rud.position.set(0, 0.65, 5.45);
    root.add(fin, rud);
    rudders.push(rud);

    if (isProwler) {
      // Unmistakable EA-6B vertical-tail football-shaped ALQ-99 receiver pod!
      const football = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.28, 16, 12)),
        hullMat,
      );
      football.scale.set(0.88, 0.9, 3.45);
      football.position.set(0, 3.12, 5.9);
      const fbCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.25, 12, 10)), radomeMat);
      fbCap.scale.set(0.88, 0.88, 1.5);
      fbCap.position.set(0, 3.12, 4.98);
      root.add(football, fbCap);
    } else {
      // A-6E compact tail-tip radar warning pod
      const tipPod = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.18, 0.95)), darkMetalMat);
      tipPod.position.set(0, 3.08, 5.95);
      root.add(tipPod);
    }

    // Ordnance & Electronic Warfare Pods
    if (isProwler) {
      // 3 prominent AN/ALQ-99 jamming pods (centerline + inboard wings) with spinning RAT props
      for (const [px, py, pz] of [
        [0, -0.82, 0.45],
        [-2.55, -0.34, 0.85],
        [2.55, -0.34, 0.85],
      ] as Array<[number, number, number]>) {
        const { pod, ratProp } = createAlq99JammingPod(tankMat, darkMetalMat, radomeMat, track);
        pod.position.set(px, py, pz);
        root.add(pod);
        jammerProps.push(ratProp);
      }
      // Outboard AGM-88 HARM anti-radiation missiles
      for (const mx of [-4.15, 4.15, -5.35, 5.35]) {
        const m = createDetailedMissileMesh(true, team, track);
        m.position.set(mx, -0.26, 1.15);
        root.add(m);
        missileMeshes.push(m);
      }
      for (const bx of [-3.35, 3.35]) {
        const b = createDetailedBombMesh('AGM', team, track);
        b.position.set(bx, -0.36, 0.98);
        root.add(b);
        bombMeshes.push(b);
      }
    } else {
      // A-6E Intruder massive strike bomb load across 5 pylons!
      for (const [bx, by, bz] of [
        [0, -0.82, 0.45],
        [-2.35, -0.36, 0.72],
        [2.35, -0.36, 0.72],
        [-3.55, -0.36, 1.18],
        [3.55, -0.36, 1.18],
        [-4.75, -0.36, 1.56],
        [4.75, -0.36, 1.56],
        [-5.75, -0.34, 1.85],
      ] as Array<[number, number, number]>) {
        const b = createDetailedBombMesh(Math.abs(bx) > 4 ? 'MK82' : 'GBU', team, track);
        b.position.set(bx, by, bz);
        root.add(b);
        bombMeshes.push(b);
      }
      for (const mx of [-5.85, 5.85]) {
        const m = createDetailedMissileMesh(false, team, track);
        m.position.set(mx, -0.24, 1.85);
        root.add(m);
        missileMeshes.push(m);
      }
    }

    leftWingtipLocal = new THREE.Vector3(-7.35, 0.24, 1.85);
    rightWingtipLocal = new THREE.Vector3(7.35, 0.24, 1.85);
    muzzleLocal = new THREE.Vector3(0, -0.3, -6.2 - stretch);
    exhaustLocal = new THREE.Vector3(0, -0.22, 3.2);
    cockpitEyeLocal = new THREE.Vector3(-0.34, 1.06, -3.7 - stretch * 0.68);
    noseGearZ = -4.2 - stretch * 0.65;
    mainGearX = 1.85;
    mainGearY = 0.12;
  } else {
    // === EA-18G GROWLER (Two-Seat Super Hornet Electronic Attack Aircraft) ===
    // 1. Sleek Continuous Super Hornet Fuselage
    const fuseProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.16, 0.5),
      new THREE.Vector2(0.32, 1.3),
      new THREE.Vector2(0.5, 2.55),
      new THREE.Vector2(0.68, 4.15),
      new THREE.Vector2(0.76, 5.85),
      new THREE.Vector2(0.86, 8.6),
      new THREE.Vector2(0.92, 11.4),
      new THREE.Vector2(0.76, 13.5),
      new THREE.Vector2(0.52, 14.6),
    ];
    const fuseGeo = track(new THREE.LatheGeometry(fuseProfile, 24));
    fuseGeo.rotateX(Math.PI / 2);
    fuseGeo.translate(0, 0.06, -8.85);
    fuseGeo.scale(1.12, 0.82, 1.0);
    fuseGeo.computeVertexNormals();
    const fuse = new THREE.Mesh(fuseGeo, hullMat);
    fuse.castShadow = !isSoftwareGl;
    fuse.receiveShadow = true;
    root.add(fuse);

    const radomeCap = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.3, 1.28, 20).rotateX(-Math.PI / 2)),
      radomeMat,
    );
    radomeCap.scale.set(1.1, 0.82, 1.0);
    radomeCap.position.set(0, 0.06, -8.28);
    // Twin IFF bird-slicers ahead of tandem canopy
    for (let i = -1; i <= 1; i += 0.66) {
      const iff = new THREE.Mesh(track(new THREE.BoxGeometry(0.025, 0.13, 0.15)), darkMetalMat);
      iff.position.set(i * 0.16, 0.48, -6.15);
      root.add(iff);
    }
    root.add(radomeCap);

    // Smooth tapering dorsal spine aft of tandem canopy
    const spineGeo = createExtrudedAirfoil(
      [
        [0.0, 2.35],
        [0.42, 1.95],
        [0.58, -0.55],
        [0.46, -3.5],
        [0.0, -4.35],
      ],
      0.26,
      track,
      0.05,
    );
    const rSpine = new THREE.Mesh(spineGeo, hullMat);
    rSpine.position.set(0, 0.28, 0.1);
    const lSpine = rSpine.clone();
    lSpine.scale.x = -1;
    root.add(rSpine, lSpine);

    // Oversized Wide Super Hornet LEX strakes with EW vents
    const lexGeo = createExtrudedAirfoil(
      [
        [0.42, 5.65],
        [0.75, 4.1],
        [1.22, 2.45],
        [1.76, 0.85],
        [1.82, -0.95],
        [0.62, -0.95],
      ],
      0.11,
      track,
      0.022,
    );
    const rLex = new THREE.Mesh(lexGeo, hullMat);
    rLex.position.set(0, 0.14, 0.18);
    const lLex = rLex.clone();
    lLex.scale.x = -1;
    root.add(lLex, rLex);

    // Iconic Angular Rectangular Super Hornet Intakes + Continuous Engine Tunnels
    const nacGeo = track(new THREE.BoxGeometry(0.86, 0.72, 7.6));
    const lipGeo = track(new THREE.BoxGeometry(0.82, 0.64, 0.2));
    const fanGeo = track(new THREE.CircleGeometry(0.28, 14));
    const coneGeo = track(new THREE.ConeGeometry(0.39, 3.3, 12).rotateX(Math.PI / 2).translate(0, 0, 1.65));
    const coreGeo = track(new THREE.ConeGeometry(0.22, 1.85, 10).rotateX(Math.PI / 2).translate(0, 0, 0.92));

    for (const s of [-1, 1]) {
      const nac = new THREE.Mesh(nacGeo, hullMat);
      nac.position.set(s * 0.84, -0.1, 1.78);
      nac.rotation.z = s * 0.2;
      nac.rotation.y = s * 0.055;
      nac.castShadow = !isSoftwareGl;
      const lip = new THREE.Mesh(lipGeo, darkMetalMat);
      lip.position.set(s * 1.04, -0.1, -2.02);
      lip.rotation.z = s * 0.2;
      lip.rotation.y = s * -0.14;
      const fan = new THREE.Mesh(fanGeo, fanMat);
      fan.position.set(s * 1.02, -0.1, -1.85);
      fan.rotation.y = Math.PI;
      // Closely-coupled F414 exhaust nozzles
      const noz = createFeatheredNozzleGroup(0.41, 0.98, track, darkMetalMat, titaniumMat);
      noz.position.set(s * 0.48, 0.04, 5.95);
      const ab = new THREE.Mesh(coneGeo, abMat);
      ab.position.set(s * 0.48, 0.04, 6.4);
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.set(s * 0.48, 0.04, 6.4);
      root.add(nac, lip, fan, noz, ab, core);
      afterburnerCones.push(ab);
      afterburnerCores.push(core);
    }

    // Two-Seat Tandem Framed Canopy (distinctive Growler / F-18F cockpit!)
    const cpit = addDetailedCockpitAssembly(
      {
        root,
        center: [0, 0.48, -3.75],
        length: 3.75,
        width: 0.86,
        height: 0.58,
        tandem: true,
        goldTint: true,
        style: 'FRAMED',
        isSoftwareGl,
      },
      track,
    );
    canopyMesh = cpit.canopyMesh;
    pilotGroup = cpit.pilotGroup;

    // Larger Super Hornet Trapezoidal Wings + Iconic AN/ALQ-218 Wingtip EW Pods!
    const wingGeo = createExtrudedAirfoil(
      [
        [1.15, 1.55],
        [6.35, -0.32],
        [6.35, -1.55],
        [1.15, -1.55],
      ],
      0.12,
      track,
      0.022,
    );
    const rWing = new THREE.Mesh(wingGeo, hullMat);
    rWing.position.set(0, 0.06, 0.9);
    rWing.castShadow = !isSoftwareGl;
    const lWing = rWing.clone();
    lWing.scale.x = -1;
    root.add(lWing, rWing);

    // Signature AN/ALQ-218 Tactical Jamming Receiver Pods at wingtips (replaces AIM-9 rails!)
    const alq218Geo = track(new THREE.CylinderGeometry(0.15, 0.15, 2.25, 12).rotateX(Math.PI / 2));
    const alqCapGeo = track(new THREE.SphereGeometry(0.15, 10, 8));
    for (const s of [-1, 1]) {
      const tipPod = new THREE.Group();
      tipPod.position.set(s * 6.45, 0.1, 1.82);
      const body = new THREE.Mesh(alq218Geo, hullMat);
      const nose = new THREE.Mesh(alqCapGeo, radomeMat);
      nose.scale.set(1, 1, 1.9);
      nose.position.z = -1.12;
      const tail = new THREE.Mesh(alqCapGeo, darkMetalMat);
      tail.scale.set(1, 1, 1.5);
      tail.position.z = 1.12;
      tipPod.add(body, nose, tail);
      root.add(tipPod);
    }

    const flapGeo = track(new THREE.BoxGeometry(2.95, 0.07, 0.5));
    leftFlaperon = new THREE.Mesh(flapGeo, hullMat);
    leftFlaperon.position.set(-3.55, 0.09, 2.6);
    rightFlaperon = new THREE.Mesh(flapGeo, hullMat);
    rightFlaperon.position.set(3.55, 0.09, 2.6);
    root.add(leftFlaperon, rightFlaperon);

    // Horizontal Stabilators
    const stabGeo = createExtrudedAirfoil(
      [
        [0.88, 0.78],
        [3.35, -0.5],
        [3.35, -1.35],
        [0.88, -1.05],
      ],
      0.08,
      track,
      0.018,
    );
    rightStab = new THREE.Mesh(stabGeo, hullMat);
    rightStab.position.set(0, 0.02, 5.38);
    leftStab = rightStab.clone();
    leftStab.scale.x = -1;
    root.add(leftStab, rightStab);

    // Twin Outward-Canted (20°) Super Hornet Vertical Tails with Swept Rudders
    const vtailGeo = createExtrudedVerticalFin(
      [
        [0.0, 0.0],
        [1.92, 0.0],
        [2.78, 2.45],
        [1.76, 2.45],
        [0.28, 0.34],
      ],
      0.095,
      track,
      0.02,
    );
    const rudderGeo = createExtrudedVerticalFin(
      [
        [0.0, 0.0],
        [0.36, 0.0],
        [0.92, 1.56],
        [0.54, 1.56],
      ],
      0.074,
      track,
      0.012,
    );
    for (const s of [-1, 1]) {
      const fg = new THREE.Group();
      fg.position.set(s * 0.84, 0.32, 2.95);
      fg.rotation.z = -s * 0.36;
      const fin = new THREE.Mesh(vtailGeo, hullMat);
      fin.castShadow = !isSoftwareGl;
      const band = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.2, 1.0)), accentMat);
      band.position.set(0, 2.36, 2.24);
      const rud = new THREE.Mesh(rudderGeo, darkMetalMat);
      rud.position.set(0, 0.32, 2.02);
      fg.add(fin, band, rud);
      root.add(fg);
      rudders.push(rud);
    }

    // Centerline + Mid-Wing AN/ALQ-99 Tactical Jamming Pods + Drop Tanks + HARMs & AMRAAMs
    for (const [px, py, pz] of [
      [0, -0.78, 0.65],
      [-2.15, -0.4, 0.92],
      [2.15, -0.4, 0.92],
    ] as Array<[number, number, number]>) {
      const { pod, ratProp } = createAlq99JammingPod(tankMat, darkMetalMat, radomeMat, track);
      pod.position.set(px, py, pz);
      root.add(pod);
      jammerProps.push(ratProp);
    }

    // Twin Cheek AIM-120 AMRAAMs + Outboard AGM-88 HARM missiles
    for (const [mx, my, mz] of [
      [-1.12, -0.52, 1.35],
      [1.12, -0.52, 1.35],
      [-4.68, -0.28, 1.62],
      [4.68, -0.28, 1.62],
    ] as Array<[number, number, number]>) {
      const m = createDetailedMissileMesh(true, team, track);
      m.position.set(mx, my, mz);
      root.add(m);
      missileMeshes.push(m);
    }
    for (const [bx, by, bz] of [
      [-3.45, -0.34, 1.35],
      [3.45, -0.34, 1.35],
    ] as Array<[number, number, number]>) {
      const b = createDetailedBombMesh('AGM', team, track);
      b.position.set(bx, by, bz);
      root.add(b);
      bombMeshes.push(b);
    }

    leftWingtipLocal = new THREE.Vector3(-6.45, 0.1, 1.82);
    rightWingtipLocal = new THREE.Vector3(6.45, 0.1, 1.82);
    muzzleLocal = new THREE.Vector3(0, 0.34, -7.2);
    exhaustLocal = new THREE.Vector3(0, 0.04, 6.5);
    cockpitEyeLocal = new THREE.Vector3(0, 0.92, -4.35);
    noseGearZ = -4.85;
    mainGearX = 1.45;
    mainGearY = 0.02;
  }

  addWingtipNavLights(
    root,
    leftWingtipLocal.toArray() as [number, number, number],
    rightWingtipLocal.toArray() as [number, number, number],
    track,
    0.072,
  );

  // Retractable Naval Carrier Tricycle Landing Gear
  const gearGroup = new THREE.Group();
  const strutMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.72 }));
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x161a1f, roughness: 0.86 }));

  const noseGearY = unitType === 'EA18G' ? -0.36 : -0.5;
  const wheelBottomTarget = -1.78;
  const noseStrutLen = Math.max(0.75, -wheelBottomTarget + noseGearY - 0.24);
  const mainStrutLen = Math.max(0.75, -wheelBottomTarget + mainGearY - 0.34);

  const noseGearPivot = new THREE.Group();
  noseGearPivot.position.set(0, noseGearY, noseGearZ);
  const noseStrut = new THREE.Mesh(track(new THREE.CylinderGeometry(0.065, 0.055, noseStrutLen, 8)), strutMat);
  noseStrut.position.y = -noseStrutLen * 0.5;
  const nw1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 12).rotateZ(Math.PI / 2)), tireMat);
  nw1.position.set(-0.1, -noseStrutLen, 0);
  const nw2 = nw1.clone();
  nw2.position.x = 0.1;
  noseGearPivot.add(noseStrut, nw1, nw2);

  const leftMainGearPivot = new THREE.Group();
  leftMainGearPivot.position.set(-mainGearX, mainGearY, 1.05);
  const lmStrut = new THREE.Mesh(track(new THREE.CylinderGeometry(0.085, 0.075, mainStrutLen, 8)), strutMat);
  lmStrut.position.y = -mainStrutLen * 0.5;
  const lmWheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 14).rotateZ(Math.PI / 2)), tireMat);
  lmWheel.position.set(-0.08, -mainStrutLen, 0);
  leftMainGearPivot.add(lmStrut, lmWheel);

  const rightMainGearPivot = new THREE.Group();
  rightMainGearPivot.position.set(mainGearX, mainGearY, 1.05);
  const rmStrut = lmStrut.clone();
  const rmWheel = lmWheel.clone();
  rmWheel.position.x = 0.08;
  rightMainGearPivot.add(rmStrut, rmWheel);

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
    jammerProps,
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

export function updateNavalAttackRigAnimation(
  rig: NavalAttackRig,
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
  const aileron = rollInput * 0.4;
  const elev = pitchInput * 0.38;
  rig.leftFlaperon.rotation.x = elev - aileron;
  rig.rightFlaperon.rotation.x = elev + aileron;
  rig.leftStab.rotation.x = -elev * 0.85 - aileron * 0.22;
  rig.rightStab.rotation.x = -elev * 0.85 + aileron * 0.22;
  for (const r of rig.rudders) r.rotation.y = -yawInput * 0.4;

  // Spin ram-air turbine propellers on AN/ALQ-99 EW jamming pods
  const ratSpeed = 14 + throttle * 28;
  for (const p of rig.jammerProps) {
    p.rotation.z = time * ratSpeed;
  }

  const g = THREE.MathUtils.clamp(gearAmount, 0, 1);
  const retract = 1 - g;
  rig.gearGroup.visible = g > 0.03;
  if (rig.gearGroup.visible) {
    const tuckScale = THREE.MathUtils.clamp(g * 1.45, 0.22, 1);
    rig.noseGearPivot.rotation.x = -retract * 1.48;
    rig.noseGearPivot.scale.setScalar(tuckScale);
    rig.leftMainGearPivot.rotation.z = retract * 1.4;
    rig.leftMainGearPivot.scale.setScalar(tuckScale);
    rig.rightMainGearPivot.rotation.z = -retract * 1.4;
    rig.rightMainGearPivot.scale.setScalar(tuckScale);
  }

  for (let i = 0; i < rig.missileMeshes.length; i++) {
    rig.missileMeshes[i].visible = i < missilesRemaining;
  }
  for (let i = 0; i < rig.bombMeshes.length; i++) {
    rig.bombMeshes[i].visible = i < bombsRemaining;
  }

  const isJetBurner = rig.unitType === 'EA18G' && afterburner;
  const flicker = 0.92 + Math.sin(time * 47) * 0.08 + Math.cos(time * 73) * 0.05;
  const thrustScale = isJetBurner ? 1.45 * flicker : Math.max(0.18, throttle * 0.52 * flicker);
  for (const cone of rig.afterburnerCones) {
    cone.visible = isJetBurner || (rig.unitType === 'EA18G' && throttle > 0.28);
    cone.scale.set(isJetBurner ? 1.0 : 0.65, isJetBurner ? 1.0 : 0.65, thrustScale);
  }
  for (const core of rig.afterburnerCores) {
    core.visible = isJetBurner;
    core.scale.set(0.95, 0.95, thrustScale * 0.92);
  }

  rig.pilotGroup.visible = !isCockpitView;
  rig.canopyMesh.visible = !isCockpitView;
}
