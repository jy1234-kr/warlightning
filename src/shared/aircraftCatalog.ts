export type TeamId = 'BLUE' | 'RED';

export type UnitType =
  | 'F16'
  | 'FA18'
  | 'FA18E'
  | 'EA18G'
  | 'F14'
  | 'F15C'
  | 'F22'
  | 'F35'
  | 'F117'
  | 'F4E'
  | 'SR71'
  | 'RAFALE'
  | 'TYPHOON'
  | 'GRIPEN'
  | 'M2000'
  | 'TORNADO'
  | 'KF21'
  | 'A10'
  | 'A6'
  | 'EA6B'
  | 'AC130'
  | 'AV8B'
  | 'B52'
  | 'B2'
  | 'B1B'
  | 'E3'
  | 'KC135'
  | 'MIG29'
  | 'SU24'
  | 'SU27'
  | 'SU30SM'
  | 'SU34'
  | 'SU35S'
  | 'SU57'
  | 'J20'
  | 'TU160'
  | 'MIG31'
  | 'C17'
  | 'C130'
  | 'P51'
  | 'V22'
  | 'F15E'
  | 'B21'
  | 'AH64'
  | 'B36'
  | 'SU25'
  | 'MIG21'
  | 'MQ9'
  | 'AA_VEHICLE';

export type AiRole = 'FIGHTER' | 'INTERCEPTOR' | 'BOMBER' | 'ATTACKER' | 'AWACS' | 'TANKER';

export const ALL_AI_ROLES: AiRole[] = [
  'FIGHTER',
  'INTERCEPTOR',
  'BOMBER',
  'ATTACKER',
  'AWACS',
  'TANKER',
];

export const FLYABLE_AIRCRAFT: UnitType[] = [
  'F16',
  'FA18',
  'FA18E',
  'EA18G',
  'F14',
  'F15C',
  'F15E',
  'F22',
  'F35',
  'F117',
  'F4E',
  'SR71',
  'RAFALE',
  'TYPHOON',
  'GRIPEN',
  'M2000',
  'TORNADO',
  'KF21',
  'A10',
  'A6',
  'EA6B',
  'AC130',
  'AV8B',
  'AH64',
  'V22',
  'P51',
  'MQ9',
  'C17',
  'C130',
  'B52',
  'B2',
  'B21',
  'B1B',
  'B36',
  'E3',
  'KC135',
  'MIG21',
  'MIG29',
  'SU24',
  'SU25',
  'SU27',
  'SU30SM',
  'SU34',
  'SU35S',
  'SU57',
  'J20',
  'TU160',
  'MIG31',
];

export function isAircraftUnit(u: UnitType): boolean {
  return u !== 'AA_VEHICLE';
}

export type MissileSeekerKind = 'IR' | 'RADAR';

export type MissileKind =
  | 'AIM-9X'
  | 'AIM-120'
  | 'AIM-120C'
  | 'AIM-260'
  | 'AIM-7'
  | 'AIM-54'
  | 'IRIS-T'
  | 'METEOR'
  | 'MICA-IR'
  | 'MICA-EM'
  | 'MAGIC-2'
  | 'SUPER-530D'
  | 'PL-10'
  | 'PL-15'
  | 'PYTHON-5'
  | 'R-73'
  | 'R-27ER'
  | 'R-27T'
  | 'R-33'
  | 'R-77'
  | 'R-77-1'
  | 'R-37M'
  | 'R-40TD'
  | 'STINGER'
  | 'IGLA-S'
  | 'MISTRAL'
  | 'IRON-DOME'
  | 'PANTSIR-57E6'
  | 'NASAMS-AMRAAM'
  | 'PATRIOT-PAC3'
  | 'SM-6'
  | 'S-400'
  | 'SAM';

export type BombKind =
  | 'MK-82'
  | 'MK-84'
  | 'GBU-12'
  | 'GBU-28'
  | 'GBU-39'
  | 'JDAM'
  | 'PAVEWAY'
  | 'FAB-250'
  | 'KAB-500'
  | 'AASM'
  | 'AGM-65'
  | 'AGM-114'
  | 'BRIMSTONE'
  | 'HYDRA-70'
  | 'KH-31'
  | 'KH-101'
  | 'EXOCET'
  | 'HARPOON'
  | 'HARM'
  | 'AGM-86'
  | 'AGM-158'
  | 'STORM-SHADOW'
  | 'TAURUS'
  | 'B-61';

export type CannonWeaponName =
  | 'CANNON'
  | 'M2-50CAL'
  | 'GAU-8'
  | 'GAU-12'
  | 'DEFA-554'
  | 'ADEN-30'
  | 'GSH-30-1'
  | 'GSH-6-23'
  | 'BK-27'
  | 'GIAT-30'
  | 'M230-30MM'
  | 'M102-105MM'
  | 'VULCAN-20-AA'
  | 'AK630_30MM'
  | 'FLAK_35MM'
  | 'BOFORS_40MM'
  | 'FLAK_88MM';

export type WeaponName = CannonWeaponName | MissileKind | BombKind | 'TERRAIN';

export type ProjectileKind =
  | 'CANNON'
  | 'M250'
  | 'GAU8'
  | 'GAU12'
  | 'DEFA554'
  | 'ADEN30'
  | 'GSH30'
  | 'GSH23'
  | 'BK27'
  | 'GIAT30'
  | 'M230'
  | 'M102'
  | 'FLAK'
  | 'FLAK_20MM'
  | 'FLAK_30MM'
  | 'FLAK_40MM'
  | 'FLAK_88MM';

export type LoadoutId = string;

export interface LoadoutPreset {
  id: LoadoutId;
  unitType: UnitType;
  labelKo: string;
  descKo: string;
  cannonWeapon: CannonWeaponName;
  irMissileKind: MissileKind;
  maxIrMissiles: number;
  radarMissileKind: MissileKind | null;
  maxRadarMissiles: number;
  bombKind: BombKind | null;
  maxBombs: number;
  maxFlares: number;
  maxChaff: number;
}

export type AircraftClassId =
  | 'AIR_SUPERIORITY'
  | 'INTERCEPTOR'
  | 'MULTIROLE'
  | 'ATTACKER'
  | 'BOMBER'
  | 'SUPPORT'
  | 'GROUND_AA';

export interface AircraftClassMeta {
  id: AircraftClassId;
  labelKo: string;
  shortKo: string;
  descKo: string;
}

export const ALL_AIRCRAFT_CLASSES: AircraftClassId[] = [
  'AIR_SUPERIORITY',
  'INTERCEPTOR',
  'MULTIROLE',
  'ATTACKER',
  'BOMBER',
  'SUPPORT',
  'GROUND_AA',
];

const NON_AFTERBURNING_UNITS = new Set<UnitType>([
  'AC130',
  'A10',
  'B52',
  'E3',
  'KC135',
  'AV8B',
  'A6',
  'EA6B',
  'F117',
  'B2',
  'B21',
  'B36',
  'C17',
  'C130',
  'P51',
  'V22',
  'AH64',
  'SU25',
  'MQ9',
  'AA_VEHICLE',
]);

export function isAfterburnerCapableUnit(unitType: UnitType): boolean {
  return !NON_AFTERBURNING_UNITS.has(unitType);
}

export function getAircraftClassMeta(cls: AircraftClassId): AircraftClassMeta {
  switch (cls) {
    case 'AIR_SUPERIORITY':
      return {
        id: 'AIR_SUPERIORITY',
        labelKo: '제공 전투기',
        shortKo: '제공',
        descKo: '고추력·고기동 제공권 장악 및 공대공 우세 전투기',
      };
    case 'INTERCEPTOR':
      return {
        id: 'INTERCEPTOR',
        labelKo: '요격기',
        shortKo: '요격',
        descKo: '고속·고고도 침투기 차단 및 초장거리 BVR 요격기',
      };
    case 'MULTIROLE':
      return {
        id: 'MULTIROLE',
        labelKo: '다목적 전투기',
        shortKo: '다목적',
        descKo: '공대공 전투와 정밀 공대지 타격을 겸하는 옴니롤 기체',
      };
    case 'ATTACKER':
      return {
        id: 'ATTACKER',
        labelKo: '공격기 · 전폭기',
        shortKo: '공격·전폭',
        descKo: '근접항공지원(CAS)·저고도 침투·대지/대함 타격기',
      };
    case 'BOMBER':
      return {
        id: 'BOMBER',
        labelKo: '전략 · 전선 폭격기',
        shortKo: '폭격기',
        descKo: '대형 폭장량과 순항미사일로 적 핵심 시설을 타격하는 폭격기',
      };
    case 'SUPPORT':
      return {
        id: 'SUPPORT',
        labelKo: '조기경보 · 급유 지원기',
        shortKo: '지원기',
        descKo: '전구 레이더 데이터링크(AWACS) 및 공중급유 지원 전력',
      };
    case 'GROUND_AA':
    default:
      return {
        id: 'GROUND_AA',
        labelKo: '지상 방공',
        shortKo: '방공',
        descKo: '35mm 대공포 및 지대공 미사일 지상 방공 차량',
      };
  }
}

export type TacticalAircraftRole =
  | 'LIGHT_FIGHTER'
  | 'HEAVY_FIGHTER'
  | 'INTERCEPTOR'
  | 'ATTACKER'
  | 'BOMBER'
  | 'RECON'
  | 'AWACS'
  | 'TANKER'
  | 'GROUND_AA';

export function getTacticalRoleLabelKo(role: TacticalAircraftRole): string {
  switch (role) {
    case 'LIGHT_FIGHTER':
      return '경량 전투기';
    case 'HEAVY_FIGHTER':
      return '중전투기';
    case 'INTERCEPTOR':
      return '요격기';
    case 'ATTACKER':
      return '공격기';
    case 'BOMBER':
      return '폭격기';
    case 'RECON':
      return '정찰기';
    case 'AWACS':
      return '조기경보기';
    case 'TANKER':
      return '공중급유기';
    case 'GROUND_AA':
    default:
      return '지상 방공';
  }
}

export interface AircraftFlightSpec {
  role: AiRole | 'MULTIROLE' | 'AA';
  aircraftClass: AircraftClassId;
  tacticalRole?: TacticalAircraftRole;
  tacticalRoleKo?: string;
  classLabelKo: string;
  roleLabelKo: string;
  specialLabelKo: string;
  factionHint: 'WEST' | 'EAST' | 'BOTH';
  maxHp: number;
  cruiseSpeed: number;
  burnerSpeed: number;
  minSpeed: number; // stall speed (m/s)
  maxSpeed: number;
  accelRate: number; // acceleration responsiveness multiplier (1.0 = baseline)
  climbRate: number; // climb / thrust-to-weight pitch energy multiplier
  maxPosG: number;
  maxNegG: number;
  pitchRate: number;
  rollRate: number;
  yawRate: number;
  maxFuelKg: number;
  milFuelBurnPerSec: number;
  abFuelBurnPerSec: number;
  radarRange: number;
  radarFovCos: number;
  rcs: number; // radar signature multiplier (0.65 stealthy -> 2.1 heavy)
  vtolCapable: boolean;
  swingWing: boolean;
  thrustVectoring: boolean;
  carrierCapable: boolean;
  awacsRadius: number;
  tankerRadius: number;
  stallAoaDeg?: number;
  serviceCeilingM?: number;
  cd0?: number;
  inducedDragK?: number;
  wingLoadingFactor?: number;
  ecmPower?: number; // 0..1 electronic jamming capability
  radarPowerKw?: number;
}

export function getUnitClassMeta(unitType: UnitType): AircraftClassMeta {
  return getAircraftClassMeta(getAircraftFlightSpecs(unitType).aircraftClass);
}

