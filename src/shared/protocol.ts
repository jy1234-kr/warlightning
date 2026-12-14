export type TeamId = 'BLUE' | 'RED';
export type UnitType = 'F16' | 'A10' | 'SU27' | 'MIG31' | 'AA_VEHICLE';
export type GameMode = 'GROUND_BATTLE' | 'AIR_COMBAT' | 'FULL_WARFARE';
export type MissileSeekerKind = 'IR' | 'RADAR';
export type MissileKind =
  | 'AIM-9X'
  | 'AIM-120'
  | 'R-73'
  | 'R-27ER'
  | 'R-33'
  | 'R-77'
  | 'R-40TD'
  | 'SAM';

export type BombKind = 'MK-82' | 'GBU-12' | 'FAB-250' | 'AGM-65';

export type WeaponName =
  | 'CANNON'
  | 'GAU-8'
  | 'GSH-30-1'
  | 'GSH-6-23'
  | 'MK-82'
  | 'GBU-12'
  | 'FAB-250'
  | 'AGM-65'
  | 'AIM-9X'
  | 'AIM-120'
  | 'R-73'
  | 'R-27ER'
  | 'R-33'
  | 'R-77'
  | 'R-40TD'
  | 'FLAK_35MM'
  | 'SAM'
  | 'TERRAIN';

export type LoadoutId =
  | 'F16_CAP'
  | 'F16_BVR'
  | 'F16_STRIKE'
  | 'A10_CAS'
  | 'A10_HEAVY'
  | 'A10_PRECISION'
  | 'SU27_CAP'
  | 'SU27_BVR'
  | 'SU27_STRIKE'
  | 'MIG31_INTERCEPT'
  | 'MIG31_HEAVY'
  | 'MIG31_R77'
  | 'AA_STD';

export interface LoadoutPreset {
  id: LoadoutId;
  unitType: UnitType;
  labelKo: string;
  descKo: string;
  cannonWeapon: Extract<WeaponName, 'CANNON' | 'GAU-8' | 'GSH-30-1' | 'GSH-6-23' | 'FLAK_35MM'>;
  irMissileKind: MissileKind;
  maxIrMissiles: number;
  radarMissileKind: MissileKind | null;
  maxRadarMissiles: number;
  bombKind: BombKind | null;
  maxBombs: number;
  maxFlares: number;
  maxChaff: number;
}

