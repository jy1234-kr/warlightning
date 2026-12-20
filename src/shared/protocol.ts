export * from './aircraftCatalog';
export * from './aircraftMods';
export * from './maps';
export * from './pilotEconomy';
export * from './weaponStats';

import type {
  AiRole,
  BombKind,
  LoadoutId,
  MissileKind,
  MissileSeekerKind,
  ProjectileKind,
  TeamId,
  UnitType,
  WeaponName,
} from './aircraftCatalog';
import type { AircraftModConfig } from './aircraftMods';
import { getMapRunways, type FacilityKind, type MapId, type RunwaySpec } from './maps';

export type GameMode =
  | 'AIR_SUPERIORITY'
  | 'TEAM_DEATHMATCH'
  | 'STRATEGIC_BOMBING'
  | 'BOMBER_ESCORT'
  | 'INTERCEPTION'
  | 'CARRIER_WARFARE'
  | 'TOTAL_WAR'
  | 'SURVIVAL';

export const ALL_GAME_MODES: GameMode[] = [
  'AIR_SUPERIORITY',
  'TEAM_DEATHMATCH',
  'STRATEGIC_BOMBING',
  'BOMBER_ESCORT',
  'INTERCEPTION',
  'CARRIER_WARFARE',
  'TOTAL_WAR',
  'SURVIVAL',
];

export type AircraftPartName = 'wing' | 'tail' | 'engine' | 'controls' | 'fuelTank' | 'gear';
export type AircraftPartHealth = Record<AircraftPartName, number>;
export type AiDifficulty = 'RECRUIT' | 'VETERAN' | 'ACE';
export type WingmanOrder = 'FOLLOW' | 'ATTACK_TARGET' | 'GROUND_STRIKE' | 'COVER_ME' | 'RTB';
export type WeatherMode = 'CLEAR' | 'OVERCAST' | 'STORM';
export type TimeOfDay = 'DAY' | 'DAWN' | 'NIGHT';
export type RwrWarningKind = 'SCAN' | 'TRACK' | 'LAUNCH';
export type GroundUnitKind = 'SPAAG' | 'TANK' | 'APC';

export interface CampaignTheaterState {
  sortiesPlayed: number;
  wins: number;
  winStreak: number;
  airSuperiorityBonus: number;
  logisticsBonus: number;
  radarSuppression: number;
  lastOutcome: 'WIN' | 'LOSS' | null;
}

export interface GameModeMeta {
  id: GameMode;
  labelKo: string;
  shortKo: string;
  descKo: string;
  defaultMapId: MapId;
}

export function getGameModeMeta(mode: GameMode): GameModeMeta {
  switch (mode) {
    case 'AIR_SUPERIORITY':
      return {
        id: 'AIR_SUPERIORITY',
        labelKo: 'Air Superiority · 공중 우세전',
        shortKo: '공중 우세',
        descKo: '중앙 A/B/C 공역 거점을 점령·유지하여 제공권을 장악하고 적군 전력을 고갈시키세요.',
        defaultMapId: 'AIRBASE',
      };
    case 'TEAM_DEATHMATCH':
      return {
        id: 'TEAM_DEATHMATCH',
        labelKo: 'Team Deathmatch · 공중 섬멸전',
        shortKo: '공중 섬멸',
        descKo: '기지 타격 없이 오직 적 항공기를 격추하여 목표 격추 점수에 먼저 도달하는 팀이 승리합니다.',
        defaultMapId: 'MOUNTAIN',
      };
    case 'STRATEGIC_BOMBING':
      return {
        id: 'STRATEGIC_BOMBING',
        labelKo: 'Strategic Bombing · 전략 폭격 임무',
        shortKo: '폭격 임무',
        descKo: '폭격기와 공격기로 적 지휘소·활주로·연료고·격납고를 파괴해 전쟁 기여도를 완수하세요.',
        defaultMapId: 'DESERT',
      };
    case 'BOMBER_ESCORT':
      return {
        id: 'BOMBER_ESCORT',
        labelKo: 'Bomber Escort · 항공기 호위 임무',
        shortKo: '호위 임무',
        descKo: '아군 전략 폭격기 편대(B-52/Su-34)를 목표 지점까지 엄호하고 적 편대의 공격을 차단하세요.',
        defaultMapId: 'URBAN',
      };
    case 'INTERCEPTION':
      return {
        id: 'INTERCEPTION',
        labelKo: 'Interception · 방공 요격전',
        shortKo: '요격 임무',
        descKo: '고고도로 침투하는 적 폭격기와 공격 편대를 조기경보 통제 하에 신속히 요격하세요.',
        defaultMapId: 'COASTAL',
      };
    case 'CARRIER_WARFARE':
      return {
        id: 'CARRIER_WARFARE',
        labelKo: 'Carrier Warfare · 항모 기동함대전',
        shortKo: '항모전',
        descKo: '해상 항공모함과 호위 구축함단을 중심으로 함재기 출격, 대함 타격, 항모 격침을 벌이세요.',
        defaultMapId: 'NAVAL',
      };
    case 'SURVIVAL':
      return {
        id: 'SURVIVAL',
        labelKo: 'Survival Defense · 생존 방어전',
        shortKo: '생존전',
        descKo: '아군 편대와 함께 점차 강력해지는 적 AI 공습 웨이브를 버텨내며 기지를 사수하세요.',
        defaultMapId: 'AIRBASE',
      };
    case 'TOTAL_WAR':
    default:
      return {
        id: 'TOTAL_WAR',
        labelKo: 'Total War · AI 혼합 대규모 전면전',
        shortKo: '전면전',
        descKo: '공중 거점, 지상군 기갑·방공, 항공모함·함대, 조기경보·급유 지원이 모두 맞물린 총력전입니다.',
        defaultMapId: 'ISLAND',
      };
  }
}

