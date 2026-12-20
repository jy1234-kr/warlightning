import {
  ARENA_RADIUS,
  LOW_ALT_STEALTH_AGL,
  WATER_LEVEL,
  getAircraftFlightSpecs,
  getBombStats,
  getCannonStats,
  getCannonStatsByProjectileKind,
  getLoadoutPreset,
  getMapRunways,
  getMissileStats,
  terrainHeightAt,
  type AiDifficulty,
  type AiRole,
  type BombKind,
  type BombSnapshot,
  type BotAssignmentMode,
  type CampaignTheaterState,
  type ChaffSnapshot,
  type FacilitySnapshot,
  type FlareSnapshot,
  type GameMode,
  type GroundUnitKind,
  type KillFeedItem,
  type LoadoutId,
  type MapId,
  type MissileKind,
  type MissileSeekerKind,
  type MissileSnapshot,
  type PlayerSnapshot,
  type ProjectileKind,
  type ProjectileSnapshot,
  type Quat,
  type RunwaySpec,
  type SectorSnapshot,
  type ServerMessage,
  type TeamId,
  type TimeOfDay,
  type UnitType,
  type Vec3,
  type VehicleSnapshot,
  type WeaponName,
  type WeatherMode,
  type WingmanOrder,
} from './protocol';
import { clamp, quatFromForwardAndUp, vecNorm } from './simMath';

export type AiCombatState =
  | 'CAP_PATROL'
  | 'SECTOR_CONTEST'
  | 'BVR_INTERCEPT'
  | 'BVR_CRANK'
  | 'BFM_ENGAGE'
  | 'BOMBER_ESCORT'
  | 'GROUND_STRIKE'
  | 'AWACS_ORBIT'
  | 'TANKER_ORBIT'
  | 'DEFENSIVE_NOTCH'
  | 'DEFENSIVE_BREAK'
  | 'RTB_REFUEL';

import type { AircraftModConfig } from './aircraftMods';

export interface RoomTransport {
  sendToPlayer: (playerId: string, msg: ServerMessage) => void;
  broadcast: (msg: ServerMessage) => void;
}

export interface ServerPlayer extends PlayerSnapshot {
  runwayIndex: number;
  lastUpdateAt: number;
  serviceTimer: number;
  aiFireCooldown: number;
  aiMissileCooldown: number;
  aiBombCooldown: number;
  aiFlareCooldown: number;
  aiChaffCooldown: number;
  aiManeuverPhase: number;
  aiState: AiCombatState;
  aiStateTimer: number;
  aiOrbitDir: number;
  aiCrankDir: number;
  botSlotIndex: number;
  customMod?: AircraftModConfig;
}

export interface ServerVehicle extends VehicleSnapshot {
  unitKind: GroundUnitKind;
  homeX: number;
  homeZ: number;
  advanceTargetX?: number;
  advanceTargetZ?: number;
  patrolPhase: number;
  aiFireCooldown: number;
  aiMissileCooldown: number;
  missileReloadTimer: number;
}

export interface ServerFacility extends FacilitySnapshot {
  aiFireCooldown: number;
  aiMissileCooldown: number;
  patrolPhase: number;
}

export interface ServerSector extends SectorSnapshot {}

export interface ServerProjectile extends ProjectileSnapshot {
  ttl: number;
}

export interface ServerMissile extends MissileSnapshot {
  ttl: number;
  maxTtl: number;
  boostTime: number;
  speed: number;
  maxSpeed: number;
  maxTurnRate: number;
  damage: number;
}

export interface ServerBomb extends BombSnapshot {
  ttl: number;
  elapsed: number;
  speed: number;
  targetId: string | null;
}

export interface ServerFlare extends FlareSnapshot {
  ttl: number;
}

export interface ServerChaff extends ChaffSnapshot {
  ttl: number;
}

