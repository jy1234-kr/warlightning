import * as THREE from 'three';
import type { TeamId, UnitType } from '../shared/protocol';
import {
  createFalconModel,
  updateFalconRigAnimation,
  type FalconRig,
  type FalconTextures,
} from './falconModel';
import { createA10Model, updateA10RigAnimation, type A10Rig, type A10Textures } from './a10Model';
import { createSu27Model, updateSu27RigAnimation, type Su27Rig } from './su27Model';
import { createMig31Model, updateMig31RigAnimation, type Mig31Rig } from './mig31Model';
import { createB52Model, updateB52RigAnimation, type B52Rig } from './b52Model';
import { createFa18Model, updateFa18RigAnimation, type Fa18Rig } from './fa18Model';
import { createF15cModel, updateF15cRigAnimation, type F15cRig } from './f15cModel';
import { createRafaleModel, updateRafaleRigAnimation, type RafaleRig } from './rafaleModel';
import { createTyphoonModel, updateTyphoonRigAnimation, type TyphoonRig } from './typhoonModel';
import { createKf21Model, updateKf21RigAnimation, type Kf21Rig } from './kf21Model';
import { createF14Model, updateF14RigAnimation, type F14Rig } from './f14Model';
import {
  createModernJetModel,
  isNewAircraftType,
  updateModernJetRigAnimation,
  type ModernJetRig,
} from './modernJetsModel';
import {
  createStealthStrikeModel,
  isStealthStrikeType,
  updateStealthStrikeRigAnimation,
  type StealthStrikeRig,
} from './stealthAndStrikeModels';
import {
  createExpandedAircraftModel,
  isExpandedAircraftType,
  updateExpandedAircraftRigAnimation,
  type ExpandedAircraftRig,
} from './expandedAircraftModels';
import {
  createNavalAttackModel,
  isNavalAttackType,
  updateNavalAttackRigAnimation,
  type NavalAttackRig,
} from './navalAttackModels';
import {
  createNewFleetModel,
  isNewFleetType,
  updateNewFleetRigAnimation,
  type NewFleetRig,
} from './newFleetModels';

export interface UnifiedAirRig {
  unitType: UnitType;
  root: THREE.Group;
  lod: THREE.LOD;
  highDetailGroup: THREE.Group;
  leftWingtipLocal: THREE.Vector3;
  rightWingtipLocal: THREE.Vector3;
  muzzleLocal: THREE.Vector3;
  exhaustLocal: THREE.Vector3;
  cockpitEyeLocal: THREE.Vector3;
  chaseDistance: number;
  chaseHeight: number;
  update: (params: {
    throttle: number;
    afterburner: boolean;
    pitchInput: number;
    rollInput: number;
    yawInput: number;
    missilesRemaining: number;
    bombsRemaining: number;
    firingCannon: boolean;
    time: number;
    isCockpitView: boolean;
    gearAmount: number;
    vtolHover: boolean;
    wingSweep: number;
    airbrake?: boolean;
  }) => void;
  dispose: () => void;
}

let fallbackTexCache: THREE.Texture | null = null;
function getFallbackTexture(): THREE.Texture {
  if (fallbackTexCache) return fallbackTexCache;
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#7e8894';
  ctx.fillRect(0, 0, 16, 16);
  fallbackTexCache = new THREE.CanvasTexture(c);
  fallbackTexCache.colorSpace = THREE.SRGBColorSpace;
  return fallbackTexCache;
}

function getSafeFalconTextures(tex: FalconTextures | null): FalconTextures {
  if (tex) return tex;
  const f = getFallbackTexture();
  return {
    hullMap: f,
    hullNormal: f,
    cockpitGlassMap: f,
    ejectSeatMap: f,
    pilotMap: f,
  };
}

function getSafeA10Textures(tex: A10Textures | null): A10Textures {
  if (tex) return tex;
  const f = getFallbackTexture();
  return {
    fuseMap: f,
    cpitMap: f,
    glassMap: f,
    gearMap: f,
  };
}