export type BotAssignmentMode = 'RANDOM' | 'MANUAL';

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

export interface RunwayStatusSnapshot {
  id: string;
  team: TeamId;
  labelKo: string;
  isMain: boolean;
  isCarrier?: boolean;
  hp: number;
  maxHp: number;
  destructionPct: number;
}

export interface FacilitySnapshot {
  id: string;
  team: TeamId;
  kind: FacilityKind;
  labelKo: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  radius: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  runwayId?: string;
}

export interface SectorSnapshot {
  id: string;
  label: string;
  labelKo: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  owner: TeamId | null;
  progress: number; // -100 (RED) .. 0 (NEUTRAL) .. +100 (BLUE)
  blueCount: number;
  redCount: number;
}

export interface WarStatusSnapshot {
  blueWarPoints: number;
  redWarPoints: number;
  warTargetPoints: number;
  warProgress: number; // -100 (RED dominant) .. 0 (even) .. +100 (BLUE dominant)
  blueRunwayOperational: boolean;
  redRunwayOperational: boolean;
  blueCarrierOperational: boolean;
  redCarrierOperational: boolean;
  blueRadarActive: boolean;
  redRadarActive: boolean;
  blueAwacsActive: boolean;
  redAwacsActive: boolean;
  blueFuelDepotActive: boolean;
  redFuelDepotActive: boolean;
  blueHangarActive: boolean;
  redHangarActive: boolean;
  blueTowerActive: boolean;
  redTowerActive: boolean;
  blueCommandAlive: boolean;
  redCommandAlive: boolean;
}

export type HudMasterMode = 'NAV' | 'AA' | 'AG';

export interface PlayerSnapshot {
  id: string;
  callsign: string;
  team: TeamId;
  unitType: UnitType;
  loadoutId: LoadoutId;
  aiRole: AiRole;
  isBot: boolean;
  alive: boolean;
  onGround: boolean;
  gearDown: boolean;
  vtolHover: boolean;
  wingSweep: number; // 0 (spread) .. 1 (swept)
  stealthLowAlt: boolean;
  refueling: boolean;
  awacsLinked: boolean;
  carrierArrested: boolean;
  groundedByRunway?: boolean;
  respawnTimer: number;
  hp: number;
  maxHp: number;
  parts: AircraftPartHealth;
  fuel: number;
  maxFuel: number;
  gLoad: number;
  gStamina: number;
  engineTemp: number;
  fuelLeaking: boolean;
  ecmActive: boolean;
  radarEmitting: boolean;
  flapsLevel: 0 | 1 | 2;
  airbrake: boolean;
  isWingman?: boolean;
  wingmanOrder?: WingmanOrder;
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
  customMod?: AircraftModConfig;
}

