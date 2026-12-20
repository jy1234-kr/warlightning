import type { TeamId } from './aircraftCatalog';

export type MapId =
  | 'COASTAL'
  | 'ISLAND'
  | 'AIRBASE'
  | 'NAVAL'
  | 'MOUNTAIN'
  | 'DESERT'
  | 'URBAN';

export const ALL_MAP_IDS: MapId[] = [
  'COASTAL',
  'ISLAND',
  'AIRBASE',
  'NAVAL',
  'MOUNTAIN',
  'DESERT',
  'URBAN',
];

export interface MapSpec {
  id: MapId;
  nameKo: string;
  descKo: string;
  skyColor: number;
  fogColor: number;
  waterLevel: number;
  hasWater: boolean;
}

export type FacilityKind =
  | 'AIRBASE'
  | 'RUNWAY'
  | 'HANGAR'
  | 'TOWER'
  | 'RADAR'
  | 'COMMAND'
  | 'FUEL_DEPOT'
  | 'AA_SITE'
  | 'CARRIER'
  | 'FLEET'
  | 'GROUND_BASE';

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
  isCarrier?: boolean;
  maxHp: number;
}

export interface FacilitySpec {
  id: string;
  team: TeamId;
  kind: FacilityKind;
  labelKo: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  radius: number;
  maxHp: number;
  runwayId?: string;
}

export interface SectorSpec {
  id: string;
  label: string;
  labelKo: string;
  x: number;
  y: number;
  z: number;
  radius: number;
}

export const ARENA_RADIUS = 36000;
export const MAX_ALTITUDE = 6800;
export const WATER_LEVEL = 0;
export const LOW_ALT_STEALTH_AGL = 65;

export function getMapSpec(mapId: MapId): MapSpec {
  switch (mapId) {
    case 'ISLAND':
      return {
        id: 'ISLAND',
        nameKo: '대형 군도 (아키펠라고)',
        descKo: '중앙 대형 요새 섬과 외곽 기지, 해역 항모전단이 교차하는 복합 도서 전장',
        skyColor: 0x7cb4df,
        fogColor: 0x99c6e8,
        waterLevel: 0,
        hasWater: true,
      };
    case 'AIRBASE':
      return {
        id: 'AIRBASE',
        nameKo: '전략 공군기지 복합단지',
        descKo: '광활한 분지 양측에 다중 활주로와 방공망, 격납고·연료고가 밀집한 공중전 본진',
        skyColor: 0x7da4cc,
        fogColor: 0x9cb9d6,
        waterLevel: -32,
        hasWater: false,
      };
    case 'NAVAL':
      return {
        id: 'NAVAL',
        nameKo: '태평양 해상 전장',
        descKo: '망망대해 위 항공모함 타격단과 구축함대, 산호초 레이더 기지가 격돌하는 해상전',
        skyColor: 0x6ea6da,
        fogColor: 0x92bee5,
        waterLevel: 0,
        hasWater: true,
      };
    case 'MOUNTAIN':
      return {
        id: 'MOUNTAIN',
        nameKo: '고산 협곡 전선',
        descKo: '험준한 능선과 깊은 협곡이 저고도 은신 및 지형 추적을 유도하는 산악 전장',
        skyColor: 0x89aec9,
        fogColor: 0xa6c0d4,
        waterLevel: -18,
        hasWater: true,
      };
    case 'DESERT':
      return {
        id: 'DESERT',
        nameKo: '사막 폭풍 작전구역',
        descKo: '모래 언덕과 정유·연료 저장 시설, 평탄 사막 활주로가 펼쳐진 열사 전선',
        skyColor: 0xc9b492,
        fogColor: 0xd9c6a6,
        waterLevel: -40,
        hasWater: false,
      };
    case 'URBAN':
      return {
        id: 'URBAN',
        nameKo: '메트로폴리스 도심 전선',
        descKo: '고층 빌딩 숲과 중앙 강변 교량, 도심 지휘소가 어우러진 시가지 상공 전장',
        skyColor: 0x8ca2b8,
        fogColor: 0xaab9c7,
        waterLevel: 0,
        hasWater: true,
      };
    case 'COASTAL':
    default:
      return {
        id: 'COASTAL',
        nameKo: '해안 피오르 전선',
        descKo: '해안 해협과 산악 반도가 맞닿아 함대 타격과 공지 합동전이 균형 있게 전개되는 전장',
        skyColor: 0x8cb8e0,
        fogColor: 0xa6cbe8,
        waterLevel: 0,
        hasWater: true,
      };
  }
}