export interface RoomState {
  roomId: string;
  mode: GameMode;
  mapId: MapId;
  scoreLimit: number;
  warTargetPoints: number;
  fillBots: boolean;
  botAssignmentMode: BotAssignmentMode;
  botUnitsBlue: UnitType[];
  botUnitsRed: UnitType[];
  aiDifficulty: AiDifficulty;
  weather: WeatherMode;
  timeOfDay: TimeOfDay;
  survivalWave: number;
  survivalWaveTimer: number;
  wingmanOrder: WingmanOrder;
  wingmanTargetId: string | null;
  campaignTheater: CampaignTheaterState;
  rwrScanAccum: number;
  blueScore: number;
  redScore: number;
  blueWarPoints: number;
  redWarPoints: number;
  blueBaseHp: number;
  redBaseHp: number;
  maxBaseHp: number;
  runwayHp: Record<string, number>;
  facilities: Map<string, ServerFacility>;
  sectors: ServerSector[];
  matchWinner: TeamId | null;
  players: Map<string, ServerPlayer>;
  vehicles: Map<string, ServerVehicle>;
  projectiles: ServerProjectile[];
  missiles: ServerMissile[];
  bombs: ServerBomb[];
  flares: ServerFlare[];
  chaff: ServerChaff[];
  killFeed: KillFeedItem[];
  shootdownLog: KillFeedItem[];
  lastEmptyAt: number;
  sectorTickAccum: number;
}

export function getCannonKindForUnit(unitType: UnitType): ProjectileKind {
  switch (unitType) {
    case 'AC130':
      return 'M102';
    case 'A10':
      return 'GAU8';
    case 'AH64':
      return 'M230';
    case 'P51':
    case 'MQ9':
      return 'M250';
    case 'AV8B':
    case 'F35':
    case 'C130':
    case 'V22':
      return 'GAU12';
    case 'M2000':
      return 'DEFA554';
    case 'MIG29':
    case 'SU25':
    case 'SU27':
    case 'SU30SM':
    case 'SU34':
    case 'SU35S':
    case 'SU57':
    case 'J20':
      return 'GSH30';
    case 'MIG21':
    case 'MIG31':
    case 'SU24':
    case 'TU160':
      return 'GSH23';
    case 'TYPHOON':
    case 'GRIPEN':
    case 'TORNADO':
      return 'BK27';
    case 'RAFALE':
      return 'GIAT30';
    case 'AA_VEHICLE':
      return 'FLAK';
    default:
      return 'CANNON';
  }
}

export function getProjectileKindForWeapon(
  cannon: import('./protocol').CannonWeaponName,
): ProjectileKind {
  return getCannonStats(cannon).projectileKind;
}

export function getCannonWeaponName(kind: ProjectileKind): Exclude<WeaponName, 'TERRAIN'> {
  return getCannonStatsByProjectileKind(kind).id;
}

export function isStandoffBomb(kind: BombKind | null): boolean {
  if (!kind) return false;
  return getBombStats(kind).standoff;
}

export function getMissileBallistics(kind: MissileKind, seeker: MissileSeekerKind): {
  maxSpeed: number;
  maxTurnRate: number;
  boostTime: number;
  damage: number;
  maxTtl: number;
  startBonus: number;
  splashRadius: number;
} {
  const s = getMissileStats(kind);
  return {
    maxSpeed: kind === 'SAM' && seeker === 'RADAR' ? 560 : s.maxSpeed,
    maxTurnRate: s.maxTurnRate,
    boostTime: s.boostTime,
    damage: s.damage,
    maxTtl: s.maxTtl,
    startBonus: s.startBonus,
    splashRadius: s.splashRadius,
  };
}

export function getOperationalRunwaySet(room: RoomState): Set<string> {
  const active = new Set<string>();
  const runways = getMapRunways(room.mapId);
  for (const rw of runways) {
    if ((room.runwayHp[rw.id] ?? rw.maxHp) > 0) {
      active.add(rw.id);
    }
  }
  return active;
}