export interface VehicleSnapshot {
  id: string;
  team: TeamId;
  controllerId: string | null;
  callsign: string;
  unitKind?: GroundUnitKind;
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
  kind: ProjectileKind;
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

export interface BotRosterConfig {
  mode: BotAssignmentMode;
  blueUnits: UnitType[];
  redUnits: UnitType[];
}

export interface RoomSummary {
  roomId: string;
  mode: GameMode;
  mapId: MapId;
  humans: number;
  bots: number;
  blueScore: number;
  redScore: number;
  warProgress: number;
  botAssignmentMode?: BotAssignmentMode;
  aiDifficulty?: AiDifficulty;
  weather?: WeatherMode;
  timeOfDay?: TimeOfDay;
}

export interface RoomStatePayload {
  roomId: string;
  mode: GameMode;
  mapId: MapId;
  botAssignmentMode: BotAssignmentMode;
  aiDifficulty: AiDifficulty;
  weather: WeatherMode;
  timeOfDay: TimeOfDay;
  survivalWave: number;
  survivalEnemiesLeft: number;
  wingmanOrder: WingmanOrder;
  wingmanCount: number;
  campaignTheater: CampaignTheaterState;
  scoreLimit: number;
  serverTime: number;
  blueScore: number;
  redScore: number;
  blueBaseHp: number;
  redBaseHp: number;
  maxBaseHp: number;
  runways: RunwayStatusSnapshot[];
  facilities: FacilitySnapshot[];
  sectors: SectorSnapshot[];
  warStatus: WarStatusSnapshot;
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
      mapId?: MapId;
      team?: TeamId;
      unitType?: UnitType;
      loadoutId?: LoadoutId;
      runwayIndex?: number;
      fillBots?: boolean;
      botAssignmentMode?: BotAssignmentMode;
      botUnitsBlue?: UnitType[];
      botUnitsRed?: UnitType[];
      customMod?: AircraftModConfig;
      aiDifficulty?: AiDifficulty;
      weather?: WeatherMode;
      timeOfDay?: TimeOfDay;
      campaignTheater?: CampaignTheaterState;
    }
  | {
      type: 'switch_unit';
      unitType: UnitType;
      loadoutId?: LoadoutId;
      runwayIndex?: number;
      customMod?: AircraftModConfig;
    }
  | {
      type: 'update_bot_config';
      fillBots?: boolean;
      botAssignmentMode: BotAssignmentMode;
      botUnitsBlue?: UnitType[];
      botUnitsRed?: UnitType[];
      aiDifficulty?: AiDifficulty;
    }
  | {
      type: 'wingman_command';
      order: WingmanOrder;
      targetId?: string | null;
    }
  | {
      type: 'toggle_ew';
      ecmActive?: boolean;
      radarEmitting?: boolean;
    }
  | {
      type: 'set_environment';
      weather?: WeatherMode;
      timeOfDay?: TimeOfDay;
      aiDifficulty?: AiDifficulty;
    }
  | {
      type: 'structural_damage';
      part: AircraftPartName;
      damage: number;
      reason: 'OVER_G' | 'HARD_LANDING';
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
      vtolHover?: boolean;
      wingSweep?: number;
      flapsLevel?: 0 | 1 | 2;
      airbrake?: boolean;
      ecmActive?: boolean;
      radarEmitting?: boolean;
      gStamina?: number;
      engineTemp?: number;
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
      kind?: ProjectileKind;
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
      mapId: MapId;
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
      damagedPart?: AircraftPartName;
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
      reason:
        | 'BASE_DESTROYED'
        | 'AIR_SUPERIORITY'
        | 'WAR_VICTORY'
        | 'CARRIER_SUNK'
        | 'SURVIVAL_VICTORY'
        | 'SURVIVAL_DEFEAT';
    }
  | {
      type: 'lock_warning';
      targetId: string;
      attackerId: string;
      attackerPos: Vec3;
      seeker: MissileSeekerKind;
      missileIncoming: boolean;
      warningKind?: RwrWarningKind;
    }
  | {
      type: 'pong';
      t: number;
    }
  | {
      type: 'error';
      message: string;
    };

export const BOMB_GRAVITY = 26;
export const BOMB_DRAG = 0.025;

// Default coastal runways & base positions exported for backward compatibility
export const RUNWAYS: RunwaySpec[] = getMapRunways('COASTAL');
export const BLUE_RUNWAY = RUNWAYS[0];
export const RED_RUNWAY = RUNWAYS[2];
export const BLUE_BASE_POS: Vec3 = { x: 88, y: BLUE_RUNWAY.y, z: BLUE_RUNWAY.z };
export const RED_BASE_POS: Vec3 = { x: 88, y: RED_RUNWAY.y, z: RED_RUNWAY.z };
export const MAX_BASE_HP = 2600;