function createLowDetailProxy(unitType: UnitType, team: TeamId): { group: THREE.Group; dispose: () => void } {
  const group = new THREE.Group();
  const isHeavy =
    unitType === 'B52' ||
    unitType === 'E3' ||
    unitType === 'KC135' ||
    unitType === 'B2' ||
    unitType === 'B21' ||
    unitType === 'B1B' ||
    unitType === 'B36' ||
    unitType === 'TU160' ||
    unitType === 'AC130' ||
    unitType === 'C17' ||
    unitType === 'C130';
  const isDelta =
    unitType === 'RAFALE' ||
    unitType === 'TYPHOON' ||
    unitType === 'M2000' ||
    unitType === 'GRIPEN' ||
    unitType === 'F117' ||
    unitType === 'B2' ||
    unitType === 'B21' ||
    unitType === 'J20' ||
    unitType === 'MIG21' ||
    unitType === 'SR71';
  const isStealth = unitType === 'F22' || unitType === 'SU57' || unitType === 'F35' || unitType === 'J20';
  const isWideAttack = unitType === 'A6' || unitType === 'EA6B' || unitType === 'EA18G' || unitType === 'SU25';
  const span = isHeavy ? 15.5 : isStealth ? 6.8 : isWideAttack ? 6.8 : 5.8;
  const len = isHeavy ? 21 : isStealth ? 15.2 : 13.5;
  const color =
    unitType === 'F117' || unitType === 'B2' || unitType === 'SR71'
      ? 0x1e242d
      : unitType === 'TU160' || unitType === 'B36' || unitType === 'P51'
        ? 0xe2e8f0
        : unitType === 'B21'
          ? 0xcbd5e1
          : team === 'BLUE'
            ? 0x5c84b0
            : 0x9b545a;
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.35 });

  const bodyGeo = new THREE.CylinderGeometry(isHeavy ? 0.9 : 0.42, isHeavy ? 1.1 : 0.62, len, 8).rotateX(Math.PI / 2);
  const noseGeo = new THREE.ConeGeometry(isHeavy ? 0.9 : 0.42, isHeavy ? 2.6 : 2.4, 8).rotateX(-Math.PI / 2);
  const nose = new THREE.Mesh(noseGeo, mat);
  nose.position.z = -len * 0.5 - (isHeavy ? 1.3 : 1.2);

  const wingShape = new THREE.Shape();
  if (unitType === 'F117' || unitType === 'B2') {
    wingShape.moveTo(0.0, 6.2);
    wingShape.lineTo(unitType === 'B2' ? 12.5 : 6.4, -2.8);
    wingShape.lineTo(unitType === 'B2' ? 12.5 : 6.4, -3.8);
    wingShape.lineTo(0.0, -4.0);
  } else if (isDelta) {
    wingShape.moveTo(0.4, 2.2);
    wingShape.lineTo(span * 0.85, -2.5);
    wingShape.lineTo(span * 0.85, -3.4);
    wingShape.lineTo(0.4, -3.2);
  } else {
    wingShape.moveTo(0.4, 1.8);
    wingShape.lineTo(span, isHeavy ? -4.8 : -2.6);
    wingShape.lineTo(span, isHeavy ? -6.2 : -3.6);
    wingShape.lineTo(0.4, -2.2);
  }
  wingShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: isHeavy ? 0.22 : 0.12, bevelEnabled: false });
  wingGeo.rotateX(-Math.PI / 2);

  const rw = new THREE.Mesh(wingGeo, mat);
  const lw = rw.clone();
  lw.scale.x = -1;

  const tailGeo = new THREE.BoxGeometry(0.14, isHeavy ? 4.0 : 2.1, isHeavy ? 2.8 : 1.8);
  const tail = new THREE.Mesh(tailGeo, mat);
  tail.position.set(0, isHeavy ? 2.0 : 1.1, len * 0.38);

  group.add(new THREE.Mesh(bodyGeo, mat), nose, rw, lw, tail);
  return {
    group,
    dispose: () => {
      mat.dispose();
      bodyGeo.dispose();
      noseGeo.dispose();
      wingGeo.dispose();
      tailGeo.dispose();
    },
  };
}