export const AIRCRAFT_LOADOUTS: Record<UnitType, LoadoutPreset[]> = {
  F16: [
    {
      id: 'F16_CAP',
      unitType: 'F16',
      labelKo: '제공 전투형 (CAP)',
      descKo: '사이드와인더 ×4 · 암람 ×2',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 4,
      radarMissileKind: 'AIM-120',
      maxRadarMissiles: 2,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 8,
      maxChaff: 8,
    },
    {
      id: 'F16_BVR',
      unitType: 'F16',
      labelKo: 'BVR 요격형',
      descKo: '사이드와인더 ×2 · 암람 ×4',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: 'AIM-120',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 8,
      maxChaff: 8,
    },
    {
      id: 'F16_STRIKE',
      unitType: 'F16',
      labelKo: '다목적 타격형',
      descKo: '사이드와인더 ×2 · 암람 ×2 · Mk.82 ×4',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: 'AIM-120',
      maxRadarMissiles: 2,
      bombKind: 'MK-82',
      maxBombs: 4,
      maxFlares: 8,
      maxChaff: 8,
    },
  ],
  A10: [
    {
      id: 'A10_CAS',
      unitType: 'A10',
      labelKo: '근접지원 표준형',
      descKo: '사이드와인더 ×2 · Mk.82 ×6',
      cannonWeapon: 'GAU-8',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'MK-82',
      maxBombs: 6,
      maxFlares: 10,
      maxChaff: 6,
    },
    {
      id: 'A10_HEAVY',
      unitType: 'A10',
      labelKo: '기지 폭격 중무장',
      descKo: '사이드와인더 ×2 · Mk.82 ×10',
      cannonWeapon: 'GAU-8',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'MK-82',
      maxBombs: 10,
      maxFlares: 10,
      maxChaff: 6,
    },
    {
      id: 'A10_PRECISION',
      unitType: 'A10',
      labelKo: '정밀 대지 타격형',
      descKo: '사이드와인더 ×2 · 매버릭 ×4',
      cannonWeapon: 'GAU-8',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'AGM-65',
      maxBombs: 4,
      maxFlares: 10,
      maxChaff: 6,
    },
  ],
  SU27: [
    {
      id: 'SU27_CAP',
      unitType: 'SU27',
      labelKo: '근접 기동전형',
      descKo: 'R-73 아처 ×4 · R-27ER 알라모 ×2',
      cannonWeapon: 'GSH-30-1',
      irMissileKind: 'R-73',
      maxIrMissiles: 4,
      radarMissileKind: 'R-27ER',
      maxRadarMissiles: 2,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 8,
      maxChaff: 8,
    },
    {
      id: 'SU27_BVR',
      unitType: 'SU27',
      labelKo: '중거리 요격형',
      descKo: 'R-73 아처 ×2 · R-27ER 알라모 ×4',
      cannonWeapon: 'GSH-30-1',
      irMissileKind: 'R-73',
      maxIrMissiles: 2,
      radarMissileKind: 'R-27ER',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 8,
      maxChaff: 8,
    },
    {
      id: 'SU27_STRIKE',
      unitType: 'SU27',
      labelKo: '다목적 전술 폭격형',
      descKo: 'R-73 ×2 · R-27ER ×2 · FAB-250 ×4',
      cannonWeapon: 'GSH-30-1',
      irMissileKind: 'R-73',
      maxIrMissiles: 2,
      radarMissileKind: 'R-27ER',
      maxRadarMissiles: 2,
      bombKind: 'FAB-250',
      maxBombs: 4,
      maxFlares: 8,
      maxChaff: 8,
    },
  ],
  MIG31: [
    {
      id: 'MIG31_INTERCEPT',
      unitType: 'MIG31',
      labelKo: '장거리 방공 요격형',
      descKo: 'R-73 아처 ×2 · R-33 아모스 ×4',
      cannonWeapon: 'GSH-6-23',
      irMissileKind: 'R-73',
      maxIrMissiles: 2,
      radarMissileKind: 'R-33',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 8,
      maxChaff: 10,
    },
    {
      id: 'MIG31_HEAVY',
      unitType: 'MIG31',
      labelKo: '고고도 초장거리 요격',
      descKo: 'R-40TD 아크리드 ×2 · R-33 아모스 ×4',
      cannonWeapon: 'GSH-6-23',
      irMissileKind: 'R-40TD',
      maxIrMissiles: 2,
      radarMissileKind: 'R-33',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 8,
      maxChaff: 10,
    },
    {
      id: 'MIG31_R77',
      unitType: 'MIG31',
      labelKo: '능동 레이더 BVR형',
      descKo: 'R-73 아처 ×2 · R-77 애더 ×4',
      cannonWeapon: 'GSH-6-23',
      irMissileKind: 'R-73',
      maxIrMissiles: 2,
      radarMissileKind: 'R-77',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 8,
      maxChaff: 10,
    },
  ],
  AA_VEHICLE: [
    {
      id: 'AA_STD',
      unitType: 'AA_VEHICLE',
      labelKo: '표준 대공 방어',
      descKo: '35mm 대공포 · 지대공 미사일 ×4',
      cannonWeapon: 'FLAK_35MM',
      irMissileKind: 'SAM',
      maxIrMissiles: 4,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 0,
      maxChaff: 0,
    },
  ],
};

export function getLoadoutPreset(unitType: UnitType, loadoutId?: string): LoadoutPreset {
  const presets = AIRCRAFT_LOADOUTS[unitType] || AIRCRAFT_LOADOUTS.F16;
  return presets.find((p) => p.id === loadoutId) || presets[0];
}