export function getMapRunways(mapId: MapId): RunwaySpec[] {
  switch (mapId) {
    case 'NAVAL':
      return [
        {
          id: 'BLUE_CVN',
          team: 'BLUE',
          label: 'CVN-76 REAGAN',
          labelKo: '블루 항모 1호함 비행갑판',
          x: -450,
          y: 19,
          z: 6400,
          yaw: 0,
          halfLen: 260,
          halfWidth: 34,
          isMain: true,
          isCarrier: true,
          maxHp: 3400,
        },
        {
          id: 'BLUE_CVN_FWD',
          team: 'BLUE',
          label: 'ATOLL STRIP',
          labelKo: '블루 전진 산호초 활주로',
          x: -4200,
          y: 12,
          z: 2400,
          yaw: 0,
          halfLen: 380,
          halfWidth: 36,
          isMain: false,
          maxHp: 1700,
        },
        {
          id: 'RED_CVN',
          team: 'RED',
          label: 'CV-002 KUZNETSOV',
          labelKo: '레드 항모 1호함 비행갑판',
          x: 450,
          y: 19,
          z: -6400,
          yaw: Math.PI,
          halfLen: 260,
          halfWidth: 34,
          isMain: true,
          isCarrier: true,
          maxHp: 3400,
        },
        {
          id: 'RED_CVN_FWD',
          team: 'RED',
          label: 'NORTH ATOLL',
          labelKo: '레드 전진 산호초 활주로',
          x: 4200,
          y: 12,
          z: -2400,
          yaw: Math.PI,
          halfLen: 380,
          halfWidth: 36,
          isMain: false,
          maxHp: 1700,
        },
      ];
    case 'ISLAND':
      return [
        {
          id: 'BLUE_MAIN',
          team: 'BLUE',
          label: 'SOUTH ISLAND BASE',
          labelKo: '블루 남부 군도 활주로',
          x: 0,
          y: 16,
          z: 7400,
          yaw: 0,
          halfLen: 520,
          halfWidth: 44,
          isMain: true,
          maxHp: 2600,
        },
        {
          id: 'BLUE_CVN',
          team: 'BLUE',
          label: 'TASK FORCE CVN',
          labelKo: '블루 기동함대 항모 갑판',
          x: -5400,
          y: 19,
          z: 2000,
          yaw: 0,
          halfLen: 260,
          halfWidth: 34,
          isMain: false,
          isCarrier: true,
          maxHp: 3200,
        },
        {
          id: 'RED_MAIN',
          team: 'RED',
          label: 'NORTH ISLAND BASE',
          labelKo: '레드 북부 군도 활주로',
          x: 0,
          y: 16,
          z: -7400,
          yaw: Math.PI,
          halfLen: 520,
          halfWidth: 44,
          isMain: true,
          maxHp: 2600,
        },
        {
          id: 'RED_CVN',
          team: 'RED',
          label: 'NORTH TASK FORCE',
          labelKo: '레드 북부 기동항모 갑판',
          x: 5400,
          y: 19,
          z: -2000,
          yaw: Math.PI,
          halfLen: 260,
          halfWidth: 34,
          isMain: false,
          isCarrier: true,
          maxHp: 3200,
        },
      ];
    case 'MOUNTAIN':
      return [
        {
          id: 'BLUE_MAIN',
          team: 'BLUE',
          label: 'VALLEY ALPHA',
          labelKo: '블루 남부 협곡 기지',
          x: 0,
          y: 42,
          z: 7200,
          yaw: 0,
          halfLen: 520,
          halfWidth: 44,
          isMain: true,
          maxHp: 2600,
        },
        {
          id: 'BLUE_FWD',
          team: 'BLUE',
          label: 'HIGHLAND STRIP',
          labelKo: '블루 고지대 전진 활주로',
          x: -3800,
          y: 68,
          z: 2100,
          yaw: 0,
          halfLen: 430,
          halfWidth: 40,
          isMain: false,
          maxHp: 1700,
        },
        {
          id: 'RED_MAIN',
          team: 'RED',
          label: 'ALPINE NORTH',
          labelKo: '레드 북부 고산 기지',
          x: 0,
          y: 44,
          z: -7400,
          yaw: Math.PI,
          halfLen: 520,
          halfWidth: 44,
          isMain: true,
          maxHp: 2600,
        },
        {
          id: 'RED_FWD',
          team: 'RED',
          label: 'RIDGE STRIP',
          labelKo: '레드 능선 전진 활주로',
          x: 3800,
          y: 66,
          z: -2300,
          yaw: Math.PI,
          halfLen: 430,
          halfWidth: 40,
          isMain: false,
          maxHp: 1700,
        },
      ];
    case 'AIRBASE':
    case 'DESERT':
    case 'URBAN':
      return [
        {
          id: 'BLUE_MAIN',
          team: 'BLUE',
          label: 'SOUTH MAIN',
          labelKo: '블루 본기지 주활주로',
          x: 0,
          y: 14,
          z: 7200,
          yaw: 0,
          halfLen: 540,
          halfWidth: 46,
          isMain: true,
          maxHp: 2800,
        },
        {
          id: 'BLUE_FWD',
          team: 'BLUE',
          label: 'WEST FORWARD',
          labelKo: '블루 서부 전진 활주로',
          x: -3800,
          y: 16,
          z: 2400,
          yaw: 0,
          halfLen: 460,
          halfWidth: 42,
          isMain: false,
          maxHp: 1750,
        },
        {
          id: 'RED_MAIN',
          team: 'RED',
          label: 'NORTH MAIN',
          labelKo: '레드 본기지 주활주로',
          x: 0,
          y: 14,
          z: -7200,
          yaw: Math.PI,
          halfLen: 540,
          halfWidth: 46,
          isMain: true,
          maxHp: 2800,
        },
        {
          id: 'RED_FWD',
          team: 'RED',
          label: 'EAST FORWARD',
          labelKo: '레드 동부 전진 활주로',
          x: 3800,
          y: 16,
          z: -2400,
          yaw: Math.PI,
          halfLen: 460,
          halfWidth: 42,
          isMain: false,
          maxHp: 1750,
        },
      ];
    case 'COASTAL':
    default:
      return [
        {
          id: 'BLUE_MAIN',
          team: 'BLUE',
          label: 'SOUTH MAIN',
          labelKo: '블루 본기지 활주로',
          x: 0,
          y: 12,
          z: 6800,
          yaw: 0,
          halfLen: 520,
          halfWidth: 44,
          isMain: true,
          maxHp: 2600,
        },
        {
          id: 'BLUE_FWD',
          team: 'BLUE',
          label: 'WEST FORWARD',
          labelKo: '블루 전진 활주로',
          x: -3600,
          y: 18,
          z: 2200,
          yaw: 0,
          halfLen: 440,
          halfWidth: 40,
          isMain: false,
          maxHp: 1700,
        },
        {
          id: 'RED_MAIN',
          team: 'RED',
          label: 'NORTH MAIN',
          labelKo: '레드 본기지 활주로',
          x: 0,
          y: 14,
          z: -7600,
          yaw: Math.PI,
          halfLen: 520,
          halfWidth: 44,
          isMain: true,
          maxHp: 2600,
        },
        {
          id: 'RED_FWD',
          team: 'RED',
          label: 'EAST FORWARD',
          labelKo: '레드 전진 활주로',
          x: 3600,
          y: 18,
          z: -2600,
          yaw: Math.PI,
          halfLen: 440,
          halfWidth: 40,
          isMain: false,
          maxHp: 1700,
        },
      ];
  }
}