export function createUnifiedAircraftRig(
  unitType: UnitType,
  team: TeamId,
  isSoftwareGl: boolean,
  maxAnisotropy: number,
  falconTex: FalconTextures | null,
  a10Tex: A10Textures | null,
  enableLod = true,
  isLocal = false,
): UnifiedAirRig {
  const root = new THREE.Group();
  const lod = new THREE.LOD();
  const proxy = createLowDetailProxy(unitType, team);

  let highDetailGroup: THREE.Group;
  let leftWingtipLocal = new THREE.Vector3(-4.8, 0, 2.2);
  let rightWingtipLocal = new THREE.Vector3(4.8, 0, 2.2);
  let muzzleLocal = new THREE.Vector3(0.4, -0.2, -6.2);
  let exhaustLocal = new THREE.Vector3(0, 0, 6.8);
  let cockpitEyeLocal = new THREE.Vector3(0, 1.08, -4.1);
  let chaseDistance = 22;
  let chaseHeight = 5.5;
  let updateFn: UnifiedAirRig['update'];
  let innerDispose: () => void;

  if (isNewFleetType(unitType)) {
    const rig: NewFleetRig = createNewFleetModel(unitType, team, isSoftwareGl, maxAnisotropy);
    highDetailGroup = rig.root;
    leftWingtipLocal = rig.leftWingtipLocal;
    rightWingtipLocal = rig.rightWingtipLocal;
    muzzleLocal = rig.muzzleLocal;
    exhaustLocal = rig.exhaustLocal;
    cockpitEyeLocal = rig.cockpitEyeLocal;
    chaseDistance = rig.chaseDistance;
    chaseHeight = rig.chaseHeight;
    updateFn = (p) =>
      updateNewFleetRigAnimation(
        rig,
        p.throttle,
        p.afterburner,
        p.missilesRemaining,
        p.bombsRemaining,
        p.time,
        p.isCockpitView,
        p.gearAmount,
        p.vtolHover,
      );
    innerDispose = rig.dispose;
  } else if (isStealthStrikeType(unitType)) {
    const rig: StealthStrikeRig = createStealthStrikeModel(unitType, team, isSoftwareGl, maxAnisotropy);
    highDetailGroup = rig.root;
    leftWingtipLocal = rig.leftWingtipLocal;
    rightWingtipLocal = rig.rightWingtipLocal;
    muzzleLocal = rig.muzzleLocal;
    exhaustLocal = rig.exhaustLocal;
    cockpitEyeLocal = rig.cockpitEyeLocal;
    if (unitType === 'SU57' || unitType === 'SU24') {
      chaseDistance = 24;
      chaseHeight = 6.0;
    } else if (unitType === 'F22') {
      chaseDistance = 23;
      chaseHeight = 5.8;
    }
    updateFn = (p) =>
      updateStealthStrikeRigAnimation(
        rig,
        p.throttle,
        p.afterburner,
        p.pitchInput,
        p.rollInput,
        p.yawInput,
        p.missilesRemaining,
        p.bombsRemaining,
        p.time,
        p.isCockpitView,
        p.gearAmount,
        p.wingSweep,
      );
    innerDispose = rig.dispose;
  } else if (isExpandedAircraftType(unitType)) {
    const rig: ExpandedAircraftRig = createExpandedAircraftModel(unitType, team, isSoftwareGl, maxAnisotropy);
    highDetailGroup = rig.root;
    leftWingtipLocal = rig.leftWingtipLocal;
    rightWingtipLocal = rig.rightWingtipLocal;
    muzzleLocal = rig.muzzleLocal;
    exhaustLocal = rig.exhaustLocal;
    cockpitEyeLocal = rig.cockpitEyeLocal;
    if (unitType === 'B1B' || unitType === 'TU160' || unitType === 'B2' || unitType === 'AC130') {
      chaseDistance = 38;
      chaseHeight = 10.2;
    } else if (unitType === 'SR71' || unitType === 'J20') {
      chaseDistance = 26;
      chaseHeight = 6.4;
    }
    updateFn = (p) =>
      updateExpandedAircraftRigAnimation(
        rig,
        p.throttle,
        p.afterburner,
        p.pitchInput,
        p.rollInput,
        p.yawInput,
        p.missilesRemaining,
        p.bombsRemaining,
        p.time,
        p.isCockpitView,
        p.gearAmount,
        p.wingSweep,
      );
    innerDispose = rig.dispose;
  } else if (unitType === 'F14') {
    const rig: F14Rig = createF14Model(team, isSoftwareGl, maxAnisotropy);
    highDetailGroup = rig.root;
    leftWingtipLocal = rig.leftWingtipLocal;
    rightWingtipLocal = rig.rightWingtipLocal;
    muzzleLocal = rig.muzzleLocal;
    exhaustLocal = rig.exhaustLocal;
    cockpitEyeLocal = rig.cockpitEyeLocal;
    chaseDistance = 24;
    chaseHeight = 6.2;
    updateFn = (p) =>
      updateF14RigAnimation(
        rig,
        p.throttle,
        p.afterburner,
        p.pitchInput,
        p.rollInput,
        p.yawInput,
        p.missilesRemaining,
        p.bombsRemaining,
        p.time,
        p.isCockpitView,
        p.gearAmount,
        p.wingSweep,
      );
    innerDispose = rig.dispose;
  } else if (isNavalAttackType(unitType)) {
    const rig: NavalAttackRig = createNavalAttackModel(unitType, team, isSoftwareGl, maxAnisotropy);
    highDetailGroup = rig.root;
    leftWingtipLocal = rig.leftWingtipLocal;
    rightWingtipLocal = rig.rightWingtipLocal;
    muzzleLocal = rig.muzzleLocal;
    exhaustLocal = rig.exhaustLocal;
    cockpitEyeLocal = rig.cockpitEyeLocal;
    chaseDistance = unitType === 'EA6B' ? 25 : 23;
    chaseHeight = 6.0;
    updateFn = (p) =>
      updateNavalAttackRigAnimation(
        rig,
        p.throttle,
        p.afterburner,
        p.pitchInput,
        p.rollInput,
        p.yawInput,
        p.missilesRemaining,
        p.bombsRemaining,
        p.time,
        p.isCockpitView,
        p.gearAmount,
      );
    innerDispose = rig.dispose;
  } else if (isNewAircraftType(unitType)) {
    const rig: ModernJetRig = createModernJetModel(unitType, team, isSoftwareGl, maxAnisotropy);
    highDetailGroup = rig.root;
    leftWingtipLocal = rig.leftWingtipLocal;
    rightWingtipLocal = rig.rightWingtipLocal;
    muzzleLocal = rig.muzzleLocal;
    exhaustLocal = rig.exhaustLocal;
    cockpitEyeLocal = rig.cockpitEyeLocal;
    if (unitType === 'E3' || unitType === 'KC135') {
      chaseDistance = 38;
      chaseHeight = 10.5;
    } else if (unitType === 'SU34' || unitType === 'SU35S') {
      chaseDistance = 24;
      chaseHeight = 6.2;
    }
    updateFn = (p) =>
      updateModernJetRigAnimation(
        rig,
        p.throttle,
        p.afterburner,
        p.pitchInput,
        p.rollInput,
        p.yawInput,
        p.missilesRemaining,
        p.bombsRemaining,
        p.time,
        p.isCockpitView,
        p.gearAmount,
        p.vtolHover,
        p.wingSweep,
      );
    innerDispose = rig.dispose;
  } else if (unitType === 'A10') {
    const rig: A10Rig = createA10Model(getSafeA10Textures(a10Tex), team, isSoftwareGl);
    highDetailGroup = rig.root;
    leftWingtipLocal = new THREE.Vector3(-8.4, 0.2, 1.4);
    rightWingtipLocal = new THREE.Vector3(8.4, 0.2, 1.4);
    muzzleLocal = rig.muzzleLocal;
    exhaustLocal = new THREE.Vector3(0, 0.6, 5.2);
    cockpitEyeLocal = new THREE.Vector3(0, 1.12, -3.45);
    chaseDistance = 23;
    chaseHeight = 5.8;
    updateFn = (p) =>
      updateA10RigAnimation(
        rig,
        p.throttle,
        p.afterburner,
        p.pitchInput,
        p.rollInput,
        p.yawInput,
        p.bombsRemaining,
        p.firingCannon,
        p.time,
        p.isCockpitView,
        p.gearAmount,
      );
    innerDispose = rig.dispose;
  } else if (unitType === 'B52') {
    const rig: B52Rig = createB52Model(team, isSoftwareGl, maxAnisotropy);
    highDetailGroup = rig.root;
    leftWingtipLocal = rig.leftWingtipLocal;
    rightWingtipLocal = rig.rightWingtipLocal;
    muzzleLocal = rig.muzzleLocal;
    exhaustLocal = new THREE.Vector3(0, -0.5, 8.2);
    cockpitEyeLocal = new THREE.Vector3(0, 1.34, -9.2);
    chaseDistance = 36;
    chaseHeight = 8.2;
    updateFn = (p) =>
      updateB52RigAnimation(
        rig,
        p.throttle,
        p.pitchInput,
        p.rollInput,
        p.yawInput,
        p.bombsRemaining,
        p.time,
        p.isCockpitView,
        p.gearAmount,
      );
    innerDispose = rig.dispose;
  } else if (unitType === 'SU27') {
    const rig: Su27Rig = createSu27Model(team, isSoftwareGl, maxAnisotropy);
    highDetailGroup = rig.root;
    leftWingtipLocal = rig.leftWingtipLocal;
    rightWingtipLocal = rig.rightWingtipLocal;
    muzzleLocal = rig.muzzleLocal;
    exhaustLocal = new THREE.Vector3(0, 0.1, 6.8);
    cockpitEyeLocal = new THREE.Vector3(0, 0.92, -3.55);
    chaseDistance = 24;
    chaseHeight = 5.8;
    updateFn = (p) =>
      updateSu27RigAnimation(
        rig,
        p.throttle,
        p.afterburner,
        p.pitchInput,
        p.rollInput,
        p.yawInput,
        p.missilesRemaining,
        p.time,
        p.isCockpitView,
        p.gearAmount,
      );
    innerDispose = rig.dispose;
  } else if (unitType === 'MIG31') {
    const rig: Mig31Rig = createMig31Model(team, isSoftwareGl, maxAnisotropy);
    highDetailGroup = rig.root;
    leftWingtipLocal = rig.leftWingtipLocal;
    rightWingtipLocal = rig.rightWingtipLocal;
    muzzleLocal = rig.muzzleLocal;
    exhaustLocal = new THREE.Vector3(0, 0.1, 7.2);
    cockpitEyeLocal = new THREE.Vector3(0, 0.94, -4.25);
    chaseDistance = 25;
    chaseHeight = 6.0;
    updateFn = (p) =>
      updateMig31RigAnimation(
        rig,
        p.throttle,
        p.afterburner,
        p.pitchInput,
        p.rollInput,
        p.yawInput,
        p.missilesRemaining,
        p.time,
        p.isCockpitView,
        p.gearAmount,
      );
    innerDispose = rig.dispose;
  } else if (unitType === 'FA18') {
    const rig: Fa18Rig = createFa18Model(team, isSoftwareGl, maxAnisotropy);
    highDetailGroup = rig.root;
    leftWingtipLocal = rig.leftWingtipLocal;
    rightWingtipLocal = rig.rightWingtipLocal;
    muzzleLocal = rig.muzzleLocal;
    exhaustLocal = rig.exhaustLocal;
    cockpitEyeLocal = rig.cockpitEyeLocal;
    updateFn = (p) =>
      updateFa18RigAnimation(
        rig,
        p.throttle,
        p.afterburner,
        p.pitchInput,
        p.rollInput,
        p.yawInput,
        p.missilesRemaining,
        p.bombsRemaining,
        p.time,
        p.isCockpitView,
        p.gearAmount,
      );
    innerDispose = rig.dispose;
  } else if (unitType === 'F15C') {
    const rig: F15cRig = createF15cModel(team, isSoftwareGl, maxAnisotropy);
    highDetailGroup = rig.root;
    leftWingtipLocal = rig.leftWingtipLocal;
    rightWingtipLocal = rig.rightWingtipLocal;
    muzzleLocal = rig.muzzleLocal;
    exhaustLocal = rig.exhaustLocal;
    cockpitEyeLocal = rig.cockpitEyeLocal;
    chaseDistance = 25;
    chaseHeight = 5.8;
    updateFn = (p) =>
      updateF15cRigAnimation(
        rig,
        p.throttle,
        p.afterburner,
        p.pitchInput,
        p.rollInput,
        p.yawInput,
        p.missilesRemaining,
        p.bombsRemaining,
        p.time,
        p.isCockpitView,
        p.gearAmount,
      );
    innerDispose = rig.dispose;
  } else if (unitType === 'RAFALE') {
    const rig: RafaleRig = createRafaleModel(team, isSoftwareGl, maxAnisotropy);
    highDetailGroup = rig.root;
    leftWingtipLocal = rig.leftWingtipLocal;
    rightWingtipLocal = rig.rightWingtipLocal;
    muzzleLocal = rig.muzzleLocal;
    exhaustLocal = rig.exhaustLocal;
    cockpitEyeLocal = rig.cockpitEyeLocal;
    updateFn = (p) =>
      updateRafaleRigAnimation(
        rig,
        p.throttle,
        p.afterburner,
        p.pitchInput,
        p.rollInput,
        p.yawInput,
        p.missilesRemaining,
        p.bombsRemaining,
        p.time,
        p.isCockpitView,
        p.gearAmount,
      );
    innerDispose = rig.dispose;
  } else if (unitType === 'TYPHOON') {
    const rig: TyphoonRig = createTyphoonModel(team, isSoftwareGl, maxAnisotropy);
    highDetailGroup = rig.root;
    leftWingtipLocal = rig.leftWingtipLocal;
    rightWingtipLocal = rig.rightWingtipLocal;
    muzzleLocal = rig.muzzleLocal;
    exhaustLocal = rig.exhaustLocal;
    cockpitEyeLocal = rig.cockpitEyeLocal;
    updateFn = (p) =>
      updateTyphoonRigAnimation(
        rig,
        p.throttle,
        p.afterburner,
        p.pitchInput,
        p.rollInput,
        p.yawInput,
        p.missilesRemaining,
        p.bombsRemaining,
        p.time,
        p.isCockpitView,
        p.gearAmount,
      );
    innerDispose = rig.dispose;
  } else if (unitType === 'KF21') {
    const rig: Kf21Rig = createKf21Model(team, isSoftwareGl, maxAnisotropy);
    highDetailGroup = rig.root;
    leftWingtipLocal = rig.leftWingtipLocal;
    rightWingtipLocal = rig.rightWingtipLocal;
    muzzleLocal = rig.muzzleLocal;
    exhaustLocal = rig.exhaustLocal;
    cockpitEyeLocal = rig.cockpitEyeLocal;
    updateFn = (p) =>
      updateKf21RigAnimation(
        rig,
        p.throttle,
        p.afterburner,
        p.pitchInput,
        p.rollInput,
        p.yawInput,
        p.missilesRemaining,
        p.bombsRemaining,
        p.time,
        p.isCockpitView,
        p.gearAmount,
      );
    innerDispose = rig.dispose;
  } else {
    const rig: FalconRig = createFalconModel(
      getSafeFalconTextures(falconTex),
      team,
      isSoftwareGl,
      isLocal,
    );
    highDetailGroup = rig.root;
    leftWingtipLocal = rig.leftWingtipLocal;
    rightWingtipLocal = rig.rightWingtipLocal;
    muzzleLocal = rig.muzzleLocal;
    exhaustLocal = rig.exhaustLocal;
    cockpitEyeLocal = rig.cockpitEyeLocal;
    updateFn = (p) =>
      updateFalconRigAnimation(
        rig,
        p.throttle,
        p.afterburner,
        p.pitchInput,
        p.rollInput,
        p.yawInput,
        p.missilesRemaining,
        p.bombsRemaining,
        p.time,
        p.isCockpitView,
        p.gearAmount,
      );
    innerDispose = rig.dispose;
  }

  // Articulated Dorsal Speedbrake / Airbrake Assembly (visible deployment on spine when braking)
  const isHeavyAirframe = chaseDistance > 30;
  const abScale = isHeavyAirframe ? 1.45 : 1.0;
  const abZ = Math.min(exhaustLocal.z - 2.35 * abScale, cockpitEyeLocal.z + 3.45 * abScale);
  const abY = isHeavyAirframe ? 1.35 : 0.72;
  const abGroup = new THREE.Group();
  abGroup.position.set(0, abY, abZ);

  const abBayGeo = new THREE.BoxGeometry(0.86 * abScale, 0.06, 1.48 * abScale);
  const abBayMat = new THREE.MeshStandardMaterial({
    color: 0x3b1818,
    roughness: 0.75,
    metalness: 0.35,
  });
  const abBay = new THREE.Mesh(abBayGeo, abBayMat);
  abBay.position.set(0, -0.02, 0.74 * abScale);
  abBay.visible = false;

  const abHinge = new THREE.Group();
  const abPanelGeo = new THREE.BoxGeometry(0.92 * abScale, 0.065, 1.56 * abScale);
  const abPanelMat = new THREE.MeshStandardMaterial({
    color: team === 'BLUE' ? 0x64748b : 0x57534e,
    roughness: 0.44,
    metalness: 0.55,
  });
  const abPanel = new THREE.Mesh(abPanelGeo, abPanelMat);
  abPanel.position.set(0, 0.02, 0.78 * abScale);

  const abEdgeGeo = new THREE.BoxGeometry(0.94 * abScale, 0.025, 0.14 * abScale);
  const abEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.4,
    metalness: 0.3,
  });
  const abEdge = new THREE.Mesh(abEdgeGeo, abEdgeMat);
  abEdge.position.set(0, 0.01, 1.5 * abScale);

  const abStrutGeo = new THREE.CylinderGeometry(0.032 * abScale, 0.032 * abScale, 0.72 * abScale, 6);
  const abStrutMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.25,
    metalness: 0.85,
  });
  const abStrut = new THREE.Mesh(abStrutGeo, abStrutMat);
  abStrut.position.set(0, -0.26 * abScale, 0.85 * abScale);
  abStrut.rotation.x = 0.42;
  abStrut.visible = false;

  abHinge.add(abPanel, abEdge, abStrut);
  abGroup.add(abBay, abHinge);
  highDetailGroup.add(abGroup);

  let airbrakeAmount = 0;

  if (enableLod) {
    lod.addLevel(highDetailGroup, 0);
    lod.addLevel(proxy.group, 1450);
    root.add(lod);
  } else {
    root.add(highDetailGroup);
  }

  return {
    unitType,
    root,
    lod,
    highDetailGroup,
    leftWingtipLocal,
    rightWingtipLocal,
    muzzleLocal,
    exhaustLocal,
    cockpitEyeLocal,
    chaseDistance,
    chaseHeight,
    update: (params) => {
      updateFn(params);
      const targetAb = params.airbrake ? 1 : 0;
      airbrakeAmount += (targetAb - airbrakeAmount) * 0.18;
      if (Math.abs(targetAb - airbrakeAmount) < 0.005) airbrakeAmount = targetAb;
      abGroup.visible = !params.isCockpitView && airbrakeAmount > 0.02;
      abBay.visible = airbrakeAmount > 0.06;
      abStrut.visible = airbrakeAmount > 0.12;
      abHinge.rotation.x = airbrakeAmount * 0.82;
    },
    dispose: () => {
      abBayGeo.dispose();
      abBayMat.dispose();
      abPanelGeo.dispose();
      abPanelMat.dispose();
      abEdgeGeo.dispose();
      abEdgeMat.dispose();
      abStrutGeo.dispose();
      abStrutMat.dispose();
      innerDispose();
      proxy.dispose();
    },
  };
}