export function getWeaponNameKo(weapon: WeaponName | BombKind | MissileKind | string): string {
  switch (weapon) {
    case 'CANNON':
      return 'M61 발칸 20mm';
    case 'GAU-8':
      return 'GAU-8 어벤저 30mm';
    case 'GSH-30-1':
      return 'GSh-30-1 30mm';
    case 'GSH-6-23':
      return 'GSh-6-23 23mm';
    case 'FLAK_35MM':
      return '35mm 대공기관포';
    case 'AIM-9X':
      return 'AIM-9X 사이드와인더';
    case 'AIM-120':
      return 'AIM-120 암람';
    case 'R-73':
      return 'R-73 아처';
    case 'R-27ER':
      return 'R-27ER 알라모';
    case 'R-33':
      return 'R-33 아모스';
    case 'R-77':
      return 'R-77 애더';
    case 'R-40TD':
      return 'R-40TD 아크리드';
    case 'MK-82':
      return 'Mk.82 500lb 폭탄';
    case 'GBU-12':
      return 'GBU-12 페이브웨이';
    case 'FAB-250':
      return 'FAB-250 고폭탄';
    case 'AGM-65':
      return 'AGM-65 매버릭';
    case 'SAM':
      return '지대공 미사일 (SAM)';
    case 'TERRAIN':
      return '지형 충돌';
    default:
      return weapon;
  }
}

export function getWeaponShortKo(weapon: WeaponName | BombKind | MissileKind | string): string {
  switch (weapon) {
    case 'CANNON':
      return 'M61 발칸';
    case 'GAU-8':
      return 'GAU-8 기관포';
    case 'GSH-30-1':
      return 'GSh-30-1';
    case 'GSH-6-23':
      return 'GSh-6-23';
    case 'FLAK_35MM':
      return '35mm 대공포';
    case 'AIM-9X':
      return 'AIM-9X 사이드와인더';
    case 'AIM-120':
      return 'AIM-120 암람';
    case 'R-73':
      return 'R-73 아처';
    case 'R-27ER':
      return 'R-27ER 알라모';
    case 'R-33':
      return 'R-33 아모스';
    case 'R-77':
      return 'R-77 애더';
    case 'R-40TD':
      return 'R-40TD 아크리드';
    case 'MK-82':
      return 'Mk.82 폭탄';
    case 'GBU-12':
      return 'GBU-12 폭탄';
    case 'FAB-250':
      return 'FAB-250 폭탄';
    case 'AGM-65':
      return 'AGM-65 매버릭';
    case 'SAM':
      return '지대공 미사일';
    case 'TERRAIN':
      return '추락';
    default:
      return weapon;
  }
}