export function getDefaultAiRoleForUnit(unitType: UnitType): AiRole {
  const spec = getAircraftFlightSpecs(unitType);
  if (spec.role === 'AA' || spec.role === 'MULTIROLE') return 'FIGHTER';
  return spec.role;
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
      maxFlares: 10,
      maxChaff: 10,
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
      maxFlares: 10,
      maxChaff: 10,
    },
    {
      id: 'F16_SEAD',
      unitType: 'F16',
      labelKo: 'SEAD 대레이더/타격형',
      descKo: '사이드와인더 ×2 · 암람 ×2 · AGM-88 함 ×4',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: 'AIM-120',
      maxRadarMissiles: 2,
      bombKind: 'HARM',
      maxBombs: 4,
      maxFlares: 10,
      maxChaff: 10,
    },
  ],
  FA18: [
    {
      id: 'FA18_CAP',
      unitType: 'FA18',
      labelKo: '함대 방공 (CAP)',
      descKo: '사이드와인더 ×4 · 암람 ×2',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 4,
      radarMissileKind: 'AIM-120',
      maxRadarMissiles: 2,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 10,
      maxChaff: 10,
    },
    {
      id: 'FA18_BVR',
      unitType: 'FA18',
      labelKo: '중거리 요격형',
      descKo: '사이드와인더 ×2 · 암람 ×6',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: 'AIM-120',
      maxRadarMissiles: 6,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 10,
      maxChaff: 10,
    },
    {
      id: 'FA18_STRIKE',
      unitType: 'FA18',
      labelKo: '전천후 타격형',
      descKo: '사이드와인더 ×2 · 암람 ×2 · 매버릭 ×4',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: 'AIM-120',
      maxRadarMissiles: 2,
      bombKind: 'AGM-65',
      maxBombs: 4,
      maxFlares: 10,
      maxChaff: 10,
    },
  ],
  FA18E: [
    {
      id: 'FA18E_CAP',
      unitType: 'FA18E',
      labelKo: '슈퍼 호넷 함대방공',
      descKo: '사이드와인더 ×4 · 암람 ×4',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 4,
      radarMissileKind: 'AIM-120',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 12,
      maxChaff: 12,
    },
    {
      id: 'FA18E_BVR',
      unitType: 'FA18E',
      labelKo: '미사일 트럭 BVR',
      descKo: '사이드와인더 ×2 · 암람 ×8',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: 'AIM-120',
      maxRadarMissiles: 8,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 12,
      maxChaff: 12,
    },
    {
      id: 'FA18E_STRIKE',
      unitType: 'FA18E',
      labelKo: '정밀 해상/지상 타격',
      descKo: '사이드와인더 ×2 · 암람 ×4 · JDAM ×4',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: 'AIM-120',
      maxRadarMissiles: 4,
      bombKind: 'JDAM',
      maxBombs: 4,
      maxFlares: 12,
      maxChaff: 12,
    },
  ],
  EA18G: [
    {
      id: 'EA18G_SEAD',
      unitType: 'EA18G',
      labelKo: '방공망 제압 (SEAD 전자전)',
      descKo: 'AIM-120D ×2 · AGM-88 HARM ×4 · AN/ALQ-99 재머',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: 'AIM-120',
      maxRadarMissiles: 2,
      bombKind: 'HARM',
      maxBombs: 4,
      maxFlares: 16,
      maxChaff: 26,
    },
    {
      id: 'EA18G_ESCORT',
      unitType: 'EA18G',
      labelKo: '편대 호위 전자교란형',
      descKo: 'AIM-120D ×4 · HARM ×2 · 고출력 ECM 보호막',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: 'AIM-120',
      maxRadarMissiles: 4,
      bombKind: 'HARM',
      maxBombs: 2,
      maxFlares: 18,
      maxChaff: 28,
    },
  ],
  A6: [
    {
      id: 'A6_STRIKE',
      unitType: 'A6',
      labelKo: '전천후 정밀폭격 (인트루더)',
      descKo: 'GBU-12 ×8 · AIM-9X ×2 · 대량 폭장',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'GBU-12',
      maxBombs: 8,
      maxFlares: 12,
      maxChaff: 14,
    },
    {
      id: 'A6_CARPET',
      unitType: 'A6',
      labelKo: '중폭장 융단폭격 (Mk-82)',
      descKo: 'Mk-82 무유도폭탄 ×16 · 저고도 침투',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'MK-82',
      maxBombs: 16,
      maxFlares: 12,
      maxChaff: 14,
    },
  ],
  EA6B: [
    {
      id: 'EA6B_JAMMER',
      unitType: 'EA6B',
      labelKo: '전자전 재밍 & SEAD (프라울러)',
      descKo: 'AGM-88 HARM ×4 · AN/ALQ-99 ×3 재밍 포드',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'HARM',
      maxBombs: 4,
      maxFlares: 18,
      maxChaff: 30,
    },
    {
      id: 'EA6B_STRIKE',
      unitType: 'EA6B',
      labelKo: '전천후 유도폭탄 전자전 타격',
      descKo: 'JDAM ×4 · 강화 채프/플레어 포드',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'JDAM',
      maxBombs: 4,
      maxFlares: 18,
      maxChaff: 30,
    },
  ],
  F14: [
    {
      id: 'F14_FLEET',
      unitType: 'F14',
      labelKo: '피닉스 장거리 요격',
      descKo: '사이드와인더 ×2 · AIM-54 피닉스 ×4',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: 'AIM-54',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 10,
      maxChaff: 10,
    },
    {
      id: 'F14_SPARROW',
      unitType: 'F14',
      labelKo: '함대 호위 CAP형',
      descKo: '사이드와인더 ×4 · AIM-7 스패로우 ×4',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 4,
      radarMissileKind: 'AIM-7',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 10,
      maxChaff: 10,
    },
    {
      id: 'F14_BOMB',
      unitType: 'F14',
      labelKo: '봄캣 정밀타격형',
      descKo: '사이드와인더 ×2 · 피닉스 ×2 · GBU-12 ×4',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: 'AIM-54',
      maxRadarMissiles: 2,
      bombKind: 'GBU-12',
      maxBombs: 4,
      maxFlares: 10,
      maxChaff: 10,
    },
  ],
  F15C: [
    {
      id: 'F15C_CAP',
      unitType: 'F15C',
      labelKo: '제공 우세 표준형',
      descKo: '사이드와인더 ×4 · 암람 ×4',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 4,
      radarMissileKind: 'AIM-120',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 12,
      maxChaff: 12,
    },
    {
      id: 'F15C_BVR',
      unitType: 'F15C',
      labelKo: 'BVR 풀로드 요격형',
      descKo: '사이드와인더 ×2 · 암람 ×6',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: 'AIM-120',
      maxRadarMissiles: 6,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 12,
      maxChaff: 12,
    },
    {
      id: 'F15C_DOGFIGHT',
      unitType: 'F15C',
      labelKo: '근접 기동전형',
      descKo: '사이드와인더 ×6 · 스패로우 ×2',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 6,
      radarMissileKind: 'AIM-7',
      maxRadarMissiles: 2,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 12,
      maxChaff: 12,
    },
  ],
  RAFALE: [
    {
      id: 'RAFALE_CAP',
      unitType: 'RAFALE',
      labelKo: '제공 전투형 (CAP)',
      descKo: '미카 IR ×4 · 미카 EM ×2',
      cannonWeapon: 'GIAT-30',
      irMissileKind: 'MICA-IR',
      maxIrMissiles: 4,
      radarMissileKind: 'MICA-EM',
      maxRadarMissiles: 2,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 12,
      maxChaff: 12,
    },
    {
      id: 'RAFALE_BVR',
      unitType: 'RAFALE',
      labelKo: '메테오 BVR 요격형',
      descKo: '미카 IR ×2 · 메테오 ×4',
      cannonWeapon: 'GIAT-30',
      irMissileKind: 'MICA-IR',
      maxIrMissiles: 2,
      radarMissileKind: 'METEOR',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 12,
      maxChaff: 12,
    },
    {
      id: 'RAFALE_OMNI',
      unitType: 'RAFALE',
      labelKo: '옴니롤 대함/정밀타격',
      descKo: '미카 IR ×2 · 메테오 ×2 · AASM 해머 ×6',
      cannonWeapon: 'GIAT-30',
      irMissileKind: 'MICA-IR',
      maxIrMissiles: 2,
      radarMissileKind: 'METEOR',
      maxRadarMissiles: 2,
      bombKind: 'AASM',
      maxBombs: 6,
      maxFlares: 12,
      maxChaff: 12,
    },
  ],
  TYPHOON: [
    {
      id: 'TYPHOON_CAP',
      unitType: 'TYPHOON',
      labelKo: '제공 요격형 (QRA)',
      descKo: '아이리스-T ×4 · 메테오 ×4',
      cannonWeapon: 'BK-27',
      irMissileKind: 'IRIS-T',
      maxIrMissiles: 4,
      radarMissileKind: 'METEOR',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 12,
      maxChaff: 12,
    },
    {
      id: 'TYPHOON_BVR',
      unitType: 'TYPHOON',
      labelKo: '장거리 BVR형',
      descKo: '아이리스-T ×2 · 메테오 ×6',
      cannonWeapon: 'BK-27',
      irMissileKind: 'IRIS-T',
      maxIrMissiles: 2,
      radarMissileKind: 'METEOR',
      maxRadarMissiles: 6,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 12,
      maxChaff: 12,
    },
    {
      id: 'TYPHOON_SWING',
      unitType: 'TYPHOON',
      labelKo: '스윙롤 정밀폭격형',
      descKo: '아이리스-T ×2 · 메테오 ×2 · 페이브웨이 IV ×4',
      cannonWeapon: 'BK-27',
      irMissileKind: 'IRIS-T',
      maxIrMissiles: 2,
      radarMissileKind: 'METEOR',
      maxRadarMissiles: 2,
      bombKind: 'PAVEWAY',
      maxBombs: 4,
      maxFlares: 12,
      maxChaff: 12,
    },
  ],
  GRIPEN: [
    {
      id: 'GRIPEN_CAP',
      unitType: 'GRIPEN',
      labelKo: '경량 요격형 (QRA)',
      descKo: '아이리스-T ×2 · 메테오 ×4',
      cannonWeapon: 'BK-27',
      irMissileKind: 'IRIS-T',
      maxIrMissiles: 2,
      radarMissileKind: 'METEOR',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 10,
      maxChaff: 12,
    },
    {
      id: 'GRIPEN_BVR',
      unitType: 'GRIPEN',
      labelKo: '북유럽 BVR형',
      descKo: '사이드와인더 ×2 · 암람 ×4',
      cannonWeapon: 'BK-27',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: 'AIM-120',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 10,
      maxChaff: 12,
    },
    {
      id: 'GRIPEN_STRIKE',
      unitType: 'GRIPEN',
      labelKo: '야전 다목적 타격형',
      descKo: '아이리스-T ×2 · 메테오 ×2 · 매버릭 ×4',
      cannonWeapon: 'BK-27',
      irMissileKind: 'IRIS-T',
      maxIrMissiles: 2,
      radarMissileKind: 'METEOR',
      maxRadarMissiles: 2,
      bombKind: 'AGM-65',
      maxBombs: 4,
      maxFlares: 10,
      maxChaff: 12,
    },
  ],
  M2000: [
    {
      id: 'M2000_CAP',
      unitType: 'M2000',
      labelKo: '프랑스 방공 요격형',
      descKo: '매직-2 ×2 · 슈퍼 530D ×2',
      cannonWeapon: 'DEFA-554',
      irMissileKind: 'MAGIC-2',
      maxIrMissiles: 2,
      radarMissileKind: 'SUPER-530D',
      maxRadarMissiles: 2,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 8,
      maxChaff: 8,
    },
    {
      id: 'M2000_MICA',
      unitType: 'M2000',
      labelKo: '미카 BVR 개수형 (-5F)',
      descKo: '매직-2 ×2 · 미카 EM ×4',
      cannonWeapon: 'DEFA-554',
      irMissileKind: 'MAGIC-2',
      maxIrMissiles: 2,
      radarMissileKind: 'MICA-EM',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 8,
      maxChaff: 8,
    },
    {
      id: 'M2000_EXOCET',
      unitType: 'M2000',
      labelKo: '엑조세 대함/타격형',
      descKo: '매직-2 ×2 · 엑조세 대함미사일 ×2',
      cannonWeapon: 'DEFA-554',
      irMissileKind: 'MAGIC-2',
      maxIrMissiles: 2,
      radarMissileKind: 'SUPER-530D',
      maxRadarMissiles: 1,
      bombKind: 'EXOCET',
      maxBombs: 2,
      maxFlares: 8,
      maxChaff: 8,
    },
  ],
  TORNADO: [
    {
      id: 'TORNADO_STRIKE',
      unitType: 'TORNADO',
      labelKo: '저고도 정밀폭격형 (IDS)',
      descKo: '아이리스-T ×2 · 페이브웨이 ×6',
      cannonWeapon: 'BK-27',
      irMissileKind: 'IRIS-T',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'PAVEWAY',
      maxBombs: 6,
      maxFlares: 10,
      maxChaff: 12,
    },
    {
      id: 'TORNADO_SEAD',
      unitType: 'TORNADO',
      labelKo: 'ECR 방공망 제압형',
      descKo: '사이드와인더 ×2 · AGM-88 함 ×4',
      cannonWeapon: 'BK-27',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'HARM',
      maxBombs: 4,
      maxFlares: 10,
      maxChaff: 12,
    },
    {
      id: 'TORNADO_CRUISE',
      unitType: 'TORNADO',
      labelKo: '원거리 순항타격형',
      descKo: '아이리스-T ×2 · 타우러스 순항미사일 ×2',
      cannonWeapon: 'BK-27',
      irMissileKind: 'IRIS-T',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'TAURUS',
      maxBombs: 2,
      maxFlares: 10,
      maxChaff: 12,
    },
  ],
  KF21: [
    {
      id: 'KF21_CAP',
      unitType: 'KF21',
      labelKo: '한국형 제공 전투형',
      descKo: '아이리스-T ×2 · 메테오 ×4',
      cannonWeapon: 'CANNON',
      irMissileKind: 'IRIS-T',
      maxIrMissiles: 2,
      radarMissileKind: 'METEOR',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 12,
      maxChaff: 14,
    },
    {
      id: 'KF21_BVR',
      unitType: 'KF21',
      labelKo: '미제 무장 BVR형',
      descKo: '사이드와인더 ×2 · 암람 ×4',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: 'AIM-120',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 12,
      maxChaff: 14,
    },
    {
      id: 'KF21_STRIKE',
      unitType: 'KF21',
      labelKo: '장거리 정밀타격형',
      descKo: '아이리스-T ×2 · 메테오 ×2 · 타우러스 ×2',
      cannonWeapon: 'CANNON',
      irMissileKind: 'IRIS-T',
      maxIrMissiles: 2,
      radarMissileKind: 'METEOR',
      maxRadarMissiles: 2,
      bombKind: 'TAURUS',
      maxBombs: 2,
      maxFlares: 12,
      maxChaff: 14,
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
      maxFlares: 14,
      maxChaff: 8,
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
      maxFlares: 14,
      maxChaff: 8,
    },
    {
      id: 'A10_PRECISION',
      unitType: 'A10',
      labelKo: '정밀 대지 타격형',
      descKo: '사이드와인더 ×2 · 매버릭 ×6',
      cannonWeapon: 'GAU-8',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'AGM-65',
      maxBombs: 6,
      maxFlares: 14,
      maxChaff: 8,
    },
  ],
  AV8B: [
    {
      id: 'AV8B_CAS',
      unitType: 'AV8B',
      labelKo: '해병 수직이착륙 지원형',
      descKo: '사이드와인더 ×2 · Mk.82 ×6',
      cannonWeapon: 'GAU-12',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'MK-82',
      maxBombs: 6,
      maxFlares: 10,
      maxChaff: 8,
    },
    {
      id: 'AV8B_CAP',
      unitType: 'AV8B',
      labelKo: '해리어 II+ 레이더 요격',
      descKo: '사이드와인더 ×4 · 암람 ×2',
      cannonWeapon: 'GAU-12',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 4,
      radarMissileKind: 'AIM-120',
      maxRadarMissiles: 2,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 10,
      maxChaff: 8,
    },
    {
      id: 'AV8B_MAV',
      unitType: 'AV8B',
      labelKo: '매버릭 정밀타격형',
      descKo: '사이드와인더 ×2 · 매버릭 ×4',
      cannonWeapon: 'GAU-12',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'AGM-65',
      maxBombs: 4,
      maxFlares: 10,
      maxChaff: 8,
    },
  ],
  B52: [
    {
      id: 'B52_CARPET',
      unitType: 'B52',
      labelKo: '전략 융단 폭격형',
      descKo: 'Mk.82 500lb ×18 · M61 방어기관포',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'MK-82',
      maxBombs: 18,
      maxFlares: 16,
      maxChaff: 20,
    },
    {
      id: 'B52_PRECISION',
      unitType: 'B52',
      labelKo: '정밀 유도 폭격형',
      descKo: 'JDAM 정밀폭탄 ×10 · M61 방어기관포',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'JDAM',
      maxBombs: 10,
      maxFlares: 16,
      maxChaff: 20,
    },
    {
      id: 'B52_STANDOFF',
      unitType: 'B52',
      labelKo: '원거리 순항미사일형',
      descKo: 'AGM-86 순항미사일 ×8 · M61 방어기관포',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'AGM-86',
      maxBombs: 8,
      maxFlares: 16,
      maxChaff: 20,
    },
  ],
  E3: [
    {
      id: 'E3_AWACS',
      unitType: 'E3',
      labelKo: '공중조기경보 통제기',
      descKo: '아군 전구 레이더 데이터링크 · 플레어/채프 대량 탑재',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 24,
      maxChaff: 28,
    },
  ],
  KC135: [
    {
      id: 'KC135_TANKER',
      unitType: 'KC135',
      labelKo: '공중급유 통제기',
      descKo: '근접 아군기 공중급유 · 대용량 기만체 탑재',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 20,
      maxChaff: 20,
    },
  ],
  MIG29: [
    {
      id: 'MIG29_CAP',
      unitType: 'MIG29',
      labelKo: '전선 방공 근접전형',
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
      id: 'MIG29_SMT',
      unitType: 'MIG29',
      labelKo: 'SMT BVR 요격형',
      descKo: 'R-73 아처 ×2 · R-77 애더 ×4',
      cannonWeapon: 'GSH-30-1',
      irMissileKind: 'R-73',
      maxIrMissiles: 2,
      radarMissileKind: 'R-77',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 8,
      maxChaff: 8,
    },
    {
      id: 'MIG29_STRIKE',
      unitType: 'MIG29',
      labelKo: '다목적 전술폭격형',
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
      maxFlares: 10,
      maxChaff: 10,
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
      maxFlares: 10,
      maxChaff: 10,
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
      maxFlares: 10,
      maxChaff: 10,
    },
  ],
  SU30SM: [
    {
      id: 'SU30SM_CAP',
      unitType: 'SU30SM',
      labelKo: '추력편향 제공 우세형',
      descKo: 'R-73 ×4 · R-77-1 ×4',
      cannonWeapon: 'GSH-30-1',
      irMissileKind: 'R-73',
      maxIrMissiles: 4,
      radarMissileKind: 'R-77-1',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 12,
      maxChaff: 12,
    },
    {
      id: 'SU30SM_SEAD',
      unitType: 'SU30SM',
      labelKo: '대함/대레이더 타격형',
      descKo: 'R-73 ×2 · R-77-1 ×2 · Kh-31P ×4',
      cannonWeapon: 'GSH-30-1',
      irMissileKind: 'R-73',
      maxIrMissiles: 2,
      radarMissileKind: 'R-77-1',
      maxRadarMissiles: 2,
      bombKind: 'KH-31',
      maxBombs: 4,
      maxFlares: 12,
      maxChaff: 12,
    },
    {
      id: 'SU30SM_STRIKE',
      unitType: 'SU30SM',
      labelKo: 'KAB-500 정밀폭격형',
      descKo: 'R-73 ×2 · R-27ER ×2 · KAB-500 ×4',
      cannonWeapon: 'GSH-30-1',
      irMissileKind: 'R-73',
      maxIrMissiles: 2,
      radarMissileKind: 'R-27ER',
      maxRadarMissiles: 2,
      bombKind: 'KAB-500',
      maxBombs: 4,
      maxFlares: 12,
      maxChaff: 12,
    },
  ],
  SU34: [
    {
      id: 'SU34_STRIKE',
      unitType: 'SU34',
      labelKo: '전선 정밀타격형',
      descKo: 'R-73 ×2 · R-77 ×2 · KAB-500 ×6',
      cannonWeapon: 'GSH-30-1',
      irMissileKind: 'R-73',
      maxIrMissiles: 2,
      radarMissileKind: 'R-77',
      maxRadarMissiles: 2,
      bombKind: 'KAB-500',
      maxBombs: 6,
      maxFlares: 14,
      maxChaff: 14,
    },
    {
      id: 'SU34_CARPET',
      unitType: 'SU34',
      labelKo: '중폭장 융단폭격형',
      descKo: 'R-73 ×2 · FAB-250 ×12',
      cannonWeapon: 'GSH-30-1',
      irMissileKind: 'R-73',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'FAB-250',
      maxBombs: 12,
      maxFlares: 14,
      maxChaff: 14,
    },
    {
      id: 'SU34_STANDOFF',
      unitType: 'SU34',
      labelKo: 'Kh-31 대함/방공 제압형',
      descKo: 'R-73 ×2 · R-77 ×2 · Kh-31P ×4',
      cannonWeapon: 'GSH-30-1',
      irMissileKind: 'R-73',
      maxIrMissiles: 2,
      radarMissileKind: 'R-77',
      maxRadarMissiles: 2,
      bombKind: 'KH-31',
      maxBombs: 4,
      maxFlares: 14,
      maxChaff: 14,
    },
  ],
  SU35S: [
    {
      id: 'SU35S_CAP',
      unitType: 'SU35S',
      labelKo: '초기동 제공 우세형',
      descKo: 'R-73 ×4 · R-77-1 ×4',
      cannonWeapon: 'GSH-30-1',
      irMissileKind: 'R-73',
      maxIrMissiles: 4,
      radarMissileKind: 'R-77-1',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 14,
      maxChaff: 14,
    },
    {
      id: 'SU35S_BVR',
      unitType: 'SU35S',
      labelKo: 'R-37M 초장거리 요격형',
      descKo: 'R-73 ×2 · R-37M ×4',
      cannonWeapon: 'GSH-30-1',
      irMissileKind: 'R-73',
      maxIrMissiles: 2,
      radarMissileKind: 'R-37M',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 14,
      maxChaff: 14,
    },
    {
      id: 'SU35S_OMNI',
      unitType: 'SU35S',
      labelKo: '이르비스-E 다목적형',
      descKo: 'R-73 ×2 · R-77-1 ×2 · KAB-500 ×4',
      cannonWeapon: 'GSH-30-1',
      irMissileKind: 'R-73',
      maxIrMissiles: 2,
      radarMissileKind: 'R-77-1',
      maxRadarMissiles: 2,
      bombKind: 'KAB-500',
      maxBombs: 4,
      maxFlares: 14,
      maxChaff: 14,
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
      maxFlares: 10,
      maxChaff: 12,
    },
    {
      id: 'MIG31_HEAVY',
      unitType: 'MIG31',
      labelKo: '고고도 초장거리 요격',
      descKo: 'R-40TD 아크리드 ×2 · R-37M ×4',
      cannonWeapon: 'GSH-6-23',
      irMissileKind: 'R-40TD',
      maxIrMissiles: 2,
      radarMissileKind: 'R-37M',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 10,
      maxChaff: 12,
    },
    {
      id: 'MIG31_R77',
      unitType: 'MIG31',
      labelKo: '능동 레이더 BVR형',
      descKo: 'R-73 아처 ×2 · R-77-1 ×4',
      cannonWeapon: 'GSH-6-23',
      irMissileKind: 'R-73',
      maxIrMissiles: 2,
      radarMissileKind: 'R-77-1',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 10,
      maxChaff: 12,
    },
  ],
  F22: [
    {
      id: 'F22_CAP',
      unitType: 'F22',
      labelKo: '스텔스 제공 우세형 (내부 무장창)',
      descKo: 'AIM-9X ×2 · AIM-120D 암람 ×6',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: 'AIM-120',
      maxRadarMissiles: 6,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 14,
      maxChaff: 14,
    },
    {
      id: 'F22_BVR',
      unitType: 'F22',
      labelKo: '스텔스 BVR 암살형',
      descKo: 'AIM-9X ×2 · AIM-120D ×8',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: 'AIM-120',
      maxRadarMissiles: 8,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 14,
      maxChaff: 14,
    },
    {
      id: 'F22_STRIKE',
      unitType: 'F22',
      labelKo: '은밀 정밀타격형 (JDAM)',
      descKo: 'AIM-9X ×2 · AIM-120D ×2 · JDAM ×2',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: 'AIM-120',
      maxRadarMissiles: 2,
      bombKind: 'JDAM',
      maxBombs: 2,
      maxFlares: 14,
      maxChaff: 14,
    },
  ],
  SU57: [
    {
      id: 'SU57_CAP',
      unitType: 'SU57',
      labelKo: '5세대 스텔스 제공형',
      descKo: 'R-73 ×2 · R-77M ×6',
      cannonWeapon: 'GSH-30-1',
      irMissileKind: 'R-73',
      maxIrMissiles: 2,
      radarMissileKind: 'R-77-1',
      maxRadarMissiles: 6,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 14,
      maxChaff: 14,
    },
    {
      id: 'SU57_BVR',
      unitType: 'SU57',
      labelKo: 'R-37M 스텔스 장거리 요격',
      descKo: 'R-73 ×2 · R-37M ×4',
      cannonWeapon: 'GSH-30-1',
      irMissileKind: 'R-73',
      maxIrMissiles: 2,
      radarMissileKind: 'R-37M',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 14,
      maxChaff: 14,
    },
    {
      id: 'SU57_STRIKE',
      unitType: 'SU57',
      labelKo: '은밀 다목적 타격형',
      descKo: 'R-73 ×2 · R-77-1 ×2 · KAB-500 ×4',
      cannonWeapon: 'GSH-30-1',
      irMissileKind: 'R-73',
      maxIrMissiles: 2,
      radarMissileKind: 'R-77-1',
      maxRadarMissiles: 2,
      bombKind: 'KAB-500',
      maxBombs: 4,
      maxFlares: 14,
      maxChaff: 14,
    },
  ],
  SU24: [
    {
      id: 'SU24_PRECISION',
      unitType: 'SU24',
      labelKo: '가변익 정밀 타격형',
      descKo: 'R-73 ×2 · KAB-500 ×8',
      cannonWeapon: 'GSH-6-23',
      irMissileKind: 'R-73',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'KAB-500',
      maxBombs: 8,
      maxFlares: 12,
      maxChaff: 12,
    },
    {
      id: 'SU24_CARPET',
      unitType: 'SU24',
      labelKo: '초음속 융단폭격형',
      descKo: 'R-73 ×2 · FAB-250 ×16',
      cannonWeapon: 'GSH-6-23',
      irMissileKind: 'R-73',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'FAB-250',
      maxBombs: 16,
      maxFlares: 12,
      maxChaff: 12,
    },
    {
      id: 'SU24_SEAD',
      unitType: 'SU24',
      labelKo: 'Kh-31 대함/SEAD 타격형',
      descKo: 'R-73 ×2 · Kh-31P ×6',
      cannonWeapon: 'GSH-6-23',
      irMissileKind: 'R-73',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'KH-31',
      maxBombs: 6,
      maxFlares: 12,
      maxChaff: 12,
    },
  ],
  F117: [
    {
      id: 'F117_PAVEWAY',
      unitType: 'F117',
      labelKo: '은밀 레이저 정밀폭격 (내부 무장창)',
      descKo: 'GBU-12 페이브웨이 ×2 (초저피탐 스텔스)',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'GBU-12',
      maxBombs: 2,
      maxFlares: 8,
      maxChaff: 12,
    },
    {
      id: 'F117_JDAM',
      unitType: 'F117',
      labelKo: '정밀 지휘소 타격형 (JDAM)',
      descKo: 'GBU-31 JDAM ×2 (방공망 회피 야간 침투)',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'JDAM',
      maxBombs: 2,
      maxFlares: 8,
      maxChaff: 12,
    },
  ],
  F35: [
    {
      id: 'F35_STEALTH',
      unitType: 'F35',
      labelKo: '5세대 스텔스 제공형 (내부 무장창)',
      descKo: 'GAU-22 25mm · AIM-9X ×2 · AIM-120 ×4 · JDAM ×2',
      cannonWeapon: 'GAU-12',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: 'AIM-120',
      maxRadarMissiles: 4,
      bombKind: 'JDAM',
      maxBombs: 2,
      maxFlares: 14,
      maxChaff: 14,
    },
    {
      id: 'F35_BEAST',
      unitType: 'F35',
      labelKo: '비스트 모드 중무장 타격형',
      descKo: 'GAU-22 25mm · AIM-9X ×2 · AIM-120 ×2 · JDAM ×8',
      cannonWeapon: 'GAU-12',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: 'AIM-120',
      maxRadarMissiles: 2,
      bombKind: 'JDAM',
      maxBombs: 8,
      maxFlares: 14,
      maxChaff: 14,
    },
  ],
  J20: [
    {
      id: 'J20_CAP',
      unitType: 'J20',
      labelKo: '장거리 스텔스 제공형',
      descKo: 'GSh-30-1 30mm · PL-10 ×4 · PL-15 ×6',
      cannonWeapon: 'GSH-30-1',
      irMissileKind: 'PL-10',
      maxIrMissiles: 4,
      radarMissileKind: 'PL-15',
      maxRadarMissiles: 6,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 16,
      maxChaff: 16,
    },
    {
      id: 'J20_STRIKE',
      unitType: 'J20',
      labelKo: '스텔스 다목적 타격형',
      descKo: 'GSh-30-1 30mm · PL-10 ×2 · PL-15 ×4 · KAB-500 ×6',
      cannonWeapon: 'GSH-30-1',
      irMissileKind: 'PL-10',
      maxIrMissiles: 2,
      radarMissileKind: 'PL-15',
      maxRadarMissiles: 4,
      bombKind: 'KAB-500',
      maxBombs: 6,
      maxFlares: 14,
      maxChaff: 14,
    },
  ],
  F15E: [
    {
      id: 'F15E_STRIKE',
      unitType: 'F15E',
      labelKo: '전천후 정밀타격형 (스트라이크 이글)',
      descKo: 'M61 20mm · AIM-9X ×2 · AIM-120C ×2 · GBU-28 ×4',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: 'AIM-120C',
      maxRadarMissiles: 2,
      bombKind: 'GBU-28',
      maxBombs: 4,
      maxFlares: 16,
      maxChaff: 16,
    },
    {
      id: 'F15E_STANDOFF',
      unitType: 'F15E',
      labelKo: '장거리 JASSM 순항타격형',
      descKo: 'M61 20mm · AIM-9X ×2 · AIM-120 ×4 · AGM-158 ×6',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: 'AIM-120',
      maxRadarMissiles: 4,
      bombKind: 'AGM-158',
      maxBombs: 6,
      maxFlares: 16,
      maxChaff: 16,
    },
  ],
  B2: [
    {
      id: 'B2_JDAM',
      unitType: 'B2',
      labelKo: '전익 스텔스 정밀폭격 (내부 로터리)',
      descKo: 'GBU-31 JDAM ×16 (최강 스텔스 RCS 0.06)',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'JDAM',
      maxBombs: 16,
      maxFlares: 18,
      maxChaff: 24,
    },
    {
      id: 'B2_STANDOFF',
      unitType: 'B2',
      labelKo: 'JASSM-ER 장거리 순항타격',
      descKo: 'AGM-158 JASSM-ER ×12 · 초은밀 스탠드오프',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'AGM-158',
      maxBombs: 12,
      maxFlares: 18,
      maxChaff: 24,
    },
    {
      id: 'B2_MOP',
      unitType: 'B2',
      labelKo: '초대형 관통 벙커버스터',
      descKo: 'GBU-28 5,000lb ×8 · 지하 지휘소 초토화',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'GBU-28',
      maxBombs: 8,
      maxFlares: 18,
      maxChaff: 24,
    },
  ],
  B21: [
    {
      id: 'B21_RAIDER',
      unitType: 'B21',
      labelKo: '차세대 전익 스텔스 침투타격',
      descKo: 'AGM-158 JASSM-ER ×14 (극초저RCS 0.04)',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'AGM-158',
      maxBombs: 14,
      maxFlares: 24,
      maxChaff: 30,
    },
    {
      id: 'B21_DEEP',
      unitType: 'B21',
      labelKo: '전략 특수관통폭격 (B61)',
      descKo: 'B61 전략 관통 특수폭탄 ×6 · 최강 단일 화력',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'B-61',
      maxBombs: 6,
      maxFlares: 24,
      maxChaff: 30,
    },
  ],
  B1B: [
    {
      id: 'B1B_LANCER',
      unitType: 'B1B',
      labelKo: '초음속 가변익 장거리 순항폭격',
      descKo: 'AGM-158 JASSM-ER ×16 · 초저공 침투',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'AGM-158',
      maxBombs: 16,
      maxFlares: 24,
      maxChaff: 24,
    },
    {
      id: 'B1B_HEAVY',
      unitType: 'B1B',
      labelKo: '대용량 JDAM 정밀폭격형',
      descKo: 'GBU-31 JDAM ×22 · 폭격 극대화',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'JDAM',
      maxBombs: 22,
      maxFlares: 24,
      maxChaff: 24,
    },
  ],
  B36: [
    {
      id: 'B36_HEAVY',
      unitType: 'B36',
      labelKo: '초대형 전략 융단폭격 (피스메이커)',
      descKo: '20mm 방어포탑 · Mk.84 2,000lb 중폭탄 ×24',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'MK-84',
      maxBombs: 24,
      maxFlares: 24,
      maxChaff: 24,
    },
    {
      id: 'B36_STRATEGIC',
      unitType: 'B36',
      labelKo: '초대형 특수폭격 사양',
      descKo: '20mm 방어포탑 · B61 전략 특수폭탄 ×4',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'B-61',
      maxBombs: 4,
      maxFlares: 24,
      maxChaff: 24,
    },
  ],
  TU160: [
    {
      id: 'TU160_CRUISE',
      unitType: 'TU160',
      labelKo: '초음속 전략 미사일 폭격 (블랙잭)',
      descKo: 'Kh-101 전략 순항미사일 ×12 · 마하 2+ 질주',
      cannonWeapon: 'GSH-6-23',
      irMissileKind: 'R-73',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'KH-101',
      maxBombs: 12,
      maxFlares: 22,
      maxChaff: 22,
    },
    {
      id: 'TU160_CARPET',
      unitType: 'TU160',
      labelKo: '대형 고폭 융단폭격형',
      descKo: 'KAB-500 정밀폭탄 ×20',
      cannonWeapon: 'GSH-6-23',
      irMissileKind: 'R-73',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'KAB-500',
      maxBombs: 20,
      maxFlares: 22,
      maxChaff: 22,
    },
  ],
  AC130: [
    {
      id: 'AC130_GUNSHIP',
      unitType: 'AC130',
      labelKo: '지상화력지원 건쉽 (고스트라이더)',
      descKo: 'M102 105mm 곡사포 · AIM-9X ×2 · GBU-39 SDB ×12',
      cannonWeapon: 'M102-105MM',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'GBU-39',
      maxBombs: 12,
      maxFlares: 36,
      maxChaff: 24,
    },
    {
      id: 'AC130_MAVERICK',
      unitType: 'AC130',
      labelKo: '대기갑 매버릭 화력지원형',
      descKo: 'GAU-8 30mm · AGM-65 매버릭 ×8 · 정밀포격',
      cannonWeapon: 'GAU-8',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'AGM-65',
      maxBombs: 8,
      maxFlares: 36,
      maxChaff: 24,
    },
  ],
  C17: [
    {
      id: 'C17_AIRLIFT',
      unitType: 'C17',
      labelKo: '전략 수송 / 래피드 드래곤',
      descKo: 'AGM-158 JASSM-ER 팔레트 ×18 · 초대형 플레어',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'AGM-158',
      maxBombs: 18,
      maxFlares: 48,
      maxChaff: 36,
    },
    {
      id: 'C17_BOMB',
      unitType: 'C17',
      labelKo: '대량 투하 화력지원형',
      descKo: 'Mk.84 2,000lb 중폭탄 ×16 · 높은 생존성',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'MK-84',
      maxBombs: 16,
      maxFlares: 48,
      maxChaff: 36,
    },
  ],
  C130: [
    {
      id: 'C130_SUPPORT',
      unitType: 'C130',
      labelKo: '전술 수송 / 저공 지원형',
      descKo: 'GAU-12 25mm · GBU-39 SDB ×12 · 대량 기만체',
      cannonWeapon: 'GAU-12',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'GBU-39',
      maxBombs: 12,
      maxFlares: 36,
      maxChaff: 24,
    },
  ],
  P51: [
    {
      id: 'P51_FIGHTER',
      unitType: 'P51',
      labelKo: 'WWII 호위 제공기 (머스탱)',
      descKo: 'M2 12.7mm ×6 · 고기동 프로펠러 도그파이터',
      cannonWeapon: 'M2-50CAL',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'MK-82',
      maxBombs: 2,
      maxFlares: 4,
      maxChaff: 4,
    },
    {
      id: 'P51_ROCKET',
      unitType: 'P51',
      labelKo: '지상공격 로켓 장착형',
      descKo: 'M2 12.7mm ×6 · 히드라-70 로켓 ×8',
      cannonWeapon: 'M2-50CAL',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 0,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'HYDRA-70',
      maxBombs: 8,
      maxFlares: 4,
      maxChaff: 4,
    },
  ],
  V22: [
    {
      id: 'V22_ASSAULT',
      unitType: 'V22',
      labelKo: '틸트로터 수직이착륙 강습형',
      descKo: 'GAU-12 25mm · AIM-9X ×2 · 히드라-70 ×8',
      cannonWeapon: 'GAU-12',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'HYDRA-70',
      maxBombs: 8,
      maxFlares: 24,
      maxChaff: 16,
    },
    {
      id: 'V22_HELLFIRE',
      unitType: 'V22',
      labelKo: '대기갑 정밀지원 오스프리',
      descKo: 'M230 30mm · AGM-114 헬파이어 ×6',
      cannonWeapon: 'M230-30MM',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'AGM-114',
      maxBombs: 6,
      maxFlares: 24,
      maxChaff: 16,
    },
  ],
  AH64: [
    {
      id: 'AH64_TANKBUSTER',
      unitType: 'AH64',
      labelKo: '대기갑 롱보우 아파치',
      descKo: 'M230 30mm 체인건 · 스팅어 ×2 · 헬파이어 ×16',
      cannonWeapon: 'M230-30MM',
      irMissileKind: 'STINGER',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'AGM-114',
      maxBombs: 16,
      maxFlares: 20,
      maxChaff: 12,
    },
    {
      id: 'AH64_CAS',
      unitType: 'AH64',
      labelKo: '근접항공지원 로켓형',
      descKo: 'M230 30mm · 스팅어 ×4 · 히드라-70 ×16',
      cannonWeapon: 'M230-30MM',
      irMissileKind: 'STINGER',
      maxIrMissiles: 4,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'HYDRA-70',
      maxBombs: 16,
      maxFlares: 20,
      maxChaff: 12,
    },
  ],
  SU25: [
    {
      id: 'SU25_CAS',
      unitType: 'SU25',
      labelKo: '장갑 근접지원기 (프로그풋)',
      descKo: 'GSh-30-1 30mm · R-73 ×2 · KAB-500 ×8',
      cannonWeapon: 'GSH-30-1',
      irMissileKind: 'R-73',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'KAB-500',
      maxBombs: 8,
      maxFlares: 24,
      maxChaff: 16,
    },
    {
      id: 'SU25_ROCKET',
      unitType: 'SU25',
      labelKo: '저공 로켓 제압형',
      descKo: 'GSh-30-1 30mm · R-73 ×2 · 히드라급 로켓 ×16',
      cannonWeapon: 'GSH-30-1',
      irMissileKind: 'R-73',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'HYDRA-70',
      maxBombs: 16,
      maxFlares: 24,
      maxChaff: 16,
    },
  ],
  MIG21: [
    {
      id: 'MIG21_INTERCEPT',
      unitType: 'MIG21',
      labelKo: '경량 초음속 요격기 (피시베드)',
      descKo: 'GSh-6-23 23mm · R-73 ×4 · 고가속 델타익',
      cannonWeapon: 'GSH-6-23',
      irMissileKind: 'R-73',
      maxIrMissiles: 4,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 8,
      maxChaff: 8,
    },
    {
      id: 'MIG21_GROUND',
      unitType: 'MIG21',
      labelKo: '고속 폭격형',
      descKo: 'GSh-6-23 23mm · R-73 ×2 · FAB-250 ×4',
      cannonWeapon: 'GSH-6-23',
      irMissileKind: 'R-73',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'FAB-250',
      maxBombs: 4,
      maxFlares: 8,
      maxChaff: 8,
    },
  ],
  MQ9: [
    {
      id: 'MQ9_STRIKE',
      unitType: 'MQ9',
      labelKo: '장시간 체공 무인공격기 (리퍼)',
      descKo: 'AGM-114 헬파이어 ×8 · 초저RCS 정찰타격',
      cannonWeapon: 'M2-50CAL',
      irMissileKind: 'STINGER',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'AGM-114',
      maxBombs: 8,
      maxFlares: 8,
      maxChaff: 8,
    },
    {
      id: 'MQ9_SDB',
      unitType: 'MQ9',
      labelKo: '소구경 정밀폭탄 무장형',
      descKo: 'GBU-39 SDB ×8 · 초정밀 활공타격',
      cannonWeapon: 'M2-50CAL',
      irMissileKind: 'STINGER',
      maxIrMissiles: 2,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: 'GBU-39',
      maxBombs: 8,
      maxFlares: 8,
      maxChaff: 8,
    },
  ],
  F4E: [
    {
      id: 'F4E_INTERCEPT',
      unitType: 'F4E',
      labelKo: '냉전기 중전투기 스패로우 요격형',
      descKo: 'M61 발칸 20mm · AIM-9X ×4 · AIM-7 ×4',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 4,
      radarMissileKind: 'AIM-7',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 10,
      maxChaff: 10,
    },
    {
      id: 'F4E_STRIKE',
      unitType: 'F4E',
      labelKo: '와일드 위즐 전폭기형',
      descKo: 'M61 발칸 · AIM-9X ×2 · AIM-7 ×2 · Mk.82 ×8',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: 'AIM-7',
      maxRadarMissiles: 2,
      bombKind: 'MK-82',
      maxBombs: 8,
      maxFlares: 10,
      maxChaff: 10,
    },
  ],
  SR71: [
    {
      id: 'SR71_YF12_INTERCEPT',
      unitType: 'SR71',
      labelKo: '마하 3.3 초고고도 전략 요격형 (YF-12 사양)',
      descKo: 'AIM-54 피닉스 ×4 · 극초고속 정찰/요격',
      cannonWeapon: 'CANNON',
      irMissileKind: 'AIM-9X',
      maxIrMissiles: 2,
      radarMissileKind: 'AIM-54',
      maxRadarMissiles: 4,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 14,
      maxChaff: 18,
    },
  ],
  AA_VEHICLE: [
    {
      id: 'AA_STD',
      unitType: 'AA_VEHICLE',
      labelKo: '표준 게파르트 방공체계',
      descKo: '35mm 오리콘 대공포 · 표준 SAM ×4',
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
    {
      id: 'AA_PANTSIR',
      unitType: 'AA_VEHICLE',
      labelKo: '판치르-S1 복합 방공체계',
      descKo: '30mm 2A38M CIWS · 판치르 57E6 SAM ×8',
      cannonWeapon: 'AK630_30MM',
      irMissileKind: 'PANTSIR-57E6',
      maxIrMissiles: 8,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 0,
      maxChaff: 0,
    },
    {
      id: 'AA_PATRIOT',
      unitType: 'AA_VEHICLE',
      labelKo: '패트리어트 PAC-3 MSE 포대',
      descKo: '20mm 근접방어포 · PAC-3 MSE ×6 (초장거리)',
      cannonWeapon: 'VULCAN-20-AA',
      irMissileKind: 'PATRIOT-PAC3',
      maxIrMissiles: 6,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 0,
      maxChaff: 0,
    },
    {
      id: 'AA_S400',
      unitType: 'AA_VEHICLE',
      labelKo: 'S-400 트리움프 장거리 방공',
      descKo: '30mm AK-630 CIWS · S-400 48N6DM ×4',
      cannonWeapon: 'AK630_30MM',
      irMissileKind: 'S-400',
      maxIrMissiles: 4,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 0,
      maxChaff: 0,
    },
    {
      id: 'AA_NASAMS',
      unitType: 'AA_VEHICLE',
      labelKo: 'NASAMS 중거리 방공포대',
      descKo: '35mm 오리콘 · NASAMS AMRAAM ×6',
      cannonWeapon: 'FLAK_35MM',
      irMissileKind: 'NASAMS-AMRAAM',
      maxIrMissiles: 6,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 0,
      maxChaff: 0,
    },
    {
      id: 'AA_IRONDOME',
      unitType: 'AA_VEHICLE',
      labelKo: '아이언돔 근접 요격체계',
      descKo: '40mm 보포스 L/70 · 타미르 요격미사일 ×10',
      cannonWeapon: 'BOFORS_40MM',
      irMissileKind: 'IRON-DOME',
      maxIrMissiles: 10,
      radarMissileKind: null,
      maxRadarMissiles: 0,
      bombKind: null,
      maxBombs: 0,
      maxFlares: 0,
      maxChaff: 0,
    },
    {
      id: 'AA_HEAVY_FLAK',
      unitType: 'AA_VEHICLE',
      labelKo: '88mm 시한신관 중고사포',
      descKo: '88mm 초광역 폭발포탄 · 미스트랄 SAM ×4',
      cannonWeapon: 'FLAK_88MM',
      irMissileKind: 'MISTRAL',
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
    case 'GAU-12':
      return 'GAU-12 이퀄라이저 25mm';
    case 'DEFA-554':
      return 'DEFA 554 30mm';
    case 'GSH-30-1':
      return 'GSh-30-1 30mm';
    case 'GSH-6-23':
      return 'GSh-6-23 23mm';
    case 'BK-27':
      return '마우저 BK-27 27mm';
    case 'GIAT-30':
      return 'GIAT 30M791 30mm';
    case 'FLAK_35MM':
      return '35mm 오리콘 대공기관포';
    case 'VULCAN-20-AA':
      return '20mm 팰랭스/벌컨 대공포';
    case 'AK630_30MM':
      return '30mm 2A38M/AK-630 CIWS';
    case 'BOFORS_40MM':
      return '40mm 보포스 L/70 대공포';
    case 'FLAK_88MM':
      return '88mm 시한신관 중고사포';
    case 'M2-50CAL':
      return 'M2 브라우닝 12.7mm ×6';
    case 'ADEN-30':
      return 'ADEN 30mm 중기관포';
    case 'M230-30MM':
      return 'M230 30mm 체인건';
    case 'M102-105MM':
      return 'M102 105mm 건쉽 곡사포';
    case 'AIM-9X':
      return 'AIM-9X 사이드와인더';
    case 'AIM-120':
      return 'AIM-120D 암람';
    case 'AIM-120C':
      return 'AIM-120C-7 암람';
    case 'AIM-260':
      return 'AIM-260 JATM 차세대 BVR';
    case 'AIM-7':
      return 'AIM-7 스패로우';
    case 'AIM-54':
      return 'AIM-54 피닉스';
    case 'IRIS-T':
      return 'IRIS-T 단거리 공대공';
    case 'METEOR':
      return 'MBDA 메테오 장거리';
    case 'MICA-IR':
      return '미카 IR 적외선';
    case 'MICA-EM':
      return '미카 EM 레이더';
    case 'MAGIC-2':
      return 'R.550 매직-2';
    case 'SUPER-530D':
      return '슈퍼 530D 반능동';
    case 'PL-10':
      return 'PL-10 광각 적외선';
    case 'PL-15':
      return 'PL-15 초장거리 AESA';
    case 'PYTHON-5':
      return '파이썬-5 고기동 IIR';
    case 'R-73':
      return 'R-73 아처';
    case 'R-27ER':
      return 'R-27ER 알라모';
    case 'R-27T':
      return 'R-27T 알라모 적외선';
    case 'R-33':
      return 'R-33 아모스';
    case 'R-77':
      return 'R-77 애더';
    case 'R-77-1':
      return 'R-77-1 개량형 애더';
    case 'R-37M':
      return 'R-37M 초장거리 요격';
    case 'R-40TD':
      return 'R-40TD 아크리드';
    case 'STINGER':
      return 'FIM-92 스팅어 MANPADS';
    case 'IGLA-S':
      return '9K338 이글라-S MANPADS';
    case 'MISTRAL':
      return '미스트랄 근거리 SAM';
    case 'IRON-DOME':
      return '아이언돔 타미르 요격미사일';
    case 'PANTSIR-57E6':
      return '판치르 57E6 초음속 SAM';
    case 'NASAMS-AMRAAM':
      return 'NASAMS 지상형 AMRAAM';
    case 'PATRIOT-PAC3':
      return '패트리어트 PAC-3 MSE';
    case 'SM-6':
      return 'RIM-174 SM-6 이지스 SAM';
    case 'S-400':
      return 'S-400 트리움프 (48N6DM)';
    case 'MK-82':
      return 'Mk.82 500lb 폭탄';
    case 'MK-84':
      return 'Mk.84 2,000lb 중폭탄';
    case 'GBU-12':
      return 'GBU-12 페이브웨이';
    case 'GBU-28':
      return 'GBU-28 5,000lb 벙커버스터';
    case 'GBU-39':
      return 'GBU-39 SDB 소구경 폭탄';
    case 'JDAM':
      return 'GBU-31 JDAM 유도폭탄';
    case 'PAVEWAY':
      return '페이브웨이 IV 정밀폭탄';
    case 'FAB-250':
      return 'FAB-250 고폭탄';
    case 'KAB-500':
      return 'KAB-500 정밀유도폭탄';
    case 'AASM':
      return 'AASM 해머 유도폭탄';
    case 'AGM-65':
      return 'AGM-65 매버릭';
    case 'AGM-114':
      return 'AGM-114 헬파이어 ATGM';
    case 'BRIMSTONE':
      return '브림스톤 대전차 미사일';
    case 'HYDRA-70':
      return '히드라-70 로켓 포드';
    case 'KH-31':
      return 'Kh-31P 대함/대레이더';
    case 'KH-101':
      return 'Kh-101 전략 순항미사일';
    case 'EXOCET':
      return 'AM-39 엑조세 대함미사일';
    case 'HARPOON':
      return 'AGM-84 하푼 대함미사일';
    case 'HARM':
      return 'AGM-88 함 대레이더';
    case 'AGM-86':
      return 'AGM-86 순항미사일';
    case 'AGM-158':
      return 'AGM-158 JASSM-ER 순항';
    case 'STORM-SHADOW':
      return '스톰 섀도우 / SCALP-EG';
    case 'TAURUS':
      return '타우러스 KEPD-350 순항미사일';
    case 'B-61':
      return 'B61 전략 관통 특수폭탄';
    case 'SAM':
      return '표준 지대공 미사일 (SAM)';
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
    case 'M2-50CAL':
      return '12.7mm ×6';
    case 'GAU-8':
      return 'GAU-8';
    case 'GAU-12':
      return 'GAU-12';
    case 'DEFA-554':
      return 'DEFA 554';
    case 'ADEN-30':
      return 'ADEN 30';
    case 'GSH-30-1':
      return 'GSh-30-1';
    case 'GSH-6-23':
      return 'GSh-6-23';
    case 'BK-27':
      return 'BK-27';
    case 'GIAT-30':
      return 'GIAT 30';
    case 'M230-30MM':
      return 'M230 30mm';
    case 'M102-105MM':
      return '105mm 포';
    case 'VULCAN-20-AA':
      return '20mm CIWS';
    case 'AK630_30MM':
      return '30mm CIWS';
    case 'FLAK_35MM':
      return '35mm 대공포';
    case 'BOFORS_40MM':
      return '40mm 보포스';
    case 'FLAK_88MM':
      return '88mm 고사포';
    case 'AIM-9X':
      return 'AIM-9X';
    case 'AIM-120':
      return 'AIM-120D';
    case 'AIM-120C':
      return 'AIM-120C';
    case 'AIM-260':
      return 'AIM-260';
    case 'AIM-7':
      return 'AIM-7';
    case 'AIM-54':
      return 'AIM-54';
    case 'IRIS-T':
      return 'IRIS-T';
    case 'METEOR':
      return '메테오';
    case 'MICA-IR':
      return '미카 IR';
    case 'MICA-EM':
      return '미카 EM';
    case 'MAGIC-2':
      return '매직-2';
    case 'SUPER-530D':
      return '슈퍼 530D';
    case 'PL-10':
      return 'PL-10';
    case 'PL-15':
      return 'PL-15';
    case 'PYTHON-5':
      return '파이썬-5';
    case 'R-73':
      return 'R-73';
    case 'R-27ER':
      return 'R-27ER';
    case 'R-27T':
      return 'R-27T';
    case 'R-33':
      return 'R-33';
    case 'R-77':
      return 'R-77';
    case 'R-77-1':
      return 'R-77-1';
    case 'R-37M':
      return 'R-37M';
    case 'R-40TD':
      return 'R-40TD';
    case 'STINGER':
      return '스팅어';
    case 'IGLA-S':
      return '이글라-S';
    case 'MISTRAL':
      return '미스트랄';
    case 'IRON-DOME':
      return '아이언돔';
    case 'PANTSIR-57E6':
      return '57E6 SAM';
    case 'NASAMS-AMRAAM':
      return 'NASAMS';
    case 'PATRIOT-PAC3':
      return 'PAC-3';
    case 'SM-6':
      return 'SM-6';
    case 'S-400':
      return 'S-400';
    case 'MK-82':
      return 'Mk.82 폭탄';
    case 'MK-84':
      return 'Mk.84';
    case 'GBU-12':
      return 'GBU-12';
    case 'GBU-28':
      return 'GBU-28';
    case 'GBU-39':
      return 'SDB';
    case 'JDAM':
      return 'JDAM';
    case 'PAVEWAY':
      return '페이브웨이 IV';
    case 'FAB-250':
      return 'FAB-250';
    case 'KAB-500':
      return 'KAB-500';
    case 'AASM':
      return 'AASM';
    case 'AGM-65':
      return '매버릭';
    case 'AGM-114':
      return '헬파이어';
    case 'BRIMSTONE':
      return '브림스톤';
    case 'HYDRA-70':
      return '히드라-70';
    case 'KH-31':
      return 'Kh-31P';
    case 'KH-101':
      return 'Kh-101';
    case 'EXOCET':
      return '엑조세';
    case 'HARPOON':
      return '하푼';
    case 'HARM':
      return 'AGM-88 함';
    case 'AGM-86':
      return 'AGM-86';
    case 'AGM-158':
      return 'JASSM-ER';
    case 'STORM-SHADOW':
      return '스톰섀도우';
    case 'TAURUS':
      return '타우러스';
    case 'B-61':
      return 'B61';
    case 'SAM':
      return 'SAM';
    case 'TERRAIN':
      return '추락';
    default:
      return weapon;
  }
}

export function getUnitNameKo(unitType: UnitType): string {
  switch (unitType) {
    case 'FA18':
      return 'F/A-18C 호넷';
    case 'FA18E':
      return 'F/A-18E 슈퍼 호넷';
    case 'EA18G':
      return 'EA-18G 그라울러 전자전기';
    case 'F14':
      return 'F-14D 톰캣';
    case 'F15C':
      return 'F-15C 이글';
    case 'F15E':
      return 'F-15E 스트라이크 이글';
    case 'RAFALE':
      return '다쏘 라팔';
    case 'TYPHOON':
      return '유로파이터 타이푼';
    case 'GRIPEN':
      return 'JAS 39 그리펜';
    case 'M2000':
      return '미라주 2000C';
    case 'TORNADO':
      return '파나비아 토네이도 IDS';
    case 'KF21':
      return 'KF-21 보라매';
    case 'A10':
      return 'A-10C 썬더볼트 II';
    case 'A6':
      return 'A-6E 인트루더';
    case 'EA6B':
      return 'EA-6B 프라울러 전자전기';
    case 'AV8B':
      return 'AV-8B 해리어 II';
    case 'AH64':
      return 'AH-64E 아파치 공격헬기';
    case 'V22':
      return 'V-22 오스프리 틸트로터';
    case 'P51':
      return 'P-51D 머스탱';
    case 'MQ9':
      return 'MQ-9 리퍼 무인기';
    case 'C17':
      return 'C-17 글로브마스터 III';
    case 'C130':
      return 'C-130J 슈퍼 허큘리스';
    case 'B52':
      return 'B-52 스트래토포트리스';
    case 'B21':
      return 'B-21 레이더 차세대 스텔스';
    case 'B36':
      return 'B-36J 피스메이커';
    case 'E3':
      return 'E-3 센트리 조기경보기';
    case 'KC135':
      return 'KC-135 공중급유기';
    case 'MIG21':
      return 'MiG-21bis 피쉬베드';
    case 'MIG29':
      return 'MiG-29 펄크럼';
    case 'SU25':
      return 'Su-25 프로그풋';
    case 'SU27':
      return 'Su-27 플랭커';
    case 'SU30SM':
      return 'Su-30SM 플랭커-H';
    case 'SU34':
      return 'Su-34 풀백';
    case 'SU35S':
      return 'Su-35S 플랭커-E';
    case 'MIG31':
      return 'MiG-31 폭스하운드';
    case 'F22':
      return 'F-22A 랩터';
    case 'F35':
      return 'F-35A 라이트닝 II';
    case 'J20':
      return 'J-20 마이티 드래곤';
    case 'SU57':
      return 'Su-57 펠론';
    case 'SU24':
      return 'Su-24M 펜서';
    case 'F117':
      return 'F-117A 나이트호크';
    case 'F4E':
      return 'F-4E 팬텀 II';
    case 'SR71':
      return 'SR-71A 블랙버드';
    case 'B2':
      return 'B-2A 스피릿 스텔스 폭격기';
    case 'B1B':
      return 'B-1B 랜서 초음속 폭격기';
    case 'TU160':
      return 'Tu-160M 블랙잭';
    case 'AC130':
      return 'AC-130J 고스트라이더 건쉽';
    case 'AA_VEHICLE':
      return '자주대공방공차량';
    case 'F16':
    default:
      return 'F-16C 파이팅 팰컨';
  }
}

export function getUnitShortKo(unitType: UnitType): string {
  switch (unitType) {
    case 'FA18':
      return 'F/A-18C';
    case 'FA18E':
      return 'F/A-18E';
    case 'EA18G':
      return 'EA-18G';
    case 'F14':
      return 'F-14 톰캣';
    case 'F15C':
      return 'F-15C';
    case 'F15E':
      return 'F-15E';
    case 'F22':
      return 'F-22 랩터';
    case 'F35':
      return 'F-35A';
    case 'J20':
      return 'J-20';
    case 'SU57':
      return 'Su-57 펠론';
    case 'SU24':
      return 'Su-24M';
    case 'SU25':
      return 'Su-25';
    case 'F117':
      return 'F-117A';
    case 'F4E':
      return 'F-4E 팬텀';
    case 'SR71':
      return 'SR-71A';
    case 'RAFALE':
      return '라팔';
    case 'TYPHOON':
      return '타이푼';
    case 'GRIPEN':
      return '그리펜';
    case 'M2000':
      return '미라주2000';
    case 'TORNADO':
      return '토네이도';
    case 'KF21':
      return 'KF-21';
    case 'A10':
      return 'A-10C';
    case 'A6':
      return 'A-6E';
    case 'EA6B':
      return 'EA-6B';
    case 'AC130':
      return 'AC-130J';
    case 'AV8B':
      return '해리어 II';
    case 'AH64':
      return 'AH-64E';
    case 'V22':
      return 'V-22';
    case 'P51':
      return 'P-51D';
    case 'MQ9':
      return 'MQ-9';
    case 'C17':
      return 'C-17';
    case 'C130':
      return 'C-130J';
    case 'B52':
      return 'B-52';
    case 'B2':
      return 'B-2 스피릿';
    case 'B21':
      return 'B-21 레이더';
    case 'B1B':
      return 'B-1B 랜서';
    case 'B36':
      return 'B-36J';
    case 'TU160':
      return 'Tu-160M';
    case 'E3':
      return 'E-3 AWACS';
    case 'KC135':
      return 'KC-135 급유';
    case 'MIG21':
      return 'MiG-21';
    case 'MIG29':
      return 'MiG-29';
    case 'SU27':
      return 'Su-27';
    case 'SU30SM':
      return 'Su-30SM';
    case 'SU34':
      return 'Su-34';
    case 'SU35S':
      return 'Su-35S';
    case 'MIG31':
      return 'MiG-31';
    case 'AA_VEHICLE':
      return '대공방공차';
    case 'F16':
    default:
      return 'F-16C';
  }
}

function getTacticalRoleForUnit(unitType: UnitType, base: AircraftFlightSpec): TacticalAircraftRole {
  switch (unitType) {
    case 'F16':
    case 'MIG29':
    case 'MIG21':
    case 'P51':
    case 'GRIPEN':
    case 'M2000':
      return 'LIGHT_FIGHTER';
    case 'SR71':
    case 'MQ9':
      return 'RECON';
    case 'MIG31':
    case 'F14':
      return 'INTERCEPTOR';
    case 'A10':
    case 'A6':
    case 'AV8B':
    case 'AH64':
    case 'SU24':
    case 'SU25':
    case 'TORNADO':
    case 'AC130':
    case 'F117':
    case 'F15E':
      return 'ATTACKER';
    case 'B52':
    case 'B2':
    case 'B21':
    case 'B1B':
    case 'B36':
    case 'TU160':
    case 'SU34':
      return 'BOMBER';
    case 'E3':
    case 'EA6B':
    case 'EA18G':
      return 'AWACS';
    case 'KC135':
    case 'C17':
    case 'C130':
    case 'V22':
      return 'TANKER';
    case 'AA_VEHICLE':
      return 'GROUND_AA';
    case 'F15C':
    case 'F22':
    case 'SU27':
    case 'SU30SM':
    case 'SU35S':
    case 'SU57':
    case 'J20':
    case 'FA18':
    case 'FA18E':
    case 'RAFALE':
    case 'TYPHOON':
    case 'KF21':
    case 'F35':
    case 'F4E':
    default:
      if (base.role === 'BOMBER') return 'BOMBER';
      if (base.role === 'ATTACKER') return 'ATTACKER';
      if (base.role === 'AWACS') return 'AWACS';
      if (base.role === 'TANKER') return 'TANKER';
      return 'HEAVY_FIGHTER';
  }
}

function getEcmPowerForUnit(unitType: UnitType, tacticalRole: TacticalAircraftRole): number {
  switch (unitType) {
    case 'EA18G':
      return 0.94;
    case 'EA6B':
      return 0.9;
    case 'E3':
    case 'B21':
      return 0.86;
    case 'F22':
    case 'F35':
    case 'SU57':
    case 'J20':
    case 'B2':
      return 0.78;
    case 'FA18E':
    case 'F15E':
    case 'RAFALE':
    case 'TYPHOON':
    case 'SU35S':
    case 'SU34':
    case 'KF21':
    case 'SR71':
      return 0.68;
    case 'F117':
    case 'B1B':
    case 'TU160':
    case 'TORNADO':
    case 'SU30SM':
    case 'GRIPEN':
      return 0.56;
    case 'F15C':
    case 'F16':
    case 'F14':
    case 'FA18':
    case 'SU27':
    case 'MIG31':
    case 'C17':
      return 0.44;
    case 'AA_VEHICLE':
      return 0.1;
    default:
      return tacticalRole === 'BOMBER' ? 0.48 : 0.34;
  }
}

export function getAircraftFlightSpecs(unitType: UnitType): AircraftFlightSpec {
  const base = getBaseAircraftFlightSpecs(unitType);
  const tacticalRole = getTacticalRoleForUnit(unitType, base);
  const ecmPower = getEcmPowerForUnit(unitType, tacticalRole);
  const serviceCeilingM =
    unitType === 'SR71'
      ? 12800
      : tacticalRole === 'INTERCEPTOR'
        ? 9800
        : unitType === 'F22' || unitType === 'SU57' || unitType === 'J20'
          ? 9200
          : tacticalRole === 'BOMBER' || tacticalRole === 'AWACS'
            ? 7800
            : tacticalRole === 'ATTACKER'
              ? 5600
              : 7900;
  const stallAoaDeg = base.thrustVectoring
    ? 34
    : tacticalRole === 'LIGHT_FIGHTER' || unitType === 'RAFALE' || unitType === 'TYPHOON'
      ? 25
      : tacticalRole === 'BOMBER' || tacticalRole === 'AWACS' || tacticalRole === 'TANKER'
        ? 16
        : 21;
  const cd0 =
    unitType === 'F22' || unitType === 'SR71' || unitType === 'MIG31'
      ? 0.0132
      : tacticalRole === 'BOMBER' || tacticalRole === 'AWACS' || tacticalRole === 'TANKER'
        ? 0.0235
        : tacticalRole === 'ATTACKER'
          ? 0.0215
          : 0.0155;
  const inducedDragK = base.thrustVectoring
    ? 0.041
    : unitType === 'M2000' || unitType === 'F14' || unitType === 'MIG31'
      ? 0.056
      : 0.047;
  const wingLoadingFactor =
    tacticalRole === 'LIGHT_FIGHTER' || unitType === 'A10'
      ? 1.08
      : unitType === 'MIG31' || unitType === 'F117'
        ? 0.9
        : 1.0;

  return {
    ...base,
    tacticalRole,
    tacticalRoleKo: getTacticalRoleLabelKo(tacticalRole),
    ecmPower,
    serviceCeilingM,
    stallAoaDeg,
    cd0,
    inducedDragK,
    wingLoadingFactor,
    radarPowerKw: Math.round(base.radarRange * 0.018),
  };
}

function getBaseAircraftFlightSpecs(unitType: UnitType): AircraftFlightSpec {
  switch (unitType) {
    case 'FA18':
      return {
        role: 'MULTIROLE',
        aircraftClass: 'MULTIROLE',
        classLabelKo: '다목적 전투기',
        roleLabelKo: '함재 다목적기',
        specialLabelKo: '항모 이착함 · 저속 선회',
        factionHint: 'WEST',
        maxHp: 112,
        cruiseSpeed: 250,
        burnerSpeed: 520,
        minSpeed: 58,
        maxSpeed: 560,
        accelRate: 1.08,
        climbRate: 1.12,
        maxPosG: 8.5,
        maxNegG: -3.0,
        pitchRate: 2.15,
        rollRate: 3.4,
        yawRate: 1.05,
        maxFuelKg: 4930,
        milFuelBurnPerSec: 1.6,
        abFuelBurnPerSec: 7.2,
        radarRange: 6400,
        radarFovCos: 0.56,
        rcs: 0.95,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: true,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'FA18E':
      return {
        role: 'MULTIROLE',
        aircraftClass: 'MULTIROLE',
        classLabelKo: '다목적 전투기',
        roleLabelKo: '대형 함재 다목적기',
        specialLabelKo: '항모 이착함 · 고폭장 BVR',
        factionHint: 'WEST',
        maxHp: 126,
        cruiseSpeed: 255,
        burnerSpeed: 530,
        minSpeed: 60,
        maxSpeed: 575,
        accelRate: 1.12,
        climbRate: 1.15,
        maxPosG: 8.5,
        maxNegG: -3.0,
        pitchRate: 2.18,
        rollRate: 3.35,
        yawRate: 1.05,
        maxFuelKg: 6780,
        milFuelBurnPerSec: 1.8,
        abFuelBurnPerSec: 7.8,
        radarRange: 7400,
        radarFovCos: 0.52,
        rcs: 0.82,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: true,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'EA18G':
      return {
        role: 'AWACS',
        aircraftClass: 'SUPPORT',
        classLabelKo: '조기경보 · 전자전 지원기',
        roleLabelKo: '함재 전자전 공격기',
        specialLabelKo: '항모 이착함 · ALQ-99 재밍 · SEAD',
        factionHint: 'WEST',
        maxHp: 132,
        cruiseSpeed: 250,
        burnerSpeed: 520,
        minSpeed: 60,
        maxSpeed: 555,
        accelRate: 1.08,
        climbRate: 1.1,
        maxPosG: 8.0,
        maxNegG: -3.0,
        pitchRate: 2.05,
        rollRate: 3.2,
        yawRate: 1.0,
        maxFuelKg: 6530,
        milFuelBurnPerSec: 1.8,
        abFuelBurnPerSec: 7.8,
        radarRange: 8800,
        radarFovCos: 0.44,
        rcs: 0.85,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: true,
        awacsRadius: 6800,
        tankerRadius: 0,
      };
    case 'A6':
      return {
        role: 'ATTACKER',
        aircraftClass: 'ATTACKER',
        classLabelKo: '공격기 · 전폭기',
        roleLabelKo: '함재 전천후 중공격기',
        specialLabelKo: '항모 이착함 · 8t 폭장 · 저고도 침투',
        factionHint: 'WEST',
        maxHp: 158,
        cruiseSpeed: 210,
        burnerSpeed: 245,
        minSpeed: 54,
        maxSpeed: 280,
        accelRate: 0.88,
        climbRate: 0.82,
        maxPosG: 6.5,
        maxNegG: -2.5,
        pitchRate: 1.85,
        rollRate: 2.6,
        yawRate: 0.9,
        maxFuelKg: 7230,
        milFuelBurnPerSec: 1.35,
        abFuelBurnPerSec: 1.35,
        radarRange: 4800,
        radarFovCos: 0.6,
        rcs: 1.25,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: true,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'EA6B':
      return {
        role: 'AWACS',
        aircraftClass: 'SUPPORT',
        classLabelKo: '조기경보 · 전자전 지원기',
        roleLabelKo: '함재 4인승 전자전기',
        specialLabelKo: '항모 이착함 · ALQ-99×3 재밍 · HARM',
        factionHint: 'WEST',
        maxHp: 154,
        cruiseSpeed: 205,
        burnerSpeed: 240,
        minSpeed: 56,
        maxSpeed: 275,
        accelRate: 0.84,
        climbRate: 0.78,
        maxPosG: 6.5,
        maxNegG: -2.5,
        pitchRate: 1.85,
        rollRate: 2.5,
        yawRate: 0.9,
        maxFuelKg: 7000,
        milFuelBurnPerSec: 1.4,
        abFuelBurnPerSec: 1.4,
        radarRange: 8400,
        radarFovCos: 0.3,
        rcs: 1.3,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: true,
        awacsRadius: 7200,
        tankerRadius: 0,
      };
    case 'F14':
      return {
        role: 'INTERCEPTOR',
        aircraftClass: 'INTERCEPTOR',
        classLabelKo: '요격기',
        roleLabelKo: '가변익 함대 요격기',
        specialLabelKo: '가변익 · 항모 이착함 · 피닉스 BVR',
        factionHint: 'WEST',
        maxHp: 132,
        cruiseSpeed: 270,
        burnerSpeed: 630,
        minSpeed: 58,
        maxSpeed: 710,
        accelRate: 1.2,
        climbRate: 1.22,
        maxPosG: 7.5,
        maxNegG: -2.8,
        pitchRate: 2.15,
        rollRate: 3.1,
        yawRate: 0.95,
        maxFuelKg: 7350,
        milFuelBurnPerSec: 2.1,
        abFuelBurnPerSec: 9.6,
        radarRange: 8600,
        radarFovCos: 0.5,
        rcs: 1.28,
        vtolCapable: false,
        swingWing: true,
        thrustVectoring: false,
        carrierCapable: true,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'F15C':
      return {
        role: 'FIGHTER',
        aircraftClass: 'AIR_SUPERIORITY',
        classLabelKo: '제공 전투기',
        roleLabelKo: '제공 우세 전투기',
        specialLabelKo: '고추력 상승력 · BVR 강자',
        factionHint: 'WEST',
        maxHp: 122,
        cruiseSpeed: 280,
        burnerSpeed: 650,
        minSpeed: 66,
        maxSpeed: 760,
        accelRate: 1.3,
        climbRate: 1.35,
        maxPosG: 9.0,
        maxNegG: -3.0,
        pitchRate: 2.2,
        rollRate: 3.4,
        yawRate: 1.0,
        maxFuelKg: 6100,
        milFuelBurnPerSec: 1.85,
        abFuelBurnPerSec: 8.8,
        radarRange: 7800,
        radarFovCos: 0.54,
        rcs: 1.15,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'RAFALE':
      return {
        role: 'MULTIROLE',
        aircraftClass: 'MULTIROLE',
        classLabelKo: '다목적 전투기',
        roleLabelKo: '옴니롤 함재 델타익',
        specialLabelKo: '항모 이착함 · 고기동 카나드',
        factionHint: 'WEST',
        maxHp: 114,
        cruiseSpeed: 275,
        burnerSpeed: 570,
        minSpeed: 55,
        maxSpeed: 625,
        accelRate: 1.22,
        climbRate: 1.25,
        maxPosG: 9.0,
        maxNegG: -3.2,
        pitchRate: 2.45,
        rollRate: 3.9,
        yawRate: 1.2,
        maxFuelKg: 4700,
        milFuelBurnPerSec: 1.4,
        abFuelBurnPerSec: 6.6,
        radarRange: 7200,
        radarFovCos: 0.52,
        rcs: 0.78,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: true,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'TYPHOON':
      return {
        role: 'FIGHTER',
        aircraftClass: 'AIR_SUPERIORITY',
        classLabelKo: '제공 전투기',
        roleLabelKo: '초기동 제공 요격기',
        specialLabelKo: '초음속 순항 · 고고도 선회',
        factionHint: 'WEST',
        maxHp: 116,
        cruiseSpeed: 280,
        burnerSpeed: 610,
        minSpeed: 56,
        maxSpeed: 670,
        accelRate: 1.32,
        climbRate: 1.36,
        maxPosG: 9.0,
        maxNegG: -3.2,
        pitchRate: 2.45,
        rollRate: 3.9,
        yawRate: 1.2,
        maxFuelKg: 4996,
        milFuelBurnPerSec: 1.45,
        abFuelBurnPerSec: 6.8,
        radarRange: 7600,
        radarFovCos: 0.54,
        rcs: 0.8,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'GRIPEN':
      return {
        role: 'FIGHTER',
        aircraftClass: 'MULTIROLE',
        classLabelKo: '다목적 전투기',
        roleLabelKo: '경량 야전 델타익',
        specialLabelKo: '초단거리 이착륙 · 소형 피탐지',
        factionHint: 'WEST',
        maxHp: 102,
        cruiseSpeed: 265,
        burnerSpeed: 560,
        minSpeed: 54,
        maxSpeed: 625,
        accelRate: 1.22,
        climbRate: 1.2,
        maxPosG: 9.0,
        maxNegG: -3.0,
        pitchRate: 2.4,
        rollRate: 3.8,
        yawRate: 1.15,
        maxFuelKg: 3800,
        milFuelBurnPerSec: 0.95,
        abFuelBurnPerSec: 4.6,
        radarRange: 6900,
        radarFovCos: 0.54,
        rcs: 0.72,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'M2000':
      return {
        role: 'INTERCEPTOR',
        aircraftClass: 'INTERCEPTOR',
        classLabelKo: '요격기',
        roleLabelKo: '무미익 델타 요격기',
        specialLabelKo: '고고도 고속 · 순간 선회율',
        factionHint: 'WEST',
        maxHp: 100,
        cruiseSpeed: 270,
        burnerSpeed: 620,
        minSpeed: 58,
        maxSpeed: 700,
        accelRate: 1.24,
        climbRate: 1.26,
        maxPosG: 9.0,
        maxNegG: -3.2,
        pitchRate: 2.35,
        rollRate: 3.7,
        yawRate: 1.1,
        maxFuelKg: 3980,
        milFuelBurnPerSec: 1.05,
        abFuelBurnPerSec: 5.2,
        radarRange: 6600,
        radarFovCos: 0.58,
        rcs: 0.88,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'TORNADO':
      return {
        role: 'ATTACKER',
        aircraftClass: 'ATTACKER',
        classLabelKo: '공격기 · 전폭기',
        roleLabelKo: '가변익 저고도 침투기',
        specialLabelKo: '가변익 · 초저고도 침투 폭격',
        factionHint: 'WEST',
        maxHp: 142,
        cruiseSpeed: 260,
        burnerSpeed: 630,
        minSpeed: 64,
        maxSpeed: 720,
        accelRate: 1.12,
        climbRate: 1.05,
        maxPosG: 7.5,
        maxNegG: -2.8,
        pitchRate: 2.0,
        rollRate: 2.8,
        yawRate: 0.9,
        maxFuelKg: 6200,
        milFuelBurnPerSec: 1.6,
        abFuelBurnPerSec: 8.2,
        radarRange: 5800,
        radarFovCos: 0.6,
        rcs: 1.15,
        vtolCapable: false,
        swingWing: true,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'KF21':
      return {
        role: 'MULTIROLE',
        aircraftClass: 'MULTIROLE',
        classLabelKo: '다목적 전투기',
        roleLabelKo: '저피탐 다목적 전투기',
        specialLabelKo: '스텔스 형상 · AESA 정밀타격',
        factionHint: 'WEST',
        maxHp: 118,
        cruiseSpeed: 270,
        burnerSpeed: 580,
        minSpeed: 58,
        maxSpeed: 630,
        accelRate: 1.25,
        climbRate: 1.28,
        maxPosG: 9.0,
        maxNegG: -3.0,
        pitchRate: 2.35,
        rollRate: 3.6,
        yawRate: 1.15,
        maxFuelKg: 5900,
        milFuelBurnPerSec: 1.65,
        abFuelBurnPerSec: 7.6,
        radarRange: 7600,
        radarFovCos: 0.5,
        rcs: 0.64,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'A10':
      return {
        role: 'ATTACKER',
        aircraftClass: 'ATTACKER',
        classLabelKo: '공격기 · 전폭기',
        roleLabelKo: '중장갑 근접항공지원기',
        specialLabelKo: '티타늄 장갑 · GAU-8 대지 파괴',
        factionHint: 'WEST',
        maxHp: 175,
        cruiseSpeed: 155,
        burnerSpeed: 185,
        minSpeed: 48,
        maxSpeed: 215,
        accelRate: 0.88,
        climbRate: 0.82,
        maxPosG: 7.33,
        maxNegG: -3.0,
        pitchRate: 2.05,
        rollRate: 2.9,
        yawRate: 1.05,
        maxFuelKg: 5000,
        milFuelBurnPerSec: 0.85,
        abFuelBurnPerSec: 0.85,
        radarRange: 4800,
        radarFovCos: 0.65,
        rcs: 1.35,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'AV8B':
      return {
        role: 'ATTACKER',
        aircraftClass: 'ATTACKER',
        classLabelKo: '공격기 · 전폭기',
        roleLabelKo: '수직이착륙 공격기',
        specialLabelKo: 'VTOL 호버(H) · 항모/전진지대 수직이착륙',
        factionHint: 'WEST',
        maxHp: 124,
        cruiseSpeed: 195,
        burnerSpeed: 245,
        minSpeed: 0, // VTOL capable!
        maxSpeed: 295,
        accelRate: 1.05,
        climbRate: 1.12,
        maxPosG: 8.0,
        maxNegG: -3.0,
        pitchRate: 2.1,
        rollRate: 3.1,
        yawRate: 1.0,
        maxFuelKg: 4200,
        milFuelBurnPerSec: 1.1,
        abFuelBurnPerSec: 1.1,
        radarRange: 5400,
        radarFovCos: 0.6,
        rcs: 0.95,
        vtolCapable: true,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: true,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'B52':
      return {
        role: 'BOMBER',
        aircraftClass: 'BOMBER',
        classLabelKo: '전략 · 전선 폭격기',
        roleLabelKo: '대형 전략 폭격기',
        specialLabelKo: '초대형 폭장량 · 전략시설 궤멸',
        factionHint: 'WEST',
        maxHp: 280,
        cruiseSpeed: 225,
        burnerSpeed: 250,
        minSpeed: 72,
        maxSpeed: 270,
        accelRate: 0.68,
        climbRate: 0.68,
        maxPosG: 3.5,
        maxNegG: -1.2,
        pitchRate: 0.95,
        rollRate: 1.15,
        yawRate: 0.65,
        maxFuelKg: 19500,
        milFuelBurnPerSec: 4.8,
        abFuelBurnPerSec: 4.8,
        radarRange: 5800,
        radarFovCos: 0.62,
        rcs: 2.1,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'E3':
      return {
        role: 'AWACS',
        aircraftClass: 'SUPPORT',
        classLabelKo: '조기경보 · 급유 지원기',
        roleLabelKo: '조기경보 통제기',
        specialLabelKo: '전구 레이더 데이터링크 · 아군 탐지 확장',
        factionHint: 'BOTH',
        maxHp: 240,
        cruiseSpeed: 210,
        burnerSpeed: 235,
        minSpeed: 68,
        maxSpeed: 255,
        accelRate: 0.68,
        climbRate: 0.72,
        maxPosG: 3.2,
        maxNegG: -1.0,
        pitchRate: 0.9,
        rollRate: 1.1,
        yawRate: 0.6,
        maxFuelKg: 18500,
        milFuelBurnPerSec: 3.4,
        abFuelBurnPerSec: 3.4,
        radarRange: 14500,
        radarFovCos: -1.0, // 360-degree rotodome radar!
        rcs: 1.95,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 15000,
        tankerRadius: 0,
      };
    case 'KC135':
      return {
        role: 'TANKER',
        aircraftClass: 'SUPPORT',
        classLabelKo: '조기경보 · 급유 지원기',
        roleLabelKo: '대형 공중급유기',
        specialLabelKo: '비행 중 반경 280m 아군 공중급유',
        factionHint: 'BOTH',
        maxHp: 235,
        cruiseSpeed: 225,
        burnerSpeed: 245,
        minSpeed: 68,
        maxSpeed: 265,
        accelRate: 0.68,
        climbRate: 0.7,
        maxPosG: 3.2,
        maxNegG: -1.0,
        pitchRate: 0.9,
        rollRate: 1.1,
        yawRate: 0.6,
        maxFuelKg: 28000,
        milFuelBurnPerSec: 3.6,
        abFuelBurnPerSec: 3.6,
        radarRange: 5200,
        radarFovCos: 0.4,
        rcs: 1.85,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 280,
      };
    case 'MIG29':
      return {
        role: 'FIGHTER',
        aircraftClass: 'AIR_SUPERIORITY',
        classLabelKo: '제공 전투기',
        roleLabelKo: '전선 경량 전투기',
        specialLabelKo: '고속 가속 · 근접 선회 전투',
        factionHint: 'EAST',
        maxHp: 106,
        cruiseSpeed: 260,
        burnerSpeed: 580,
        minSpeed: 60,
        maxSpeed: 680,
        accelRate: 1.25,
        climbRate: 1.28,
        maxPosG: 9.0,
        maxNegG: -3.0,
        pitchRate: 2.25,
        rollRate: 3.6,
        yawRate: 1.1,
        maxFuelKg: 4300,
        milFuelBurnPerSec: 1.35,
        abFuelBurnPerSec: 6.2,
        radarRange: 6200,
        radarFovCos: 0.58,
        rcs: 0.96,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'SU27':
      return {
        role: 'FIGHTER',
        aircraftClass: 'AIR_SUPERIORITY',
        classLabelKo: '제공 전투기',
        roleLabelKo: '대형 제공 전투기',
        specialLabelKo: '대용량 내부 연료 · 코브라 기동성',
        factionHint: 'EAST',
        maxHp: 120,
        cruiseSpeed: 270,
        burnerSpeed: 620,
        minSpeed: 60,
        maxSpeed: 720,
        accelRate: 1.22,
        climbRate: 1.26,
        maxPosG: 9.0,
        maxNegG: -3.0,
        pitchRate: 2.3,
        rollRate: 3.4,
        yawRate: 1.15,
        maxFuelKg: 9400,
        milFuelBurnPerSec: 2.05,
        abFuelBurnPerSec: 9.4,
        radarRange: 6800,
        radarFovCos: 0.54,
        rcs: 1.12,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'SU30SM':
      return {
        role: 'MULTIROLE',
        aircraftClass: 'MULTIROLE',
        classLabelKo: '다목적 전투기',
        roleLabelKo: '추력편향 다목적 전투기',
        specialLabelKo: 'TVC 초기동 · 카나드 · 전천후 무장',
        factionHint: 'EAST',
        maxHp: 126,
        cruiseSpeed: 270,
        burnerSpeed: 620,
        minSpeed: 54,
        maxSpeed: 720,
        accelRate: 1.25,
        climbRate: 1.28,
        maxPosG: 9.5,
        maxNegG: -3.2,
        pitchRate: 2.45,
        rollRate: 3.5,
        yawRate: 1.2,
        maxFuelKg: 9640,
        milFuelBurnPerSec: 2.1,
        abFuelBurnPerSec: 9.5,
        radarRange: 7500,
        radarFovCos: 0.48,
        rcs: 1.08,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: true,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'SU34':
      return {
        role: 'BOMBER',
        aircraftClass: 'BOMBER',
        classLabelKo: '전략 · 전선 폭격기',
        roleLabelKo: '전선 전폭기',
        specialLabelKo: '장갑 조종석 · 고속 전술 폭격',
        factionHint: 'EAST',
        maxHp: 162,
        cruiseSpeed: 260,
        burnerSpeed: 560,
        minSpeed: 65,
        maxSpeed: 620,
        accelRate: 1.08,
        climbRate: 1.02,
        maxPosG: 7.5,
        maxNegG: -2.5,
        pitchRate: 1.95,
        rollRate: 2.7,
        yawRate: 0.9,
        maxFuelKg: 12100,
        milFuelBurnPerSec: 2.4,
        abFuelBurnPerSec: 10.5,
        radarRange: 6600,
        radarFovCos: 0.56,
        rcs: 1.18,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'SU35S':
      return {
        role: 'FIGHTER',
        aircraftClass: 'AIR_SUPERIORITY',
        classLabelKo: '제공 전투기',
        roleLabelKo: '4.5세대 추력편향 제공기',
        specialLabelKo: '3D TVC 초기동 · 이르비스-E 장거리 레이더',
        factionHint: 'EAST',
        maxHp: 126,
        cruiseSpeed: 275,
        burnerSpeed: 630,
        minSpeed: 52,
        maxSpeed: 725,
        accelRate: 1.32,
        climbRate: 1.36,
        maxPosG: 9.5,
        maxNegG: -3.2,
        pitchRate: 2.5,
        rollRate: 3.55,
        yawRate: 1.22,
        maxFuelKg: 11500,
        milFuelBurnPerSec: 2.1,
        abFuelBurnPerSec: 9.4,
        radarRange: 8800,
        radarFovCos: 0.44,
        rcs: 0.86,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: true,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'MIG31':
      return {
        role: 'INTERCEPTOR',
        aircraftClass: 'INTERCEPTOR',
        classLabelKo: '요격기',
        roleLabelKo: '초고속 장거리 요격기',
        specialLabelKo: '최고속 마하 2.8 · 자슬론 초장거리 레이더',
        factionHint: 'EAST',
        maxHp: 140,
        cruiseSpeed: 340,
        burnerSpeed: 760,
        minSpeed: 78,
        maxSpeed: 875,
        accelRate: 1.45,
        climbRate: 1.35,
        maxPosG: 6.0,
        maxNegG: -2.5,
        pitchRate: 1.55,
        rollRate: 2.2,
        yawRate: 0.8,
        maxFuelKg: 16350,
        milFuelBurnPerSec: 3.2,
        abFuelBurnPerSec: 15.5,
        radarRange: 9600,
        radarFovCos: 0.48,
        rcs: 1.48,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'F22':
      return {
        role: 'FIGHTER',
        aircraftClass: 'AIR_SUPERIORITY',
        classLabelKo: '제공 전투기',
        roleLabelKo: '5세대 스텔스 제공 우세기',
        specialLabelKo: '초저피탐 스텔스 · 슈퍼크루즈 · 2D 추력편향',
        factionHint: 'WEST',
        maxHp: 132,
        cruiseSpeed: 380,
        burnerSpeed: 650,
        minSpeed: 56,
        maxSpeed: 705,
        accelRate: 1.4,
        climbRate: 1.45,
        maxPosG: 9.5,
        maxNegG: -3.5,
        pitchRate: 2.5,
        rollRate: 4.0,
        yawRate: 1.25,
        maxFuelKg: 8200,
        milFuelBurnPerSec: 1.95,
        abFuelBurnPerSec: 8.5,
        radarRange: 10200,
        radarFovCos: 0.42,
        rcs: 0.14,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: true,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'SU57':
      return {
        role: 'FIGHTER',
        aircraftClass: 'AIR_SUPERIORITY',
        classLabelKo: '제공 전투기',
        roleLabelKo: '5세대 스텔스 추력편향기',
        specialLabelKo: '스텔스 형상 · 3D TVC 초기동 · LEVCON',
        factionHint: 'EAST',
        maxHp: 134,
        cruiseSpeed: 370,
        burnerSpeed: 660,
        minSpeed: 54,
        maxSpeed: 725,
        accelRate: 1.38,
        climbRate: 1.42,
        maxPosG: 9.5,
        maxNegG: -3.5,
        pitchRate: 2.55,
        rollRate: 3.9,
        yawRate: 1.3,
        maxFuelKg: 10300,
        milFuelBurnPerSec: 2.1,
        abFuelBurnPerSec: 9.2,
        radarRange: 9800,
        radarFovCos: 0.42,
        rcs: 0.22,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: true,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'SU24':
      return {
        role: 'ATTACKER',
        aircraftClass: 'ATTACKER',
        classLabelKo: '공격기 · 전폭기',
        roleLabelKo: '가변익 초음속 전술전폭기',
        specialLabelKo: '가변익 저공 침투 · GSh-6-23 · 대량 폭장',
        factionHint: 'EAST',
        maxHp: 152,
        cruiseSpeed: 250,
        burnerSpeed: 480,
        minSpeed: 66,
        maxSpeed: 520,
        accelRate: 1.05,
        climbRate: 0.98,
        maxPosG: 6.5,
        maxNegG: -2.2,
        pitchRate: 1.85,
        rollRate: 2.5,
        yawRate: 0.85,
        maxFuelKg: 11100,
        milFuelBurnPerSec: 2.3,
        abFuelBurnPerSec: 10.2,
        radarRange: 6100,
        radarFovCos: 0.58,
        rcs: 1.24,
        vtolCapable: false,
        swingWing: true,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'F117':
      return {
        role: 'BOMBER',
        aircraftClass: 'BOMBER',
        classLabelKo: '전략 · 전선 폭격기',
        roleLabelKo: '초저피탐 스텔스 공격기',
        specialLabelKo: '최강 레이더 스텔스(RCS 0.08) · 은밀 정밀폭격',
        factionHint: 'WEST',
        maxHp: 128,
        cruiseSpeed: 215,
        burnerSpeed: 245,
        minSpeed: 64,
        maxSpeed: 275,
        accelRate: 0.88,
        climbRate: 0.86,
        maxPosG: 6.0,
        maxNegG: -2.0,
        pitchRate: 1.75,
        rollRate: 2.4,
        yawRate: 0.85,
        maxFuelKg: 7600,
        milFuelBurnPerSec: 1.45,
        abFuelBurnPerSec: 1.45,
        radarRange: 5200,
        radarFovCos: 0.62,
        rcs: 0.08,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'F35':
      return {
        role: 'MULTIROLE',
        aircraftClass: 'MULTIROLE',
        classLabelKo: '다목적 전투기',
        roleLabelKo: '5세대 스텔스 다목적기',
        specialLabelKo: 'EOTS 정밀타격 · 스텔스 RCS 0.16 · AESA',
        factionHint: 'WEST',
        maxHp: 118,
        cruiseSpeed: 270,
        burnerSpeed: 530,
        minSpeed: 58,
        maxSpeed: 560,
        accelRate: 1.22,
        climbRate: 1.24,
        maxPosG: 9.0,
        maxNegG: -3.0,
        pitchRate: 2.2,
        rollRate: 3.3,
        yawRate: 1.05,
        maxFuelKg: 8278,
        milFuelBurnPerSec: 1.55,
        abFuelBurnPerSec: 6.8,
        radarRange: 9600,
        radarFovCos: 0.44,
        rcs: 0.16,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'J20':
      return {
        role: 'FIGHTER',
        aircraftClass: 'AIR_SUPERIORITY',
        classLabelKo: '제공 전투기',
        roleLabelKo: '5세대 카나드 스텔스 제공기',
        specialLabelKo: '스텔스 카나드 델타 · 장거리 PL-15 요격',
        factionHint: 'EAST',
        maxHp: 132,
        cruiseSpeed: 360,
        burnerSpeed: 620,
        minSpeed: 58,
        maxSpeed: 680,
        accelRate: 1.34,
        climbRate: 1.36,
        maxPosG: 9.0,
        maxNegG: -3.0,
        pitchRate: 2.3,
        rollRate: 3.5,
        yawRate: 1.1,
        maxFuelKg: 11300,
        milFuelBurnPerSec: 2.2,
        abFuelBurnPerSec: 9.8,
        radarRange: 10200,
        radarFovCos: 0.42,
        rcs: 0.2,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: true,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'B2':
      return {
        role: 'BOMBER',
        aircraftClass: 'BOMBER',
        classLabelKo: '전략 · 전선 폭격기',
        roleLabelKo: '전익기 전략 스텔스 폭격기',
        specialLabelKo: '전익 스텔스(RCS 0.09) · 대용량 JDAM/순항미사일',
        factionHint: 'WEST',
        maxHp: 240,
        cruiseSpeed: 240,
        burnerSpeed: 260,
        minSpeed: 64,
        maxSpeed: 280,
        accelRate: 0.82,
        climbRate: 0.82,
        maxPosG: 3.2,
        maxNegG: -1.5,
        pitchRate: 1.05,
        rollRate: 1.35,
        yawRate: 0.6,
        maxFuelKg: 75750,
        milFuelBurnPerSec: 3.8,
        abFuelBurnPerSec: 3.8,
        radarRange: 7600,
        radarFovCos: 0.5,
        rcs: 0.09,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'B1B':
      return {
        role: 'BOMBER',
        aircraftClass: 'BOMBER',
        classLabelKo: '전략 · 전선 폭격기',
        roleLabelKo: '초음속 가변익 전략폭격기',
        specialLabelKo: '가변익 저공 고속 침투 · 초대형 폭장량',
        factionHint: 'WEST',
        maxHp: 295,
        cruiseSpeed: 270,
        burnerSpeed: 370,
        minSpeed: 66,
        maxSpeed: 410,
        accelRate: 1.02,
        climbRate: 0.95,
        maxPosG: 4.5,
        maxNegG: -1.8,
        pitchRate: 1.25,
        rollRate: 1.65,
        yawRate: 0.7,
        maxFuelKg: 88450,
        milFuelBurnPerSec: 4.5,
        abFuelBurnPerSec: 18.5,
        radarRange: 7400,
        radarFovCos: 0.52,
        rcs: 1.45,
        vtolCapable: false,
        swingWing: true,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'TU160':
      return {
        role: 'BOMBER',
        aircraftClass: 'BOMBER',
        classLabelKo: '전략 · 전선 폭격기',
        roleLabelKo: '초음속 전략 미사일 폭격기',
        specialLabelKo: '가변익 마하 2+ 고속 침투 · 대함/순항타격',
        factionHint: 'EAST',
        maxHp: 310,
        cruiseSpeed: 270,
        burnerSpeed: 480,
        minSpeed: 70,
        maxSpeed: 620,
        accelRate: 1.08,
        climbRate: 0.98,
        maxPosG: 4.5,
        maxNegG: -1.8,
        pitchRate: 1.2,
        rollRate: 1.55,
        yawRate: 0.68,
        maxFuelKg: 148000,
        milFuelBurnPerSec: 5.5,
        abFuelBurnPerSec: 24.0,
        radarRange: 7800,
        radarFovCos: 0.52,
        rcs: 1.85,
        vtolCapable: false,
        swingWing: true,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'AC130':
      return {
        role: 'ATTACKER',
        aircraftClass: 'ATTACKER',
        classLabelKo: '공격기 · 전폭기',
        roleLabelKo: '중무장 근접화력지원 건쉽',
        specialLabelKo: '4발 터보프롭 · 중구경 기관포 & 최다 플레어',
        factionHint: 'WEST',
        maxHp: 230,
        cruiseSpeed: 135,
        burnerSpeed: 150,
        minSpeed: 48,
        maxSpeed: 165,
        accelRate: 0.75,
        climbRate: 0.72,
        maxPosG: 3.5,
        maxNegG: -1.5,
        pitchRate: 1.1,
        rollRate: 1.45,
        yawRate: 0.75,
        maxFuelKg: 26800,
        milFuelBurnPerSec: 1.8,
        abFuelBurnPerSec: 1.8,
        radarRange: 5400,
        radarFovCos: 0.58,
        rcs: 2.1,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'F4E':
      return {
        role: 'MULTIROLE',
        aircraftClass: 'MULTIROLE',
        classLabelKo: '다목적 전투기',
        roleLabelKo: '전천후 쌍발 중전폭기',
        specialLabelKo: '고속 직선 가속 · 20mm 발칸 & 중무장 폭장',
        factionHint: 'WEST',
        maxHp: 116,
        cruiseSpeed: 260,
        burnerSpeed: 630,
        minSpeed: 66,
        maxSpeed: 710,
        accelRate: 1.25,
        climbRate: 1.28,
        maxPosG: 8.5,
        maxNegG: -3.0,
        pitchRate: 2.05,
        rollRate: 3.0,
        yawRate: 0.95,
        maxFuelKg: 7540,
        milFuelBurnPerSec: 2.0,
        abFuelBurnPerSec: 9.8,
        radarRange: 6400,
        radarFovCos: 0.52,
        rcs: 1.25,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'SR71':
      return {
        role: 'INTERCEPTOR',
        aircraftClass: 'INTERCEPTOR',
        classLabelKo: '요격기',
        roleLabelKo: '마하 3.3 초고고도 전략정찰·요격기',
        specialLabelKo: '최고속 마하 3.3+ · 극초고도 상승 · 피닉스 요격',
        factionHint: 'WEST',
        maxHp: 138,
        cruiseSpeed: 450,
        burnerSpeed: 880,
        minSpeed: 82,
        maxSpeed: 1020,
        accelRate: 1.5,
        climbRate: 1.55,
        maxPosG: 4.5,
        maxNegG: -1.8,
        pitchRate: 1.35,
        rollRate: 1.8,
        yawRate: 0.65,
        maxFuelKg: 36200,
        milFuelBurnPerSec: 4.8,
        abFuelBurnPerSec: 22.0,
        radarRange: 10800,
        radarFovCos: 0.5,
        rcs: 0.35,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'F15E':
      return {
        role: 'ATTACKER',
        aircraftClass: 'MULTIROLE',
        classLabelKo: '다목적 전투기',
        roleLabelKo: '전천후 중장거리 전폭기',
        specialLabelKo: 'CFT 대용량 연료 · 벙커버스터 & 타우러스 운용',
        factionHint: 'WEST',
        maxHp: 146,
        cruiseSpeed: 285,
        burnerSpeed: 685,
        minSpeed: 64,
        maxSpeed: 745,
        accelRate: 1.32,
        climbRate: 1.34,
        maxPosG: 9.0,
        maxNegG: -3.0,
        pitchRate: 2.25,
        rollRate: 3.15,
        yawRate: 1.0,
        maxFuelKg: 10200,
        milFuelBurnPerSec: 2.1,
        abFuelBurnPerSec: 9.2,
        radarRange: 9400,
        radarFovCos: 0.44,
        rcs: 1.08,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'B21':
      return {
        role: 'BOMBER',
        aircraftClass: 'BOMBER',
        classLabelKo: '전략 · 전선 폭격기',
        roleLabelKo: '차세대 전익 스텔스 폭격기',
        specialLabelKo: '최상급 스텔스(RCS 0.04) · B61/JASSM-ER 전략타격',
        factionHint: 'WEST',
        maxHp: 255,
        cruiseSpeed: 255,
        burnerSpeed: 285,
        minSpeed: 62,
        maxSpeed: 300,
        accelRate: 0.88,
        climbRate: 0.86,
        maxPosG: 3.8,
        maxNegG: -1.5,
        pitchRate: 1.15,
        rollRate: 1.48,
        yawRate: 0.65,
        maxFuelKg: 68000,
        milFuelBurnPerSec: 3.1,
        abFuelBurnPerSec: 3.1,
        radarRange: 9200,
        radarFovCos: 0.45,
        rcs: 0.04,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'B36':
      return {
        role: 'BOMBER',
        aircraftClass: 'BOMBER',
        classLabelKo: '전략 · 전선 폭격기',
        roleLabelKo: '6프롭+4제트 초대형 전략폭격기',
        specialLabelKo: '역대급 폭장량 & 압도적 내구도 (HP 360)',
        factionHint: 'WEST',
        maxHp: 360,
        cruiseSpeed: 165,
        burnerSpeed: 198,
        minSpeed: 54,
        maxSpeed: 215,
        accelRate: 0.62,
        climbRate: 0.6,
        maxPosG: 2.8,
        maxNegG: -1.2,
        pitchRate: 0.82,
        rollRate: 1.0,
        yawRate: 0.5,
        maxFuelKg: 138000,
        milFuelBurnPerSec: 4.1,
        abFuelBurnPerSec: 4.1,
        radarRange: 6400,
        radarFovCos: 0.55,
        rcs: 2.7,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'C17':
      return {
        role: 'TANKER',
        aircraftClass: 'SUPPORT',
        classLabelKo: '조기경보 · 급유 지원기',
        roleLabelKo: '초대형 전략 수송·래피드 드래곤',
        specialLabelKo: 'JASSM-ER 대량 투하 · 공중급유 · 고내구도',
        factionHint: 'WEST',
        maxHp: 300,
        cruiseSpeed: 225,
        burnerSpeed: 255,
        minSpeed: 56,
        maxSpeed: 275,
        accelRate: 0.78,
        climbRate: 0.75,
        maxPosG: 3.0,
        maxNegG: -1.2,
        pitchRate: 0.95,
        rollRate: 1.25,
        yawRate: 0.65,
        maxFuelKg: 105000,
        milFuelBurnPerSec: 3.2,
        abFuelBurnPerSec: 3.2,
        radarRange: 7200,
        radarFovCos: 0.52,
        rcs: 2.4,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 950,
      };
    case 'C130':
      return {
        role: 'TANKER',
        aircraftClass: 'SUPPORT',
        classLabelKo: '조기경보 · 급유 지원기',
        roleLabelKo: '4발 터보프롭 전술 수송기',
        specialLabelKo: 'STOL 저속 안정 · 보급 급유 & 지상지원',
        factionHint: 'WEST',
        maxHp: 225,
        cruiseSpeed: 145,
        burnerSpeed: 175,
        minSpeed: 42,
        maxSpeed: 192,
        accelRate: 0.76,
        climbRate: 0.74,
        maxPosG: 3.5,
        maxNegG: -1.4,
        pitchRate: 1.18,
        rollRate: 1.55,
        yawRate: 0.8,
        maxFuelKg: 26000,
        milFuelBurnPerSec: 1.5,
        abFuelBurnPerSec: 1.5,
        radarRange: 5400,
        radarFovCos: 0.58,
        rcs: 1.95,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 850,
      };
    case 'P51':
      return {
        role: 'FIGHTER',
        aircraftClass: 'ATTACKER',
        classLabelKo: '공격기 · 전폭기',
        roleLabelKo: '2차대전 레전드 프로펠러 전투기',
        specialLabelKo: '경량 선회 & 초저속 기동 · M2 12.7mm ×6',
        factionHint: 'WEST',
        maxHp: 82,
        cruiseSpeed: 125,
        burnerSpeed: 175,
        minSpeed: 32,
        maxSpeed: 215,
        accelRate: 0.82,
        climbRate: 0.88,
        maxPosG: 7.5,
        maxNegG: -2.8,
        pitchRate: 2.35,
        rollRate: 3.2,
        yawRate: 1.25,
        maxFuelKg: 1250,
        milFuelBurnPerSec: 0.35,
        abFuelBurnPerSec: 0.35,
        radarRange: 2800,
        radarFovCos: 0.65,
        rcs: 0.5,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: true,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'V22':
      return {
        role: 'ATTACKER',
        aircraftClass: 'SUPPORT',
        classLabelKo: '조기경보 · 급유 지원기',
        roleLabelKo: 'VTOL 틸트로터 강습 수송/지원기',
        specialLabelKo: '나셀 수직 전환 호버링(VTOL) · 항모 운용',
        factionHint: 'WEST',
        maxHp: 178,
        cruiseSpeed: 145,
        burnerSpeed: 172,
        minSpeed: 0,
        maxSpeed: 190,
        accelRate: 0.9,
        climbRate: 0.95,
        maxPosG: 4.0,
        maxNegG: -1.5,
        pitchRate: 1.5,
        rollRate: 1.9,
        yawRate: 1.1,
        maxFuelKg: 6500,
        milFuelBurnPerSec: 0.95,
        abFuelBurnPerSec: 0.95,
        radarRange: 5200,
        radarFovCos: 0.55,
        rcs: 1.35,
        vtolCapable: true,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: true,
        awacsRadius: 0,
        tankerRadius: 700,
      };
    case 'AH64':
      return {
        role: 'ATTACKER',
        aircraftClass: 'ATTACKER',
        classLabelKo: '공격기 · 전폭기',
        roleLabelKo: '중무장 공격헬기 (롱보우 레이더)',
        specialLabelKo: 'VTOL 호버링 · 헬파이어 ×16 & M230 30mm',
        factionHint: 'WEST',
        maxHp: 138,
        cruiseSpeed: 92,
        burnerSpeed: 108,
        minSpeed: 0,
        maxSpeed: 122,
        accelRate: 1.05,
        climbRate: 1.1,
        maxPosG: 3.8,
        maxNegG: -1.5,
        pitchRate: 2.0,
        rollRate: 2.2,
        yawRate: 1.85,
        maxFuelKg: 1420,
        milFuelBurnPerSec: 0.42,
        abFuelBurnPerSec: 0.42,
        radarRange: 4800,
        radarFovCos: 0.3,
        rcs: 0.58,
        vtolCapable: true,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: true,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'SU25':
      return {
        role: 'ATTACKER',
        aircraftClass: 'ATTACKER',
        classLabelKo: '공격기 · 전폭기',
        roleLabelKo: '고내구 장갑 근접항공지원기',
        specialLabelKo: '티타늄 조종석 장갑 · 저고도 선회 & GSh-30-1',
        factionHint: 'EAST',
        maxHp: 215,
        cruiseSpeed: 195,
        burnerSpeed: 265,
        minSpeed: 50,
        maxSpeed: 290,
        accelRate: 0.92,
        climbRate: 0.88,
        maxPosG: 6.5,
        maxNegG: -2.5,
        pitchRate: 1.95,
        rollRate: 2.65,
        yawRate: 1.05,
        maxFuelKg: 3800,
        milFuelBurnPerSec: 1.1,
        abFuelBurnPerSec: 1.1,
        radarRange: 4200,
        radarFovCos: 0.62,
        rcs: 1.15,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'MIG21':
      return {
        role: 'INTERCEPTOR',
        aircraftClass: 'INTERCEPTOR',
        classLabelKo: '요격기',
        roleLabelKo: '초경량 마하 2 델타 요격기',
        specialLabelKo: '급상승 고속 대시 · 컴팩트 소형 실루엣',
        factionHint: 'EAST',
        maxHp: 88,
        cruiseSpeed: 260,
        burnerSpeed: 585,
        minSpeed: 68,
        maxSpeed: 640,
        accelRate: 1.32,
        climbRate: 1.38,
        maxPosG: 8.5,
        maxNegG: -3.0,
        pitchRate: 2.25,
        rollRate: 3.9,
        yawRate: 1.0,
        maxFuelKg: 2600,
        milFuelBurnPerSec: 0.9,
        abFuelBurnPerSec: 4.5,
        radarRange: 4400,
        radarFovCos: 0.6,
        rcs: 0.62,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'MQ9':
      return {
        role: 'ATTACKER',
        aircraftClass: 'ATTACKER',
        classLabelKo: '공격기 · 전폭기',
        roleLabelKo: '중고도 무장 정찰 무인기 (UCAV)',
        specialLabelKo: '초저피탐 RCS 0.18 · 극대 연비 · 헬파이어 ×8',
        factionHint: 'WEST',
        maxHp: 78,
        cruiseSpeed: 105,
        burnerSpeed: 138,
        minSpeed: 30,
        maxSpeed: 155,
        accelRate: 0.72,
        climbRate: 0.72,
        maxPosG: 4.0,
        maxNegG: -1.5,
        pitchRate: 1.55,
        rollRate: 1.95,
        yawRate: 0.95,
        maxFuelKg: 1750,
        milFuelBurnPerSec: 0.18,
        abFuelBurnPerSec: 0.18,
        radarRange: 6800,
        radarFovCos: 0.42,
        rcs: 0.18,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'AA_VEHICLE':
      return {
        role: 'AA',
        aircraftClass: 'GROUND_AA',
        classLabelKo: '지상 방공',
        roleLabelKo: '자주대공방어차량',
        specialLabelKo: '지상 방공 · 35mm 대공포 & SAM',
        factionHint: 'BOTH',
        maxHp: 185,
        cruiseSpeed: 0,
        burnerSpeed: 0,
        minSpeed: 0,
        maxSpeed: 32,
        accelRate: 1.0,
        climbRate: 0,
        maxPosG: 1,
        maxNegG: 1,
        pitchRate: 0,
        rollRate: 0,
        yawRate: 1.15,
        maxFuelKg: 1000,
        milFuelBurnPerSec: 0,
        abFuelBurnPerSec: 0,
        radarRange: 3800,
        radarFovCos: -1.0,
        rcs: 0.5,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
    case 'F16':
    default:
      return {
        role: 'FIGHTER',
        aircraftClass: 'MULTIROLE',
        classLabelKo: '다목적 전투기',
        roleLabelKo: '경량 다목적 전투기',
        specialLabelKo: '9G 균형 선회 · 빠른 반응성',
        factionHint: 'WEST',
        maxHp: 102,
        cruiseSpeed: 260,
        burnerSpeed: 560,
        minSpeed: 64,
        maxSpeed: 625,
        accelRate: 1.25,
        climbRate: 1.26,
        maxPosG: 9.0,
        maxNegG: -3.0,
        pitchRate: 2.1,
        rollRate: 3.8,
        yawRate: 1.05,
        maxFuelKg: 3200,
        milFuelBurnPerSec: 0.95,
        abFuelBurnPerSec: 4.8,
        radarRange: 6200,
        radarFovCos: 0.56,
        rcs: 0.85,
        vtolCapable: false,
        swingWing: false,
        thrustVectoring: false,
        carrierCapable: false,
        awacsRadius: 0,
        tankerRadius: 0,
      };
  }
}