export function terrainHeightAt(x: number, z: number, mapId: MapId = 'COASTAL'): number {
  const dist = Math.hypot(x, z);
  const runways = getMapRunways(mapId);

  let h = 0;

  if (mapId === 'NAVAL') {
    // Deep ocean with two fortified forward atolls and distant volcanic rim
    const atollBlue = Math.exp(-Math.hypot(x + 4200, z - 2400) / 850);
    const atollRed = Math.exp(-Math.hypot(x - 4200, z + 2400) / 850);
    const midReef = Math.exp(-Math.hypot(x, z) / 620);
    h = -18 + atollBlue * 34 + atollRed * 34 + midReef * 26;
  } else if (mapId === 'ISLAND') {
    const centralIsland = Math.exp(-(x * x + z * z) / (3400 * 3400));
    const southLand = Math.exp(-((x * 0.45) ** 2 + (z - 7500) ** 2) / (3000 * 3000));
    const northLand = Math.exp(-((x * 0.45) ** 2 + (z + 7500) ** 2) / (3000 * 3000));
    const ripple =
      Math.sin(x * 0.0011) * Math.cos(z * 0.0011) * 95 +
      Math.abs(Math.sin(x * 0.0007 + z * 0.0009)) * 115;
    h = -32 + (centralIsland * 260 + southLand * 90 + northLand * 90) + ripple * centralIsland;
  } else if (mapId === 'AIRBASE') {
    const n1 = Math.sin(x * 0.00045) * Math.cos(z * 0.00045) * 85;
    const n2 = Math.abs(Math.sin(x * 0.0008 - z * 0.0007)) * 75;
    const valley = Math.exp(-(x * x) / (4800 * 4800));
    h = 20 + (n1 + n2) * (1 - 0.72 * valley);
  } else if (mapId === 'MOUNTAIN') {
    const r1 = Math.abs(Math.sin(x * 0.00062 + 0.5)) * 340;
    const r2 = Math.abs(Math.cos(z * 0.00058 - 0.4)) * 280;
    const detail = Math.sin(x * 0.0021 - z * 0.0019) * 110;
    const centralCorridor = Math.exp(-((x + Math.sin(z * 0.00045) * 950) ** 2) / (1500 * 1500));
    h = 34 + r1 + r2 + detail - centralCorridor * 220;
  } else if (mapId === 'DESERT') {
    const dune1 = Math.sin(x * 0.00085 + Math.sin(z * 0.0005) * 1.4) * 58;
    const dune2 = Math.cos(z * 0.0011 - x * 0.0004) * 42;
    const mesa1 = Math.exp(-Math.hypot(x - 2400, z - 600) / 720) * 140;
    const mesa2 = Math.exp(-Math.hypot(x + 2500, z + 700) / 760) * 145;
    h = 18 + dune1 + dune2 + mesa1 + mesa2;
  } else if (mapId === 'URBAN') {
    // Flat metropolitan basin with central river channel
    const riverDist = Math.abs(x - Math.sin(z * 0.00035) * 900);
    const riverCut = Math.exp(-(riverDist * riverDist) / (360 * 360)) * 24;
    const rollingHills = Math.max(0, (Math.abs(x) - 5200) / 5000) * 150;
    h = 14 - riverCut + rollingHills + Math.sin(x * 0.0012) * Math.cos(z * 0.0012) * 8;
  } else {
    // COASTAL (default fjord peninsula)
    const n1 = Math.sin(x * 0.00052 + 0.4) * Math.cos(z * 0.00052 - 0.2);
    const n2 = Math.sin(x * 0.0013 - z * 0.0011) * 0.54;
    const n3 = Math.cos(x * 0.0031 + z * 0.0029) * 0.24;
    const ridge = Math.abs(Math.sin(x * 0.0009 + z * 0.0008));
    h = (n1 * 0.65 + n2 + n3) * 240 + ridge * 225 - 42;
    const fjordFactor = Math.exp(-Math.pow((x + Math.sin(z * 0.00055) * 1150) / 1350, 2));
    h -= fjordFactor * 195;
  }

  if (dist > 28000 && mapId !== 'NAVAL') {
    const rim = Math.min(1.85, (dist - 28000) / 6200);
    h += rim * rim * (420 + 220 * Math.abs(Math.sin(Math.atan2(z, x) * 5)));
  }

  // Generous flat grading plateau around ground runways + deep sea basins for carrier strike groups
  for (const rw of runways) {
    if (rw.isCarrier) {
      // Carve deep open ocean basin covering carrier + flanking destroyers (±520 X, ±320 Z)
      const seaHalfW = 860;
      const seaHalfL = 720;
      const dx = Math.abs(x - rw.x) - seaHalfW;
      const dz = Math.abs(z - rw.z) - seaHalfL;
      const blendDist = 520;
      if (dx < blendDist && dz < blendDist) {
        const edgeDist = Math.max(0, dx, dz);
        const blend = Math.max(0, Math.min(1, edgeDist / blendDist));
        const smooth = blend * blend * (3 - 2 * blend);
        const carved = -28 * (1 - smooth) + h * smooth;
        h = Math.min(h, carved);
      }
      continue;
    }
    const padHalfW = 340;
    const padHalfL = rw.halfLen + 260;
    const dx = Math.abs(x - rw.x) - padHalfW;
    const dz = Math.abs(z - rw.z) - padHalfL;
    const blendDist = 360;
    if (dx < blendDist && dz < blendDist) {
      const edgeDist = Math.max(0, dx, dz);
      const blend = Math.max(0, Math.min(1, edgeDist / blendDist));
      const smooth = blend * blend * (3 - 2 * blend);
      const padHeight = rw.y - 0.55;
      h = padHeight * (1 - smooth) + h * smooth;
    }
  }

  // Deepen fjord channel basins around COASTAL patrol fleets so warships never ground on ridges
  if (mapId === 'COASTAL') {
    for (const [fx, fz] of [
      [-1000, 1950],
      [1000, -1950],
    ]) {
      const fd = Math.hypot(x - fx, z - fz);
      const rClear = 500;
      const rBlend = 440;
      if (fd < rClear + rBlend) {
        const edge = Math.max(0, fd - rClear);
        const blend = Math.max(0, Math.min(1, edge / rBlend));
        const smooth = blend * blend * (3 - 2 * blend);
        const carved = -26 * (1 - smooth) + h * smooth;
        h = Math.min(h, carved);
      }
    }
  }

  return Math.max(-48, h);
}