export function getUnitNameKo(unitType: UnitType): string {
  switch (unitType) {
    case 'A10':
      return 'A-10C 썬더볼트 II';
    case 'SU27':
      return 'Su-27 플랭커';
    case 'MIG31':
      return 'MiG-31 폭스하운드';
    case 'AA_VEHICLE':
      return '자주대공포';
    case 'F16':
    default:
      return 'F-16C 팰컨';
  }
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

export interface RunwaySpec {
  id: string;
  team: TeamId;
  label: string;
  labelKo: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  halfLen: number;
  halfWidth: number;
  isMain: boolean;
  maxHp: number;
}

export interface RunwayStatusSnapshot {
  id: string;
  team: TeamId;
  labelKo: string;
  isMain: boolean;
  hp: number;
  maxHp: number;
  destructionPct: number;
}

export type HudMasterMode = 'NAV' | 'AA' | 'AG';

export interface AircraftFlightSpec {
  maxHp: number;
  cruiseSpeed: number;
  burnerSpeed: number;
  minSpeed: number;
  maxSpeed: number;
  maxPosG: number;
  maxNegG: number;
  pitchRate: number;
  rollRate: number;
  yawRate: number;
  maxFuelKg: number;
  milFuelBurnPerSec: number;
  abFuelBurnPerSec: number;
  radarRange: number;
}

export function getAircraftFlightSpecs(unitType: UnitType): AircraftFlightSpec {
  switch (unitType) {
    case 'A10':
      return {
        maxHp: 155,
        cruiseSpeed: 138,
        burnerSpeed: 185,
        minSpeed: 62,
        maxSpeed: 215,
        maxPosG: 7.3,
        maxNegG: -2.5,
        pitchRate: 1.42,
        rollRate: 2.05,
        yawRate: 0.95,
        maxFuelKg: 5000,
        milFuelBurnPerSec: 17,
        abFuelBurnPerSec: 17, // A-10 TF34 turbofans have no afterburner
        radarRange: 3400,
      };
    case 'SU27':
      return {
        maxHp: 118,
        cruiseSpeed: 185,
        burnerSpeed: 286,
        minSpeed: 68,
        maxSpeed: 340,
        maxPosG: 9.0,
        maxNegG: -3.0,
        pitchRate: 2.15,
        rollRate: 3.15,
        yawRate: 1.05,
        maxFuelKg: 9400,
        milFuelBurnPerSec: 34,
        abFuelBurnPerSec: 108,
        radarRange: 4600,
      };
    case 'MIG31':
      return {
        maxHp: 135,
        cruiseSpeed: 248,
        burnerSpeed: 398,
        minSpeed: 94,
        maxSpeed: 455,
        maxPosG: 5.2,
        maxNegG: -2.0,
        pitchRate: 1.32,
        rollRate: 2.25,
        yawRate: 0.78,
        maxFuelKg: 15500,
        milFuelBurnPerSec: 54,
        abFuelBurnPerSec: 175,
        radarRange: 6200,
      };
    case 'AA_VEHICLE':
      return {
        maxHp: 165,
        cruiseSpeed: 0,
        burnerSpeed: 0,
        minSpeed: 0,
        maxSpeed: 32,
        maxPosG: 1,
        maxNegG: 1,
        pitchRate: 0,
        rollRate: 0,
        yawRate: 1.15,
        maxFuelKg: 1000,
        milFuelBurnPerSec: 0,
        abFuelBurnPerSec: 0,
        radarRange: 2500,
      };
    case 'F16':
    default:
      return {
        maxHp: 100,
        cruiseSpeed: 175,
        burnerSpeed: 262,
        minSpeed: 72,
        maxSpeed: 310,
        maxPosG: 9.0,
        maxNegG: -3.0,
        pitchRate: 1.88,
        rollRate: 2.95,
        yawRate: 0.88,
        maxFuelKg: 3200,
        milFuelBurnPerSec: 13.5,
        abFuelBurnPerSec: 46,
        radarRange: 4400,
      };
  }
}

export interface PlayerSnapshot {
  id: string;
  callsign: string;
  team: TeamId;
  unitType: UnitType;
  loadoutId: LoadoutId;
  isBot: boolean;
  alive: boolean;
  onGround: boolean;
  gearDown: boolean;
  stealthLowAlt: boolean;
  refueling: boolean;
  respawnTimer: number;
  hp: number;
  maxHp: number;
  fuel: number;
  maxFuel: number;
  gLoad: number;
  pos: Vec3;
  quat: Quat;
  vel: Vec3;
  speed: number;
  throttle: number;
  afterburner: boolean;
  missiles: number;
  maxMissiles: number;
  radarMissiles: number;
  maxRadarMissiles: number;
  bombs: number;
  maxBombs: number;
  flares: number;
  maxFlares: number;
  chaff: number;
  maxChaff: number;
  kills: number;
  deaths: number;
  score: number;
  pitchInput: number;
  rollInput: number;
  yawInput: number;
  heading: number;
  turretYaw: number;
  turretPitch: number;
}

export interface VehicleSnapshot {
  id: string;
  team: TeamId;
  controllerId: string | null;
  callsign: string;
  alive: boolean;
  respawnTimer: number;
  hp: number;
  maxHp: number;
  pos: Vec3;
  heading: number;
  turretYaw: number;
  turretPitch: number;
  speed: number;
  missiles: number;
}

export interface ProjectileSnapshot {
  id: string;
  ownerId: string;
  team: TeamId;
  kind: 'CANNON' | 'GAU8' | 'GSH30' | 'GSH23' | 'FLAK';
  pos: Vec3;
  vel: Vec3;
}

export interface MissileSnapshot {
  id: string;
  ownerId: string;
  team: TeamId;
  kind: MissileKind;
  seeker: MissileSeekerKind;
  targetId: string | null;
  pos: Vec3;
  quat: Quat;
  vel: Vec3;
}

export interface BombSnapshot {
  id: string;
  ownerId: string;
  team: TeamId;
  kind: BombKind;
  pos: Vec3;
  vel: Vec3;
  quat: Quat;
}

export interface FlareSnapshot {
  id: string;
  ownerId: string;
  pos: Vec3;
  vel: Vec3;
}

export interface ChaffSnapshot {
  id: string;
  ownerId: string;
  pos: Vec3;
  vel: Vec3;
}

export interface KillFeedItem {
  id: string;
  killerId: string;
  killerCallsign: string;
  killerTeam: TeamId;
  killerUnitType?: UnitType;
  victimId: string;
  victimCallsign: string;
  victimTeam: TeamId;
  victimUnitType?: UnitType;
  weapon: WeaponName;
  timestamp: number;
}

export interface RoomSummary {
  roomId: string;
  mode: GameMode;
  humans: number;
  bots: number;
  blueScore: number;
  redScore: number;
}

export interface RoomStatePayload {
  roomId: string;
  mode: GameMode;
  scoreLimit: number;
  serverTime: number;
  blueScore: number;
  redScore: number;
  blueBaseHp: number;
  redBaseHp: number;
  maxBaseHp: number;
  runways: RunwayStatusSnapshot[];
  matchWinner: TeamId | null;
  players: PlayerSnapshot[];
  vehicles: VehicleSnapshot[];
  projectiles: ProjectileSnapshot[];
  missiles: MissileSnapshot[];
  bombs: BombSnapshot[];
  flares: FlareSnapshot[];
  chaff: ChaffSnapshot[];
}

export type ClientMessage =
  | {
      type: 'join';
      roomId: string;
      callsign: string;
      mode?: GameMode;
      team?: TeamId;
      unitType?: UnitType;
      loadoutId?: LoadoutId;
      runwayIndex?: number;
      fillBots?: boolean;
    }
  | {
      type: 'switch_unit';
      unitType: UnitType;
      loadoutId?: LoadoutId;
      runwayIndex?: number;
    }
  | {
      type: 'restart_match';
    }
  | {
      type: 'flight_update';
      pos: Vec3;
      quat: Quat;
      vel: Vec3;
      speed: number;
      throttle: number;
      afterburner: boolean;
      onGround: boolean;
      gearDown: boolean;
      fuel: number;
      gLoad: number;
      pitchInput: number;
      rollInput: number;
      yawInput: number;
    }
  | {
      type: 'aa_update';
      pos: Vec3;
      heading: number;
      turretYaw: number;
      turretPitch: number;
      speed: number;
    }
  | {
      type: 'fire_cannon';
      kind?: 'CANNON' | 'GAU8' | 'GSH30' | 'GSH23';
      muzzlePos: Vec3;
      dir: Vec3;
    }
  | {
      type: 'fire_flak';
      muzzlePos: Vec3;
      dir: Vec3;
    }
  | {
      type: 'fire_missile';
      kind: MissileKind;
      seeker: MissileSeekerKind;
      launchPos: Vec3;
      quat: Quat;
      vel: Vec3;
      targetId: string | null;
    }
  | {
      type: 'fire_bomb';
      kind: BombKind;
      pos: Vec3;
      vel: Vec3;
      quat: Quat;
      targetId?: string | null;
    }
  | {
      type: 'deploy_flare';
      pos: Vec3;
      vel: Vec3;
    }
  | {
      type: 'deploy_chaff';
      pos: Vec3;
      vel: Vec3;
    }
  | {
      type: 'terrain_crash';
    }
  | {
      type: 'ping';
      t: number;
    };

export type ServerMessage =
  | {
      type: 'welcome';
      playerId: string;
      roomId: string;
      mode: GameMode;
      team: TeamId;
      unitType: UnitType;
      loadoutId: LoadoutId;
      state: RoomStatePayload;
      killFeed: KillFeedItem[];
      shootdownLog: KillFeedItem[];
    }
  | {
      type: 'state';
      state: RoomStatePayload;
    }
  | {
      type: 'hit';
      attackerId: string;
      victimId: string;
      damage: number;
      weapon: Exclude<WeaponName, 'TERRAIN'>;
      pos: Vec3;
    }
  | {
      type: 'explosion';
      pos: Vec3;
      scale: number;
      victimId?: string;
    }
  | {
      type: 'flak_burst';
      pos: Vec3;
    }
  | {
      type: 'kill';
      event: KillFeedItem;
    }
  | {
      type: 'match_over';
      winner: TeamId;
      killerCallsign: string;
      reason: 'BASE_DESTROYED' | 'AIR_SUPERIORITY';
    }
  | {
      type: 'lock_warning';
      targetId: string;
      attackerId: string;
      attackerPos: Vec3;
      seeker: MissileSeekerKind;
      missileIncoming: boolean;
    }
  | {
      type: 'pong';
      t: number;
    }
  | {
      type: 'error';
      message: string;
    };

export const ARENA_RADIUS = 7600;
export const MAX_ALTITUDE = 2800;
export const WATER_LEVEL = 0;
export const LOW_ALT_STEALTH_AGL = 65;

export const RUNWAYS: RunwaySpec[] = [
  {
    id: 'BLUE_MAIN',
    team: 'BLUE',
    label: 'SOUTH MAIN',
    labelKo: '블루 본기지 활주로',
    x: 0,
    y: 12,
    z: 2400,
    yaw: 0,
    halfLen: 420,
    halfWidth: 40,
    isMain: true,
    maxHp: 1000,
  },
  {
    id: 'BLUE_FWD',
    team: 'BLUE',
    label: 'WEST FORWARD',
    labelKo: '블루 전진 활주로',
    x: -1650,
    y: 18,
    z: 850,
    yaw: 0,
    halfLen: 380,
    halfWidth: 38,
    isMain: false,
    maxHp: 650,
  },
  {
    id: 'RED_MAIN',
    team: 'RED',
    label: 'NORTH MAIN',
    labelKo: '레드 본기지 활주로',
    x: 0,
    y: 14,
    z: -3600,
    yaw: Math.PI,
    halfLen: 420,
    halfWidth: 40,
    isMain: true,
    maxHp: 1000,
  },
  {
    id: 'RED_FWD',
    team: 'RED',
    label: 'EAST FORWARD',
    labelKo: '레드 전진 활주로',
    x: 1650,
    y: 18,
    z: -1350,
    yaw: Math.PI,
    halfLen: 380,
    halfWidth: 38,
    isMain: false,
    maxHp: 650,
  },
];

export const BLUE_RUNWAY = RUNWAYS[0];
export const RED_RUNWAY = RUNWAYS[2];

export const BLUE_BASE_POS: Vec3 = { x: 82, y: BLUE_RUNWAY.y, z: BLUE_RUNWAY.z };
export const RED_BASE_POS: Vec3 = { x: 82, y: RED_RUNWAY.y, z: RED_RUNWAY.z };
export const MAX_BASE_HP = 1000;

export function terrainHeightAt(x: number, z: number): number {
  const dist = Math.hypot(x, z);

  const n1 = Math.sin(x * 0.00095 + 0.4) * Math.cos(z * 0.00095 - 0.2);
  const n2 = Math.sin(x * 0.0023 - z * 0.0019) * 0.52;
  const n3 = Math.cos(x * 0.0049 + z * 0.0045) * 0.24;
  const ridge = Math.abs(Math.sin(x * 0.0016 + z * 0.0014));

  let h = (n1 * 0.6 + n2 + n3) * 210 + ridge * 195 - 38;

  const fjordFactor = Math.exp(-Math.pow((x + Math.sin(z * 0.0011) * 480) / 680, 2));
  h -= fjordFactor * 175;

  if (dist > 4800) {
    const rim = Math.min(1.65, (dist - 4800) / 2600);
    h += rim * rim * (360 + 210 * Math.abs(Math.sin(Math.atan2(z, x) * 5)));
  }

  for (const rw of RUNWAYS) {
    const dx = Math.abs(x - rw.x) - 115;
    const dz = Math.abs(z - rw.z) - (rw.halfLen + 55);
    if (dx < 110 && dz < 110) {
      const edgeDist = Math.max(0, dx, dz);
      const blend = Math.max(0, Math.min(1, edgeDist / 110));
      const smooth = blend * blend * (3 - 2 * blend);
      h = rw.y * (1 - smooth) + Math.max(rw.y, h) * smooth;
    }
  }

  return Math.max(-45, h);
}

export const BOMB_GRAVITY = 26;
export const BOMB_DRAG = 0.025;

export function isOverRunway(
  x: number,
  z: number,
): { onRunway: boolean; elevation: number; runwayId: string | null; team: TeamId | null } {
  for (const rw of RUNWAYS) {
    if (Math.abs(x - rw.x) <= rw.halfWidth + 6 && Math.abs(z - rw.z) <= rw.halfLen + 12) {
      return { onRunway: true, elevation: rw.y, runwayId: rw.id, team: rw.team };
    }
  }
  return { onRunway: false, elevation: terrainHeightAt(x, z), runwayId: null, team: null };
}