export function pickIntactRunway(
  team: TeamId,
  preferredIndex = 0,
  runwayHp?: Record<string, number>,
  mapId: MapId = 'COASTAL',
  unitType?: UnitType,
): { runway: RunwaySpec; allDestroyed: boolean; fallbackUsed: boolean } {
  const allTeamRunways = getMapRunways(mapId).filter((r) => r.team === team);
  const spec = unitType ? getAircraftFlightSpecs(unitType) : null;
  // Prefer carrier deck for carrier-capable units if available, otherwise prefer non-carrier strips for heavy bombers
  let teamRunways = allTeamRunways;
  if (spec) {
    if (spec.carrierCapable) {
      const carriers = allTeamRunways.filter((r) => r.isCarrier);
      if (carriers.length > 0 && preferredIndex === 0) {
        teamRunways = [...carriers, ...allTeamRunways.filter((r) => !r.isCarrier)];
      }
    } else if (
      unitType === 'B52' ||
      unitType === 'B2' ||
      unitType === 'B21' ||
      unitType === 'B1B' ||
      unitType === 'B36' ||
      unitType === 'TU160' ||
      unitType === 'C17' ||
      unitType === 'C130' ||
      unitType === 'AC130' ||
      unitType === 'E3' ||
      unitType === 'KC135'
    ) {
      const landStrips = allTeamRunways.filter((r) => !r.isCarrier);
      if (landStrips.length > 0) teamRunways = landStrips;
    }
  }

  const requested =
    teamRunways[Math.abs(preferredIndex) % Math.max(1, teamRunways.length)] ||
    allTeamRunways[0] ||
    getMapRunways(mapId)[0];

  if (!runwayHp) {
    return { runway: requested, allDestroyed: false, fallbackUsed: false };
  }
  if ((runwayHp[requested.id] ?? requested.maxHp) > 0) {
    return { runway: requested, allDestroyed: false, fallbackUsed: false };
  }
  const intact =
    teamRunways.find((rw) => (runwayHp[rw.id] ?? rw.maxHp) > 0) ||
    allTeamRunways.find((rw) => (runwayHp[rw.id] ?? rw.maxHp) > 0);
  if (intact) {
    return { runway: intact, allDestroyed: false, fallbackUsed: true };
  }
  return { runway: requested, allDestroyed: true, fallbackUsed: false };
}

export function getRunwaySpawnPose(
  team: TeamId,
  runwayIndex = 0,
  laneOffset = 0,
  runwayHp?: Record<string, number>,
  mapId: MapId = 'COASTAL',
  unitType?: UnitType,
): { pos: Vec3; quat: Quat; vel: Vec3; allDestroyed: boolean; isCarrier: boolean } {
  const { runway: rw, allDestroyed } = pickIntactRunway(team, runwayIndex, runwayHp, mapId, unitType);
  const laneX = rw.x + ((laneOffset % 3) - 1) * (rw.isCarrier ? 9 : 14);
  const offsetZ = rw.halfLen * (rw.isCarrier ? 0.55 : 0.72);
  if (team === 'BLUE') {
    const pos = { x: laneX, y: rw.y + 1.56, z: rw.z + offsetZ };
    const forward = { x: 0, y: 0, z: -1 };
    return {
      pos,
      quat: quatFromForwardAndUp(forward),
      vel: { x: 0, y: 0, z: 0 },
      allDestroyed,
      isCarrier: Boolean(rw.isCarrier),
    };
  }
  const pos = { x: laneX, y: rw.y + 1.56, z: rw.z - offsetZ };
  const forward = { x: 0, y: 0, z: 1 };
  return {
    pos,
    quat: quatFromForwardAndUp(forward),
    vel: { x: 0, y: 0, z: 0 },
    allDestroyed,
    isCarrier: Boolean(rw.isCarrier),
  };
}

export function getAirSpawnPose(
  team: TeamId,
  unitType: UnitType,
  indexOffset = 0,
  runwayHp?: Record<string, number>,
  mapId: MapId = 'COASTAL',
): { pos: Vec3; quat: Quat; vel: Vec3 } {
  const { runway } = pickIntactRunway(team, indexOffset, runwayHp, mapId, unitType);
  const spread = ((indexOffset % 5) - 2) * 620;
  const spec = getAircraftFlightSpecs(unitType);
  const cruise = spec.cruiseSpeed || 175;
  const alt =
    spec.role === 'INTERCEPTOR'
      ? 1550 + (indexOffset % 3) * 180
      : spec.role === 'AWACS'
        ? 1620
        : spec.role === 'TANKER'
          ? 1120
          : spec.role === 'BOMBER'
            ? 1080 + (indexOffset % 3) * 95
            : 660 + (indexOffset % 3) * 95;
  if (team === 'BLUE') {
    const pos = {
      x: clamp(runway.x + spread, -ARENA_RADIUS * 0.7, ARENA_RADIUS * 0.7),
      y: alt,
      z: clamp(runway.z - 800, -ARENA_RADIUS * 0.75, ARENA_RADIUS * 0.75),
    };
    const forward = vecNorm({ x: -spread * 0.1, y: 0, z: -1 });
    return {
      pos,
      quat: quatFromForwardAndUp(forward),
      vel: { x: forward.x * cruise, y: forward.y * cruise, z: forward.z * cruise },
    };
  }
  const pos = {
    x: clamp(runway.x + spread, -ARENA_RADIUS * 0.7, ARENA_RADIUS * 0.7),
    y: alt,
    z: clamp(runway.z + 800, -ARENA_RADIUS * 0.75, ARENA_RADIUS * 0.75),
  };
  const forward = vecNorm({ x: -spread * 0.1, y: 0, z: 1 });
  return {
    pos,
    quat: quatFromForwardAndUp(forward),
    vel: { x: forward.x * cruise, y: forward.y * cruise, z: forward.z * cruise },
  };
}