export function isOverRunway(
  x: number,
  z: number,
  mapId: MapId = 'COASTAL',
  operationalRunwayIds?: Set<string>,
): {
  onRunway: boolean;
  elevation: number;
  runwayId: string | null;
  team: TeamId | null;
  isCarrier: boolean;
} {
  const runways = getMapRunways(mapId);
  for (const rw of runways) {
    if (operationalRunwayIds && !operationalRunwayIds.has(rw.id)) continue;
    if (Math.abs(x - rw.x) <= rw.halfWidth + 10 && Math.abs(z - rw.z) <= rw.halfLen + 18) {
      return {
        onRunway: true,
        elevation: rw.y,
        runwayId: rw.id,
        team: rw.team,
        isCarrier: Boolean(rw.isCarrier),
      };
    }
  }
  return {
    onRunway: false,
    elevation: terrainHeightAt(x, z, mapId),
    runwayId: null,
    team: null,
    isCarrier: false,
  };
}

export function createInitialFacilities(mapId: MapId): FacilitySpec[] {
  const runways = getMapRunways(mapId);
  const facilities: FacilitySpec[] = [];

  for (const rw of runways) {
    if (rw.isCarrier) {
      facilities.push({
        id: `FAC_${rw.id}_CARRIER`,
        team: rw.team,
        kind: 'CARRIER',
        labelKo: rw.labelKo,
        x: rw.x,
        y: 0,
        z: rw.z,
        yaw: rw.yaw,
        radius: 170,
        maxHp: rw.maxHp,
        runwayId: rw.id,
      });
      // Escort destroyers flanking carrier
      facilities.push({
        id: `FAC_${rw.id}_FLEET_W`,
        team: rw.team,
        kind: 'FLEET',
        labelKo: `${rw.team === 'BLUE' ? '블루' : '레드'} 이지스 호위함`,
        x: rw.x - 520,
        y: 0,
        z: rw.z + (rw.team === 'BLUE' ? -320 : 320),
        yaw: rw.yaw,
        radius: 90,
        maxHp: 1350,
      });
      facilities.push({
        id: `FAC_${rw.id}_FLEET_E`,
        team: rw.team,
        kind: 'FLEET',
        labelKo: `${rw.team === 'BLUE' ? '블루' : '레드'} 방공 구축함`,
        x: rw.x + 520,
        y: 0,
        z: rw.z + (rw.team === 'BLUE' ? -320 : 320),
        yaw: rw.yaw,
        radius: 90,
        maxHp: 1350,
      });
      continue;
    }

    // Runway facility itself
    facilities.push({
      id: `FAC_${rw.id}_RW`,
      team: rw.team,
      kind: 'RUNWAY',
      labelKo: rw.labelKo,
      x: rw.x,
      y: rw.y,
      z: rw.z,
      yaw: rw.yaw,
      radius: 145,
      maxHp: rw.maxHp,
      runwayId: rw.id,
    });

    const side = rw.team === 'BLUE' ? 1 : -1;
    const prefix = `${rw.team === 'BLUE' ? '블루' : '레드'} ${rw.isMain ? '본기지' : '전진기지'}`;

    if (rw.isMain) {
      // Main airbase cluster: Airbase Command, Hangar, Control Tower, Fuel Depot, Radar, AA site
      facilities.push(
        {
          id: `FAC_${rw.team}_AIRBASE`,
          team: rw.team,
          kind: 'AIRBASE',
          labelKo: `${prefix} 항공단 본부`,
          x: rw.x + 110 * side,
          y: rw.y,
          z: rw.z - 80 * side,
          yaw: rw.yaw,
          radius: 75,
          maxHp: 2100,
        },
        {
          id: `FAC_${rw.team}_HANGAR`,
          team: rw.team,
          kind: 'HANGAR',
          labelKo: `${prefix} 정비 격납고`,
          x: rw.x + 105 * side,
          y: rw.y,
          z: rw.z + 110 * side,
          yaw: rw.yaw,
          radius: 68,
          maxHp: 1450,
        },
        {
          id: `FAC_${rw.team}_TOWER`,
          team: rw.team,
          kind: 'TOWER',
          labelKo: `${prefix} 항공 관제탑`,
          x: rw.x - 95 * side,
          y: rw.y,
          z: rw.z - 40 * side,
          yaw: rw.yaw,
          radius: 52,
          maxHp: 1100,
        },
        {
          id: `FAC_${rw.team}_FUEL`,
          team: rw.team,
          kind: 'FUEL_DEPOT',
          labelKo: `${prefix} 항공유 저장소`,
          x: rw.x + 215 * side,
          y: rw.y,
          z: rw.z + 40 * side,
          yaw: rw.yaw,
          radius: 66,
          maxHp: 1050,
        },
        {
          id: `FAC_${rw.team}_RADAR`,
          team: rw.team,
          kind: 'RADAR',
          labelKo: `${prefix} 장거리 감시레이더`,
          x: rw.x - 240 * side,
          y: Math.max(rw.y, terrainHeightAt(rw.x - 240 * side, rw.z + 220 * side, mapId)),
          z: rw.z + 220 * side,
          yaw: rw.yaw,
          radius: 58,
          maxHp: 1150,
        },
        {
          id: `FAC_${rw.team}_AA_MAIN`,
          team: rw.team,
          kind: 'AA_SITE',
          labelKo: `${prefix} 지대공 방공포대`,
          x: rw.x - 210 * side,
          y: Math.max(rw.y, terrainHeightAt(rw.x - 210 * side, rw.z - 340 * side, mapId)),
          z: rw.z - 340 * side,
          yaw: rw.yaw,
          radius: 55,
          maxHp: 1000,
        },
      );
    } else {
      // Forward strip support: Forward Radar + AA Site + Ground Base
      facilities.push(
        {
          id: `FAC_${rw.team}_AA_FWD`,
          team: rw.team,
          kind: 'AA_SITE',
          labelKo: `${prefix} 방공 미사일 포대`,
          x: rw.x + 160 * side,
          y: rw.y,
          z: rw.z - 150 * side,
          yaw: rw.yaw,
          radius: 54,
          maxHp: 950,
        },
        {
          id: `FAC_${rw.team}_GROUND_FWD`,
          team: rw.team,
          kind: 'GROUND_BASE',
          labelKo: `${prefix} 전술 보급기지`,
          x: rw.x - 140 * side,
          y: rw.y,
          z: rw.z + 120 * side,
          yaw: rw.yaw,
          radius: 65,
          maxHp: 1250,
        },
      );
    }
  }

  // Strategic Command Centers & Midfield Ground/Naval Objectives
  const cmdBlueZ = mapId === 'NAVAL' ? 2450 : 4100;
  const cmdBlueX = mapId === 'NAVAL' ? -4050 : 2100;
  const cmdRedZ = -cmdBlueZ;
  const cmdRedX = -cmdBlueX;

  facilities.push(
    {
      id: 'FAC_BLUE_COMMAND',
      team: 'BLUE',
      kind: 'COMMAND',
      labelKo: '블루 전구 작전지휘소',
      x: cmdBlueX,
      y: Math.max(4, terrainHeightAt(cmdBlueX, cmdBlueZ, mapId)),
      z: cmdBlueZ,
      yaw: 0,
      radius: 82,
      maxHp: 2300,
    },
    {
      id: 'FAC_RED_COMMAND',
      team: 'RED',
      kind: 'COMMAND',
      labelKo: '레드 전구 작전지휘소',
      x: cmdRedX,
      y: Math.max(4, terrainHeightAt(cmdRedX, cmdRedZ, mapId)),
      z: cmdRedZ,
      yaw: Math.PI,
      radius: 82,
      maxHp: 2300,
    },
  );

  // Add Naval patrol fleets in carved fjord basins on COASTAL
  if (mapId === 'COASTAL') {
    facilities.push(
      {
        id: 'FAC_BLUE_COAST_FLEET',
        team: 'BLUE',
        kind: 'FLEET',
        labelKo: '블루 해협 초계함대',
        x: -1000,
        y: 0,
        z: 1950,
        yaw: 0,
        radius: 95,
        maxHp: 1450,
      },
      {
        id: 'FAC_RED_COAST_FLEET',
        team: 'RED',
        kind: 'FLEET',
        labelKo: '레드 해협 초계함대',
        x: 1000,
        y: 0,
        z: -1950,
        yaw: Math.PI,
        radius: 95,
        maxHp: 1450,
      },
    );
  } else if (mapId === 'URBAN' || mapId === 'DESERT' || mapId === 'AIRBASE' || mapId === 'MOUNTAIN') {
    facilities.push(
      {
        id: 'FAC_BLUE_GROUND_MID',
        team: 'BLUE',
        kind: 'GROUND_BASE',
        labelKo: '블루 전선 기갑지휘대',
        x: -1750,
        y: Math.max(4, terrainHeightAt(-1750, 1450, mapId)),
        z: 1450,
        yaw: 0,
        radius: 75,
        maxHp: 1350,
      },
      {
        id: 'FAC_RED_GROUND_MID',
        team: 'RED',
        kind: 'GROUND_BASE',
        labelKo: '레드 전선 기갑지휘대',
        x: 1750,
        y: Math.max(4, terrainHeightAt(1750, -1450, mapId)),
        z: -1450,
        yaw: Math.PI,
        radius: 75,
        maxHp: 1350,
      },
    );
  }

  // War Thunder-style contested frontline artillery & supply columns across wider battlefield
  if (mapId !== 'NAVAL') {
    const artyPositions: Array<{ id: string; team: TeamId; x: number; z: number; kind: FacilityKind; label: string; hp: number }> = [
      { id: 'FAC_BLUE_ARTY_W', team: 'BLUE', x: -3400, z: 1150, kind: 'AA_SITE', label: '블루 서부 전선 야포·방공진지', hp: 900 },
      { id: 'FAC_BLUE_ARTY_E', team: 'BLUE', x: 3200, z: 1300, kind: 'GROUND_BASE', label: '블루 동부 보급·장갑 집결지', hp: 1150 },
      { id: 'FAC_RED_ARTY_W', team: 'RED', x: -3200, z: -1300, kind: 'GROUND_BASE', label: '레드 서부 보급·장갑 집결지', hp: 1150 },
      { id: 'FAC_RED_ARTY_E', team: 'RED', x: 3400, z: -1150, kind: 'AA_SITE', label: '레드 동부 전선 야포·방공진지', hp: 900 },
    ];
    for (const a of artyPositions) {
      const elev = terrainHeightAt(a.x, a.z, mapId);
      if (elev < 2 && mapId === 'COASTAL') continue;
      facilities.push({
        id: a.id,
        team: a.team,
        kind: a.kind,
        labelKo: a.label,
        x: a.x,
        y: Math.max(4, elev),
        z: a.z,
        yaw: a.team === 'BLUE' ? 0 : Math.PI,
        radius: 68,
        maxHp: a.hp,
      });
    }
  }

  return facilities;
}

export function createInitialSectors(mapId: MapId): SectorSpec[] {
  if (mapId === 'NAVAL') {
    return [
      { id: 'SEC_ALPHA', label: 'A', labelKo: 'A 해역 (서부 환초)', x: -4200, y: 850, z: 320, radius: 1750 },
      { id: 'SEC_BRAVO', label: 'B', labelKo: 'B 해역 (중앙 공역)', x: 0, y: 950, z: 0, radius: 1850 },
      { id: 'SEC_CHARLIE', label: 'C', labelKo: 'C 해역 (동부 공역)', x: 4200, y: 850, z: -320, radius: 1750 },
    ];
  }
  return [
    { id: 'SEC_ALPHA', label: 'A', labelKo: 'A 거점 (서부 회랑)', x: -4200, y: 900, z: 500, radius: 1750 },
    { id: 'SEC_BRAVO', label: 'B', labelKo: 'B 거점 (중앙 공역)', x: 0, y: 1050, z: 0, radius: 1850 },
    { id: 'SEC_CHARLIE', label: 'C', labelKo: 'C 거점 (동부 고지)', x: 4200, y: 900, z: -500, radius: 1750 },
  ];
}