export function getAaSpawnPose(
  team: TeamId,
  indexOffset = 0,
  mapId: MapId = 'COASTAL',
): { pos: Vec3; heading: number } {
  const side = indexOffset % 2 === 0 ? -1 : 1;
  const teamRunways = getMapRunways(mapId).filter((r) => r.team === team && !r.isCarrier);
  const rw = teamRunways[indexOffset % Math.max(1, teamRunways.length)] || getMapRunways(mapId)[0];
  if (team === 'BLUE') {
    const x = rw.x + side * 145;
    const z = rw.z - 280 - Math.floor(indexOffset / 2) * 220;
    return { pos: { x, y: Math.max(WATER_LEVEL + 1, terrainHeightAt(x, z, mapId)), z }, heading: 0 };
  }
  const x = rw.x + side * 145;
  const z = rw.z + 280 + Math.floor(indexOffset / 2) * 220;
  return { pos: { x, y: Math.max(WATER_LEVEL + 1, terrainHeightAt(x, z, mapId)), z }, heading: Math.PI };
}

export function hasActiveTeamAwacsOrRadar(room: RoomState, team: TeamId): { radar: boolean; awacs: boolean } {
  let radar = false;
  for (const fac of room.facilities.values()) {
    if (fac.team === team && !fac.destroyed && (fac.kind === 'RADAR' || fac.kind === 'CARRIER')) {
      radar = true;
      break;
    }
  }
  let awacs = false;
  for (const p of room.players.values()) {
    if (p.alive && p.team === team && !p.onGround && p.unitType === 'E3') {
      awacs = true;
      break;
    }
  }
  return { radar, awacs };
}

export function getTeamRespawnTime(room: RoomState, team: TeamId): number {
  let towerAlive = false;
  for (const fac of room.facilities.values()) {
    if (fac.team === team && !fac.destroyed && fac.kind === 'TOWER') {
      towerAlive = true;
      break;
    }
  }
  return towerAlive ? 3.5 : 7.0;
}

export function updateStealthLowAlt(player: ServerPlayer, mapId: MapId): void {
  if (player.unitType === 'AA_VEHICLE') {
    player.stealthLowAlt = false;
    return;
  }
  const groundH = Math.max(WATER_LEVEL, terrainHeightAt(player.pos.x, player.pos.z, mapId));
  player.stealthLowAlt = !player.onGround && player.pos.y - groundH <= LOW_ALT_STEALTH_AGL;
}

export function getUnitLoadoutSummary(unitType: UnitType, loadoutId?: string): {
  maxHp: number;
  maxFuel: number;
  loadoutId: LoadoutId;
  aiRole: AiRole;
  maxMissiles: number;
  maxRadarMissiles: number;
  maxBombs: number;
  maxFlares: number;
  maxChaff: number;
  cruiseSpeed: number;
} {
  const preset = getLoadoutPreset(unitType, loadoutId);
  const flightSpec = getAircraftFlightSpecs(unitType);
  return {
    maxHp: flightSpec.maxHp,
    maxFuel: flightSpec.maxFuelKg,
    loadoutId: preset.id,
    aiRole: flightSpec.role === 'AA' || flightSpec.role === 'MULTIROLE' ? 'FIGHTER' : flightSpec.role,
    maxMissiles: preset.maxIrMissiles,
    maxRadarMissiles: preset.maxRadarMissiles,
    maxBombs: preset.maxBombs,
    maxFlares: preset.maxFlares,
    maxChaff: preset.maxChaff,
    cruiseSpeed: flightSpec.cruiseSpeed,
  };
}
