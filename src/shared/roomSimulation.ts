import {
  ALL_GAME_MODES,
  ALL_MAP_IDS,
  ARENA_RADIUS,
  BOMB_DRAG,
  BOMB_GRAVITY,
  FLYABLE_AIRCRAFT,
  MAX_ALTITUDE,
  MAX_BASE_HP,
  WATER_LEVEL,
  createInitialFacilities,
  createInitialSectors,
  getAircraftFlightSpecs,
  getBombStats,
  getCannonStats,
  getCannonStatsByProjectileKind,
  getEffectiveLoadoutPreset,
  getGameModeMeta,
  getLoadoutPreset,
  getMapRunways,
  getMissileStats,
  isOverRunway,
  terrainHeightAt,
  type AiDifficulty,
  type AircraftModConfig,
  type BombKind,
  type BotAssignmentMode,
  type CampaignTheaterState,
  type ClientMessage,
  type FacilitySnapshot,
  type GameMode,
  type GroundUnitKind,
  type KillFeedItem,
  type LoadoutId,
  type MapId,
  type MissileKind,
  type MissileSeekerKind,
  type PlayerSnapshot,
  type ProjectileKind,
  type RoomStatePayload,
  type RoomSummary,
  type RunwayStatusSnapshot,
  type TeamId,
  type TimeOfDay,
  type UnitType,
  type Vec3,
  type VehicleSnapshot,
  type WarStatusSnapshot,
  type WeaponName,
  type WeatherMode,
} from './protocol';
import {
  clamp,
  quatFromForwardAndUp,
  rotateVecByQuat,
  uid,
  vecCross,
  vecDot,
  vecLen,
  vecNorm,
} from './simMath';
import {
  applyComponentDamage,
  clonePartHealth,
  computePartHitFromWorldPos,
  createFullPartHealth,
  derivePartFlightEffects,
  repairPartsStep,
} from './damageModel';
import {
  getAaSpawnPose,
  getAirSpawnPose,
  getCannonKindForUnit,
  getCannonWeaponName,
  getMissileBallistics,
  getOperationalRunwaySet,
  getProjectileKindForWeapon,
  getRunwaySpawnPose,
  getTeamRespawnTime,
  getUnitLoadoutSummary,
  hasActiveTeamAwacsOrRadar,
  isStandoffBomb,
  pickIntactRunway,
  updateStealthLowAlt,
  type RoomState,
  type RoomTransport,
  type ServerFacility,
  type ServerPlayer,
  type ServerVehicle,
} from './simTypes';
import { updateAiPilot } from './aiController';

export type { RoomState, RoomTransport, ServerPlayer, ServerVehicle, ServerFacility } from './simTypes';
export { getRunwaySpawnPose, getAirSpawnPose, getAaSpawnPose, pickIntactRunway } from './simTypes';

export const DEFAULT_CAMPAIGN_THEATER: CampaignTheaterState = {
  sortiesPlayed: 0,
  wins: 0,
  winStreak: 0,
  airSuperiorityBonus: 0,
  logisticsBonus: 0,
  radarSuppression: 0,
  lastOutcome: null,
};

export interface PersistedRoomMeta {
  roomId: string;
  mode: GameMode;
  mapId: MapId;
  fillBots: boolean;
  botAssignmentMode: BotAssignmentMode;
  botUnitsBlue: UnitType[];
  botUnitsRed: UnitType[];
  aiDifficulty?: AiDifficulty;
  weather?: WeatherMode;
  timeOfDay?: TimeOfDay;
  blueScore: number;
  redScore: number;
  blueWarPoints: number;
  redWarPoints: number;
  blueBaseHp: number;
  redBaseHp: number;
  runwayHp: Record<string, number>;
  facilities?: FacilitySnapshot[];
  matchWinner: TeamId | null;
  shootdownLog: KillFeedItem[];
}

const BOT_CALLSIGNS_RED = [
  'CRIMSON-1',
  'BERKUT-2',
  'FLANKER-3',
  'FOXHOUND-4',
  'FULCRUM-5',
  'BEAR-6',
];
const BOT_CALLSIGNS_BLUE = [
  'FALCON-2',
  'EAGLE-3',
  'VIPER-4',
  'BORAMAE-5',
  'TOMCAT-6',
  'SENTINEL-7',
];

export const DEFAULT_BLUE_BOTS: UnitType[] = ['F16', 'FA18E', 'F15C', 'A10'];
export const DEFAULT_RED_BOTS: UnitType[] = ['SU27', 'MIG29', 'SU35S', 'MIG31'];

export function normalizeGameMode(m?: string): GameMode {
  if (ALL_GAME_MODES.includes(m as GameMode)) return m as GameMode;
  if (m === 'AIR_COMBAT') return 'AIR_SUPERIORITY';
  if (m === 'GROUND_BATTLE') return 'STRATEGIC_BOMBING';
  if (m === 'FULL_WARFARE') return 'TOTAL_WAR';
  return 'TOTAL_WAR';
}

export function normalizeMapId(id?: string, fallbackMode: GameMode = 'TOTAL_WAR'): MapId {
  const resolved = ALL_MAP_IDS.includes(id as MapId) ? (id as MapId) : getGameModeMeta(fallbackMode).defaultMapId;
  if (fallbackMode === 'CARRIER_WARFARE' && resolved !== 'NAVAL' && resolved !== 'ISLAND') {
    return 'NAVAL';
  }
  return resolved;
}

export function normalizeUnitType(u?: string): UnitType {
  if (u === 'AA_VEHICLE') return 'AA_VEHICLE';
  if (FLYABLE_AIRCRAFT.includes(u as UnitType)) return u as UnitType;
  return 'F16';
}

function normalizeFlyableUnitType(u?: string): UnitType {
  const n = normalizeUnitType(u);
  return n === 'AA_VEHICLE' ? 'F16' : n;
}

export function createInitialRunwayHp(mapId: MapId): Record<string, number> {
  const map: Record<string, number> = {};
  for (const rw of getMapRunways(mapId)) {
    map[rw.id] = rw.maxHp;
  }
  return map;
}

function seedFacilitiesAndSectors(room: RoomState): void {
  room.facilities.clear();
  const facSpecs = createInitialFacilities(room.mapId);
  for (const spec of facSpecs) {
    if (room.mode === 'TEAM_DEATHMATCH' && spec.kind !== 'RUNWAY' && spec.kind !== 'CARRIER') {
      // Keep only runways/carriers intact in TDM so air combat stays pure
      continue;
    }
    const fac: ServerFacility = {
      ...spec,
      hp: spec.maxHp,
      destroyed: false,
      aiFireCooldown: 1 + Math.random() * 1.5,
      aiMissileCooldown: 7 + Math.random() * 5,
      patrolPhase: Math.random() * Math.PI * 2,
    };
    room.facilities.set(fac.id, fac);
  }

  // In CARRIER_WARFARE, normalized mapId guarantees open-water carriers (NAVAL or ISLAND)

  room.sectors =
    room.mode === 'AIR_SUPERIORITY' || room.mode === 'TOTAL_WAR'
      ? createInitialSectors(room.mapId).map((s) => ({
          ...s,
          owner: null,
          progress: 0,
          blueCount: 0,
          redCount: 0,
        }))
      : [];
}

export function seedRoomVehicles(room: RoomState): void {
  room.vehicles.clear();
  if (room.mode === 'TEAM_DEATHMATCH' || room.mode === 'CARRIER_WARFARE') return;

  const runways = getMapRunways(room.mapId).filter((r) => !r.isCarrier);
  const specs: Array<{
    team: TeamId;
    x: number;
    z: number;
    callsign: string;
    unitKind: GroundUnitKind;
    advanceX?: number;
    advanceZ?: number;
  }> = [];

  for (const rw of runways) {
    const side = rw.team === 'BLUE' ? -1 : 1;
    specs.push({
      team: rw.team,
      x: rw.x + 170 * side,
      z: rw.z + (rw.team === 'BLUE' ? -360 : 360),
      callsign: rw.team === 'BLUE' ? (rw.isMain ? 'BIHO-B1' : 'CHUNMA-B2') : rw.isMain ? 'SHILKA-R1' : 'PANTSIR-R2',
      unitKind: 'SPAAG',
    });
  }

  if (
    room.mode === 'TOTAL_WAR' ||
    room.mode === 'STRATEGIC_BOMBING' ||
    room.mode === 'SURVIVAL' ||
    room.mode === 'BOMBER_ESCORT'
  ) {
    specs.push(
      { team: 'BLUE', x: -1200, z: 1250, callsign: 'AEGIS-B3', unitKind: 'SPAAG' },
      { team: 'RED', x: 1200, z: -1250, callsign: 'TUNGUSKA-R3', unitKind: 'SPAAG' },
      // Advancing armored combat columns (AI ground army!)
      { team: 'BLUE', x: -620, z: 2200, callsign: 'K2-PLATOON-1', unitKind: 'TANK', advanceX: -320, advanceZ: 280 },
      { team: 'BLUE', x: 520, z: 2100, callsign: 'K21-IFV-2', unitKind: 'APC', advanceX: 350, advanceZ: 240 },
      { team: 'RED', x: -580, z: -2200, callsign: 'T90-ARMOR-1', unitKind: 'TANK', advanceX: -280, advanceZ: -280 },
      { team: 'RED', x: 560, z: -2100, callsign: 'BMP3-CONVOY-2', unitKind: 'APC', advanceX: 320, advanceZ: -240 },
    );
  }

  for (const s of specs) {
    const h = terrainHeightAt(s.x, s.z, room.mapId);
    if (h < WATER_LEVEL + 0.5) continue;
    const maxHp = s.unitKind === 'TANK' ? 240 : s.unitKind === 'APC' ? 140 : 165;
    const v: ServerVehicle = {
      id: uid(s.unitKind.toLowerCase()),
      team: s.team,
      controllerId: null,
      callsign: s.callsign,
      unitKind: s.unitKind,
      alive: true,
      respawnTimer: 0,
      hp: maxHp,
      maxHp,
      pos: { x: s.x, y: h, z: s.z },
      heading: s.team === 'BLUE' ? 0 : Math.PI,
      turretYaw: 0,
      turretPitch: s.unitKind === 'SPAAG' ? 0.25 : 0.04,
      speed: 0,
      missiles: s.unitKind === 'SPAAG' ? 4 : 0,
      homeX: s.x,
      homeZ: s.z,
      advanceTargetX: s.advanceX,
      advanceTargetZ: s.advanceZ,
      patrolPhase: Math.random() * Math.PI * 2,
      aiFireCooldown: 0.8 + Math.random(),
      aiMissileCooldown: 5 + Math.random() * 4,
      missileReloadTimer: 0,
    };
    room.vehicles.set(v.id, v);
  }
}

export function createRoomState(
  roomId: string,
  fillBots = true,
  requestedMode?: GameMode | string,
  requestedMapId?: MapId | string,
  botAssignmentMode: BotAssignmentMode = 'RANDOM',
  botUnitsBlue?: UnitType[],
  botUnitsRed?: UnitType[],
  aiDifficulty: AiDifficulty = 'VETERAN',
  weather: WeatherMode = 'CLEAR',
  timeOfDay: TimeOfDay = 'DAY',
): RoomState {
  const normalized = roomId.trim().toUpperCase().slice(0, 16) || 'ALPHA-1';
  const mode = normalizeGameMode(requestedMode);
  const mapId = normalizeMapId(requestedMapId, mode);
  const scoreLimit =
    mode === 'TEAM_DEATHMATCH'
      ? 60
      : mode === 'INTERCEPTION'
        ? 65
        : mode === 'CARRIER_WARFARE'
          ? 70
          : mode === 'SURVIVAL'
            ? 120
            : 75;
  const warTargetPoints =
    mode === 'TOTAL_WAR'
      ? 1200
      : mode === 'STRATEGIC_BOMBING' || mode === 'CARRIER_WARFARE'
        ? 950
        : mode === 'AIR_SUPERIORITY'
          ? 900
          : 850;

  const room: RoomState = {
    roomId: normalized,
    mode,
    mapId,
    scoreLimit,
    warTargetPoints,
    fillBots,
    botAssignmentMode,
    botUnitsBlue: (botUnitsBlue && botUnitsBlue.length > 0 ? botUnitsBlue : DEFAULT_BLUE_BOTS)
      .slice(0, 6)
      .map((u) => normalizeFlyableUnitType(u)),
    botUnitsRed: (botUnitsRed && botUnitsRed.length > 0 ? botUnitsRed : DEFAULT_RED_BOTS)
      .slice(0, 6)
      .map((u) => normalizeFlyableUnitType(u)),
    aiDifficulty: aiDifficulty === 'RECRUIT' || aiDifficulty === 'ACE' ? aiDifficulty : 'VETERAN',
    weather: weather === 'OVERCAST' || weather === 'STORM' ? weather : 'CLEAR',
    timeOfDay: timeOfDay === 'DAWN' || timeOfDay === 'NIGHT' ? timeOfDay : 'DAY',
    survivalWave: mode === 'SURVIVAL' ? 1 : 0,
    survivalWaveTimer: 0,
    wingmanOrder: 'FOLLOW',
    wingmanTargetId: null,
    campaignTheater: { ...DEFAULT_CAMPAIGN_THEATER },
    rwrScanAccum: 0,
    blueScore: 0,
    redScore: 0,
    blueWarPoints: 0,
    redWarPoints: 0,
    blueBaseHp: MAX_BASE_HP,
    redBaseHp: MAX_BASE_HP,
    maxBaseHp: MAX_BASE_HP,
    runwayHp: createInitialRunwayHp(mapId),
    facilities: new Map(),
    sectors: [],
    matchWinner: null,
    players: new Map(),
    vehicles: new Map(),
    projectiles: [],
    missiles: [],
    bombs: [],
    flares: [],
    chaff: [],
    killFeed: [],
    shootdownLog: [],
    lastEmptyAt: Date.now(),
    sectorTickAccum: 0,
  };
  seedFacilitiesAndSectors(room);
  seedRoomVehicles(room);
  return room;
}

export function serializePersistedRoomMeta(room: RoomState): PersistedRoomMeta {
  return {
    roomId: room.roomId,
    mode: room.mode,
    mapId: room.mapId,
    fillBots: room.fillBots,
    botAssignmentMode: room.botAssignmentMode,
    botUnitsBlue: room.botUnitsBlue,
    botUnitsRed: room.botUnitsRed,
    aiDifficulty: room.aiDifficulty,
    weather: room.weather,
    timeOfDay: room.timeOfDay,
    blueScore: room.blueScore,
    redScore: room.redScore,
    blueWarPoints: room.blueWarPoints,
    redWarPoints: room.redWarPoints,
    blueBaseHp: room.blueBaseHp,
    redBaseHp: room.redBaseHp,
    runwayHp: room.runwayHp,
    facilities: Array.from(room.facilities.values()).map(
      ({ aiFireCooldown: _f, aiMissileCooldown: _m, patrolPhase: _p, ...snap }) => snap,
    ),
    matchWinner: room.matchWinner,
    shootdownLog: room.shootdownLog.slice(0, 40),
  };
}

export function restoreRoomFromMeta(meta: PersistedRoomMeta): RoomState {
  const room = createRoomState(
    meta.roomId,
    meta.fillBots,
    meta.mode,
    meta.mapId,
    meta.botAssignmentMode,
    meta.botUnitsBlue,
    meta.botUnitsRed,
    meta.aiDifficulty,
    meta.weather,
    meta.timeOfDay,
  );
  room.blueScore = meta.blueScore ?? 0;
  room.redScore = meta.redScore ?? 0;
  room.blueWarPoints = meta.blueWarPoints ?? 0;
  room.redWarPoints = meta.redWarPoints ?? 0;
  room.blueBaseHp = meta.blueBaseHp ?? MAX_BASE_HP;
  room.redBaseHp = meta.redBaseHp ?? MAX_BASE_HP;
  if (meta.runwayHp) {
    room.runwayHp = { ...createInitialRunwayHp(room.mapId), ...meta.runwayHp };
  }
  if (Array.isArray(meta.facilities)) {
    for (const snap of meta.facilities) {
      const existing = room.facilities.get(snap.id);
      if (existing) {
        existing.hp = snap.hp;
        existing.destroyed = snap.destroyed;
      }
    }
  }
  room.matchWinner = meta.matchWinner ?? null;
  room.shootdownLog = Array.isArray(meta.shootdownLog) ? meta.shootdownLog : [];
  return room;
}

function getDefaultBotLoadout(unitType: UnitType, mode: GameMode): LoadoutId | undefined {
  const presets = [getLoadoutPreset(unitType)];
  if (
    (mode === 'STRATEGIC_BOMBING' || mode === 'TOTAL_WAR') &&
    unitType !== 'F15C' &&
    unitType !== 'MIG31' &&
    unitType !== 'E3' &&
    unitType !== 'KC135'
  ) {
    // Prefer strike loadout id if present by matching suffix
    const strike = getLoadoutPreset(unitType, `${unitType}_STRIKE`);
    if (strike.unitType === unitType) return strike.id;
  }
  return presets[0]?.id;
}

export function pickBotUnit(room: RoomState, team: TeamId, slotIdx: number): UnitType {
  if (room.botAssignmentMode === 'MANUAL') {
    const manualList = team === 'BLUE' ? room.botUnitsBlue : room.botUnitsRed;
    if (manualList.length > 0) {
      return normalizeFlyableUnitType(manualList[slotIdx % manualList.length]);
    }
  }

  // Smart role-balanced team composition per game mode
  if (room.mode === 'BOMBER_ESCORT') {
    const roster: UnitType[] =
      team === 'BLUE' ? ['B52', 'F15C', 'FA18E', 'F16'] : ['SU34', 'SU35S', 'MIG29', 'SU27'];
    return roster[slotIdx % roster.length];
  }
  if (room.mode === 'INTERCEPTION') {
    const roster: UnitType[] =
      team === 'BLUE' ? ['F14', 'F15C', 'SR71', 'B1B', 'E3'] : ['MIG31', 'SU35S', 'TU160', 'SU34'];
    return roster[slotIdx % roster.length];
  }
  if (room.mode === 'CARRIER_WARFARE') {
    const roster: UnitType[] =
      team === 'BLUE'
        ? ['FA18E', 'EA18G', 'F14', 'A6', 'EA6B', 'F35']
        : ['RAFALE', 'SU30SM', 'FA18', 'AV8B'];
    return roster[slotIdx % roster.length];
  }
  if (room.mode === 'STRATEGIC_BOMBING') {
    const roster: UnitType[] =
      team === 'BLUE' ? ['B2', 'B1B', 'F117', 'AC130', 'A10'] : ['TU160', 'SU24', 'SU34', 'J20'];
    return roster[slotIdx % roster.length];
  }
  if (room.mode === 'TEAM_DEATHMATCH') {
    const pool: UnitType[] = [
      'F22', 'F35', 'F16', 'F15C', 'F4E', 'RAFALE', 'TYPHOON', 'GRIPEN', 'M2000', 'KF21',
      'MIG29', 'SU27', 'SU35S', 'SU57', 'J20',
    ];
    return pool[Math.floor(Math.random() * pool.length)] || 'F16';
  }
  if (room.mode === 'SURVIVAL') {
    if (team === 'BLUE') {
      const blueRoster: UnitType[] = ['F16', 'F15C', 'FA18E', 'F22'];
      return blueRoster[slotIdx % blueRoster.length];
    }
    const wave = Math.max(1, room.survivalWave);
    const wavePools: UnitType[][] = [
      ['MIG29', 'SU24', 'MIG29', 'SU27'],
      ['MIG29', 'SU27', 'SU34', 'SU30SM'],
      ['SU30SM', 'SU35S', 'TU160', 'MIG31'],
      ['SU35S', 'MIG31', 'SU57', 'TU160', 'J20'],
      ['SU57', 'J20', 'MIG31', 'TU160', 'SU35S'],
    ];
    const pool = wavePools[Math.min(wave - 1, wavePools.length - 1)];
    return pool[slotIdx % pool.length];
  }
  if (room.mode === 'AIR_SUPERIORITY') {
    const roster: UnitType[] =
      team === 'BLUE' ? ['F22', 'F35', 'F15C', 'TYPHOON', 'E3'] : ['J20', 'SU57', 'SU35S', 'MIG29'];
    return roster[slotIdx % roster.length];
  }
  // TOTAL_WAR: full spectrum including AWACS / Tanker / Strategic Bomber / Stealth / Gunship / Fighter
  const blueTotal: UnitType[] = ['F22', 'F35', 'B2', 'AC130', 'E3'];
  const redTotal: UnitType[] = ['J20', 'SU57', 'TU160', 'SU35S', 'KC135'];
  const list = team === 'BLUE' ? blueTotal : redTotal;
  return list[slotIdx % list.length];
}

function createBotEntity(room: RoomState, team: TeamId, slotIdx: number, forceWingman = false): ServerPlayer {
  const names = team === 'RED' ? BOT_CALLSIGNS_RED : BOT_CALLSIGNS_BLUE;
  const used = new Set(Array.from(room.players.values()).map((p) => p.callsign));
  const callsign = names.find((n) => !used.has(n)) || `${team}-AI-${slotIdx + 1}`;
  const unitType = pickBotUnit(room, team, slotIdx);
  const botLoadout = getDefaultBotLoadout(unitType, room.mode);
  const summary = getUnitLoadoutSummary(unitType, botLoadout);
  const flightSpec = getAircraftFlightSpecs(unitType);
  const rwCheck = pickIntactRunway(team, slotIdx, room.runwayHp, room.mapId, unitType);
  const pose = getAirSpawnPose(team, unitType, slotIdx + 1, room.runwayHp, room.mapId);
  const canLaunch = !rwCheck.allDestroyed || flightSpec.vtolCapable;

  return {
    id: uid('bot'),
    callsign,
    team,
    unitType,
    loadoutId: summary.loadoutId,
    aiRole: summary.aiRole,
    isBot: true,
    alive: canLaunch,
    onGround: false,
    gearDown: false,
    vtolHover: false,
    wingSweep: 0.25,
    stealthLowAlt: false,
    refueling: false,
    awacsLinked: false,
    carrierArrested: false,
    groundedByRunway: !canLaunch,
    respawnTimer: canLaunch ? 0 : 2.5,
    hp: summary.maxHp,
    maxHp: summary.maxHp,
    parts: createFullPartHealth(),
    fuel: summary.maxFuel,
    maxFuel: summary.maxFuel,
    gLoad: 1.0,
    gStamina: 100,
    engineTemp: 520,
    fuelLeaking: false,
    ecmActive: false,
    radarEmitting: true,
    flapsLevel: 0,
    airbrake: false,
    isWingman: forceWingman,
    wingmanOrder: forceWingman ? room.wingmanOrder : undefined,
    pos: pose.pos,
    quat: pose.quat,
    vel: pose.vel,
    speed: summary.cruiseSpeed,
    throttle: 0.78,
    afterburner: false,
    missiles: summary.maxMissiles,
    maxMissiles: summary.maxMissiles,
    radarMissiles: summary.maxRadarMissiles,
    maxRadarMissiles: summary.maxRadarMissiles,
    bombs: summary.maxBombs,
    maxBombs: summary.maxBombs,
    flares: summary.maxFlares,
    maxFlares: summary.maxFlares,
    chaff: summary.maxChaff,
    maxChaff: summary.maxChaff,
    kills: 0,
    deaths: 0,
    score: 0,
    pitchInput: 0,
    rollInput: 0,
    yawInput: 0,
    heading: 0,
    turretYaw: 0,
    turretPitch: 0,
    runwayIndex: slotIdx % 2,
    lastUpdateAt: Date.now(),
    serviceTimer: 0,
    aiFireCooldown: 1 + Math.random() * 1.5,
    aiMissileCooldown: 3 + Math.random() * 4,
    aiBombCooldown: 2 + Math.random() * 3,
    aiFlareCooldown: 0,
    aiChaffCooldown: 0,
    aiManeuverPhase: Math.random() * Math.PI * 2,
    aiState: 'CAP_PATROL',
    aiStateTimer: 0,
    aiOrbitDir: slotIdx % 2 === 0 ? 1 : -1,
    aiCrankDir: slotIdx % 2 === 0 ? 1 : -1,
    botSlotIndex: slotIdx,
  };
}

export function reconcileRoomBots(room: RoomState): void {
  if (!room.fillBots) {
    for (const [id, p] of room.players) {
      if (p.isBot) room.players.delete(id);
    }
    return;
  }

  const humans = Array.from(room.players.values()).filter((p) => !p.isBot);
  if (humans.length === 0) return;

  const leaderTeam: TeamId = humans[0]?.team || 'BLUE';
  const targetBlue = room.mode === 'TOTAL_WAR' ? 5 : 4;
  const targetRed =
    room.mode === 'SURVIVAL'
      ? Math.min(7, 3 + Math.max(1, room.survivalWave))
      : room.mode === 'TOTAL_WAR'
        ? 5
        : 4;

  const bluePlayers = Array.from(room.players.values()).filter((p) => p.team === 'BLUE');
  const redPlayers = Array.from(room.players.values()).filter((p) => p.team === 'RED');

  let blueBotsNeeded = Math.max(0, targetBlue - bluePlayers.length);
  let redBotsNeeded = Math.max(0, targetRed - redPlayers.length);

  if (bluePlayers.length > targetBlue) {
    const bots = bluePlayers.filter((p) => p.isBot);
    for (let i = 0; i < Math.min(bots.length, bluePlayers.length - targetBlue); i++) {
      room.players.delete(bots[i].id);
    }
  }
  if (redPlayers.length > targetRed) {
    const bots = redPlayers.filter((p) => p.isBot);
    for (let i = 0; i < Math.min(bots.length, redPlayers.length - targetRed); i++) {
      room.players.delete(bots[i].id);
    }
  }

  let blueIdx = bluePlayers.filter((p) => p.isBot).length;
  while (blueBotsNeeded > 0) {
    const bot = createBotEntity(room, 'BLUE', blueIdx++, leaderTeam === 'BLUE');
    room.players.set(bot.id, bot);
    blueBotsNeeded--;
  }
  let redIdx = redPlayers.filter((p) => p.isBot).length;
  while (redBotsNeeded > 0) {
    const bot = createBotEntity(room, 'RED', redIdx++, leaderTeam === 'RED');
    room.players.set(bot.id, bot);
    redBotsNeeded--;
  }

  // Ensure up to 2 allied bots serve as responsive squadron wingmen
  let assignedWingmen = 0;
  for (const p of room.players.values()) {
    if (!p.isBot) continue;
    if (p.team === leaderTeam && p.aiRole !== 'AWACS' && p.aiRole !== 'TANKER' && assignedWingmen < 2) {
      p.isWingman = true;
      p.wingmanOrder = room.wingmanOrder;
      assignedWingmen++;
    } else {
      p.isWingman = false;
      p.wingmanOrder = undefined;
    }
  }
}

function serializePlayer(p: ServerPlayer): PlayerSnapshot {
  return {
    id: p.id,
    callsign: p.callsign,
    team: p.team,
    unitType: p.unitType,
    loadoutId: p.loadoutId,
    aiRole: p.aiRole,
    isBot: p.isBot,
    alive: p.alive,
    onGround: p.onGround,
    gearDown: p.gearDown,
    vtolHover: p.vtolHover,
    wingSweep: p.wingSweep,
    stealthLowAlt: p.stealthLowAlt,
    refueling: p.refueling,
    awacsLinked: p.awacsLinked,
    carrierArrested: p.carrierArrested,
    groundedByRunway: p.groundedByRunway,
    respawnTimer: p.respawnTimer,
    hp: p.hp,
    maxHp: p.maxHp,
    parts: p.parts,
    fuel: p.fuel,
    maxFuel: p.maxFuel,
    gLoad: p.gLoad,
    gStamina: p.gStamina,
    engineTemp: p.engineTemp,
    fuelLeaking: p.fuelLeaking,
    ecmActive: p.ecmActive,
    radarEmitting: p.radarEmitting,
    flapsLevel: p.flapsLevel,
    airbrake: p.airbrake,
    isWingman: p.isWingman,
    wingmanOrder: p.isWingman ? p.wingmanOrder : undefined,
    pos: p.pos,
    quat: p.quat,
    vel: p.vel,
    speed: p.speed,
    throttle: p.throttle,
    afterburner: p.afterburner,
    missiles: p.missiles,
    maxMissiles: p.maxMissiles,
    radarMissiles: p.radarMissiles,
    maxRadarMissiles: p.maxRadarMissiles,
    bombs: p.bombs,
    maxBombs: p.maxBombs,
    flares: p.flares,
    maxFlares: p.maxFlares,
    chaff: p.chaff,
    maxChaff: p.maxChaff,
    kills: p.kills,
    deaths: p.deaths,
    score: p.score,
    pitchInput: p.pitchInput,
    rollInput: p.rollInput,
    yawInput: p.yawInput,
    heading: p.heading,
    turretYaw: p.turretYaw,
    turretPitch: p.turretPitch,
    customMod: p.customMod,
  };
}

function serializeVehicle(v: ServerVehicle): VehicleSnapshot {
  return {
    id: v.id,
    team: v.team,
    controllerId: v.controllerId,
    callsign: v.callsign,
    unitKind: v.unitKind,
    alive: v.alive,
    respawnTimer: v.respawnTimer,
    hp: v.hp,
    maxHp: v.maxHp,
    pos: v.pos,
    heading: v.heading,
    turretYaw: v.turretYaw,
    turretPitch: v.turretPitch,
    speed: v.speed,
    missiles: v.missiles,
  };
}

function serializeRunways(room: RoomState): RunwayStatusSnapshot[] {
  return getMapRunways(room.mapId).map((rw) => {
    const hp = clamp(room.runwayHp[rw.id] ?? rw.maxHp, 0, rw.maxHp);
    return {
      id: rw.id,
      team: rw.team,
      labelKo: rw.labelKo,
      isMain: rw.isMain,
      isCarrier: rw.isCarrier,
      hp,
      maxHp: rw.maxHp,
      destructionPct: Math.round(((rw.maxHp - hp) / rw.maxHp) * 100),
    };
  });
}

function buildWarStatus(room: RoomState): WarStatusSnapshot {
  const facs = Array.from(room.facilities.values());
  const hasAlive = (team: TeamId, kind: ServerFacility['kind']) =>
    facs.some((f) => f.team === team && f.kind === kind && !f.destroyed);
  const blueAwacs = hasActiveTeamAwacsOrRadar(room, 'BLUE');
  const redAwacs = hasActiveTeamAwacsOrRadar(room, 'RED');
  const runways = getMapRunways(room.mapId);
  const blueRunwayOperational = runways.some(
    (r) => r.team === 'BLUE' && !r.isCarrier && (room.runwayHp[r.id] ?? 0) > 0,
  );
  const redRunwayOperational = runways.some(
    (r) => r.team === 'RED' && !r.isCarrier && (room.runwayHp[r.id] ?? 0) > 0,
  );
  const blueCarrierOperational = facs.some(
    (f) => f.team === 'BLUE' && f.kind === 'CARRIER' && !f.destroyed,
  );
  const redCarrierOperational = facs.some(
    (f) => f.team === 'RED' && f.kind === 'CARRIER' && !f.destroyed,
  );

  const warProgress = clamp(
    Math.round(((room.blueWarPoints - room.redWarPoints) / Math.max(1, room.warTargetPoints)) * 100),
    -100,
    100,
  );

  return {
    blueWarPoints: Math.round(room.blueWarPoints),
    redWarPoints: Math.round(room.redWarPoints),
    warTargetPoints: room.warTargetPoints,
    warProgress,
    blueRunwayOperational,
    redRunwayOperational,
    blueCarrierOperational,
    redCarrierOperational,
    blueRadarActive: blueAwacs.radar,
    redRadarActive: redAwacs.radar,
    blueAwacsActive: blueAwacs.awacs,
    redAwacsActive: redAwacs.awacs,
    blueFuelDepotActive: hasAlive('BLUE', 'FUEL_DEPOT'),
    redFuelDepotActive: hasAlive('RED', 'FUEL_DEPOT'),
    blueHangarActive: hasAlive('BLUE', 'HANGAR'),
    redHangarActive: hasAlive('RED', 'HANGAR'),
    blueTowerActive: hasAlive('BLUE', 'TOWER'),
    redTowerActive: hasAlive('RED', 'TOWER'),
    blueCommandAlive: hasAlive('BLUE', 'COMMAND'),
    redCommandAlive: hasAlive('RED', 'COMMAND'),
  };
}

export function buildStatePayload(room: RoomState): RoomStatePayload {
  const playersArr = Array.from(room.players.values());
  const survivalEnemiesLeft =
    room.mode === 'SURVIVAL'
      ? playersArr.filter((p) => p.team === 'RED' && p.alive).length
      : 0;
  const wingmanCount = playersArr.filter((p) => p.isWingman && p.alive).length;

  return {
    roomId: room.roomId,
    mode: room.mode,
    mapId: room.mapId,
    botAssignmentMode: room.botAssignmentMode,
    aiDifficulty: room.aiDifficulty,
    weather: room.weather,
    timeOfDay: room.timeOfDay,
    survivalWave: room.survivalWave,
    survivalEnemiesLeft,
    wingmanOrder: room.wingmanOrder,
    wingmanCount,
    campaignTheater: room.campaignTheater,
    scoreLimit: room.scoreLimit,
    serverTime: Date.now(),
    blueScore: room.blueScore,
    redScore: room.redScore,
    blueBaseHp: room.blueBaseHp,
    redBaseHp: room.redBaseHp,
    maxBaseHp: room.maxBaseHp,
    runways: serializeRunways(room),
    facilities: Array.from(room.facilities.values()).map(
      ({ aiFireCooldown: _f, aiMissileCooldown: _m, patrolPhase: _p, ...snap }) => snap,
    ),
    sectors: room.sectors,
    warStatus: buildWarStatus(room),
    matchWinner: room.matchWinner,
    players: playersArr.map(serializePlayer),
    vehicles: Array.from(room.vehicles.values()).map(serializeVehicle),
    projectiles: room.projectiles.map(({ id, ownerId, team, kind, pos, vel }) => ({
      id,
      ownerId,
      team,
      kind,
      pos,
      vel,
    })),
    missiles: room.missiles.map(({ id, ownerId, team, kind, seeker, targetId, pos, quat, vel }) => ({
      id,
      ownerId,
      team,
      kind,
      seeker,
      targetId,
      pos,
      quat,
      vel,
    })),
    bombs: room.bombs.map(({ id, ownerId, team, kind, pos, vel, quat }) => ({
      id,
      ownerId,
      team,
      kind,
      pos,
      vel,
      quat,
    })),
    flares: room.flares.map(({ id, ownerId, pos, vel }) => ({ id, ownerId, pos, vel })),
    chaff: room.chaff.map(({ id, ownerId, pos, vel }) => ({ id, ownerId, pos, vel })),
  };
}

export function getRoomSummary(room: RoomState): RoomSummary {
  const players = Array.from(room.players.values());
  const humans = players.filter((p) => !p.isBot).length;
  const bots = players.filter((p) => p.isBot).length;
  const warProgress = clamp(
    Math.round(((room.blueWarPoints - room.redWarPoints) / Math.max(1, room.warTargetPoints)) * 100),
    -100,
    100,
  );
  return {
    roomId: room.roomId,
    mode: room.mode,
    mapId: room.mapId,
    humans,
    bots,
    blueScore: room.blueScore,
    redScore: room.redScore,
    warProgress,
    botAssignmentMode: room.botAssignmentMode,
    aiDifficulty: room.aiDifficulty,
    weather: room.weather,
    timeOfDay: room.timeOfDay,
  };
}

function awardWarPoints(
  room: RoomState,
  transport: RoomTransport,
  team: TeamId,
  points: number,
  killerCallsign: string,
  reason: 'AIR_SUPERIORITY' | 'WAR_VICTORY' | 'CARRIER_SUNK' | 'BASE_DESTROYED' = 'WAR_VICTORY',
): void {
  if (room.matchWinner || points <= 0) return;
  if (team === 'BLUE') room.blueWarPoints += points;
  else room.redWarPoints += points;

  if (room.blueWarPoints >= room.warTargetPoints) {
    room.matchWinner = 'BLUE';
    transport.broadcast({
      type: 'match_over',
      winner: 'BLUE',
      killerCallsign,
      reason,
    });
  } else if (room.redWarPoints >= room.warTargetPoints) {
    room.matchWinner = 'RED';
    transport.broadcast({
      type: 'match_over',
      winner: 'RED',
      killerCallsign,
      reason,
    });
  }
}

function checkScoreVictory(room: RoomState, transport: RoomTransport, killerCallsign: string): void {
  if (room.matchWinner) return;
  if (room.blueScore >= room.scoreLimit) {
    room.matchWinner = 'BLUE';
    transport.broadcast({
      type: 'match_over',
      winner: 'BLUE',
      killerCallsign,
      reason: 'AIR_SUPERIORITY',
    });
  } else if (room.redScore >= room.scoreLimit) {
    room.matchWinner = 'RED';
    transport.broadcast({
      type: 'match_over',
      winner: 'RED',
      killerCallsign,
      reason: 'AIR_SUPERIORITY',
    });
  }
}

function applyPlayerDamage(
  room: RoomState,
  transport: RoomTransport,
  victim: ServerPlayer,
  attackerId: string | null,
  attackerCallsign: string,
  attackerTeam: TeamId,
  damage: number,
  weapon: WeaponName,
  hitPos: Vec3,
): void {
  if (!victim.alive || room.matchWinner) return;

  let effectiveHpLoss = damage;
  let primaryPart: import('./protocol').AircraftPartName | undefined;

  if (victim.unitType !== 'AA_VEHICLE' && weapon !== 'TERRAIN') {
    primaryPart = computePartHitFromWorldPos(
      hitPos,
      victim.pos,
      victim.quat,
      victim.gearDown,
      weapon,
      victim.hp + hitPos.x + hitPos.z,
    );
    const compResult = applyComponentDamage(victim.parts, primaryPart, damage, victim.maxHp);
    victim.parts = compResult.updated;
    effectiveHpLoss = compResult.hpLoss;
    victim.fuelLeaking = derivePartFlightEffects(victim.parts).fuelLeakKgPerSec > 0;
  }

  victim.hp = Math.max(0, victim.hp - effectiveHpLoss);

  if (attackerId && weapon !== 'TERRAIN') {
    transport.broadcast({
      type: 'hit',
      attackerId,
      victimId: victim.id,
      damage: Math.round(effectiveHpLoss),
      weapon: weapon as Exclude<WeaponName, 'TERRAIN'>,
      pos: hitPos,
      damagedPart: primaryPart,
    });
  }

  if (victim.hp <= 0) {
    victim.alive = false;
    const airSupReduction = clamp(room.campaignTheater.airSuperiorityBonus || 0, 0, 0.25);
    const baseRespawn = getTeamRespawnTime(room, victim.team);
    victim.respawnTimer =
      victim.isBot && room.mode === 'SURVIVAL' && victim.team === 'RED'
        ? 9999 // Wave enemies stay down until the next wave spawns
        : victim.team === 'BLUE'
          ? Math.max(2.0, baseRespawn * (1 - airSupReduction))
          : baseRespawn;
    victim.deaths += 1;

    const attackerPlayer = attackerId ? room.players.get(attackerId) : null;
    const victimSpec = getAircraftFlightSpecs(victim.unitType);
    const killWarValue =
      victimSpec.role === 'BOMBER'
        ? 18
        : victimSpec.role === 'AWACS' || victimSpec.role === 'TANKER'
          ? 14
          : 8;

    if (attackerPlayer && attackerPlayer.id !== victim.id && attackerPlayer.team !== victim.team) {
      attackerPlayer.kills += 1;
      attackerPlayer.score += victimSpec.role === 'BOMBER' ? 240 : 150;
      if (attackerPlayer.team === 'BLUE') room.blueScore += 1;
      else room.redScore += 1;
      awardWarPoints(room, transport, attackerPlayer.team, killWarValue, attackerPlayer.callsign, 'AIR_SUPERIORITY');
    } else if (attackerId && attackerTeam !== victim.team) {
      if (attackerTeam === 'BLUE') room.blueScore += 1;
      else room.redScore += 1;
      awardWarPoints(room, transport, attackerTeam, killWarValue, attackerCallsign, 'AIR_SUPERIORITY');
    } else {
      const creditTeam: TeamId = victim.team === 'BLUE' ? 'RED' : 'BLUE';
      if (creditTeam === 'BLUE') room.blueScore += 1;
      else room.redScore += 1;
      awardWarPoints(room, transport, creditTeam, 5, victim.callsign, 'AIR_SUPERIORITY');
    }

    const killEvent: KillFeedItem = {
      id: uid('kill'),
      killerId: attackerId || victim.id,
      killerCallsign: attackerId ? attackerCallsign : victim.callsign,
      killerTeam: attackerId ? attackerTeam : victim.team,
      killerUnitType: attackerPlayer?.unitType || (attackerId ? 'AA_VEHICLE' : victim.unitType),
      victimId: victim.id,
      victimCallsign: victim.callsign,
      victimTeam: victim.team,
      victimUnitType: victim.unitType,
      weapon,
      timestamp: Date.now(),
    };
    room.killFeed = [killEvent, ...room.killFeed].slice(0, 8);
    room.shootdownLog = [killEvent, ...room.shootdownLog].slice(0, 40);

    transport.broadcast({
      type: 'explosion',
      pos: victim.pos,
      scale: victim.unitType === 'AA_VEHICLE' ? 2.1 : 2.8,
      victimId: victim.id,
    });
    transport.broadcast({ type: 'kill', event: killEvent });
    checkScoreVictory(room, transport, killEvent.killerCallsign);
  }
}

function applyVehicleDamage(
  room: RoomState,
  transport: RoomTransport,
  vehicle: ServerVehicle,
  attacker: ServerPlayer | null,
  damage: number,
  weapon: Exclude<WeaponName, 'TERRAIN'>,
  hitPos: Vec3,
): void {
  if (!vehicle.alive || room.matchWinner) return;
  vehicle.hp = Math.max(0, vehicle.hp - damage);

  if (attacker) {
    transport.broadcast({
      type: 'hit',
      attackerId: attacker.id,
      victimId: vehicle.id,
      damage,
      weapon,
      pos: hitPos,
    });
  }

  if (vehicle.hp <= 0) {
    vehicle.alive = false;
    vehicle.respawnTimer = 16;

    if (attacker) {
      attacker.kills += 1;
      attacker.score += 180;
      if (attacker.team === 'BLUE') room.blueScore += 1;
      else room.redScore += 1;
      awardWarPoints(room, transport, attacker.team, 6, attacker.callsign, 'WAR_VICTORY');
    }

    const killEvent: KillFeedItem = {
      id: uid('kill'),
      killerId: attacker ? attacker.id : vehicle.id,
      killerCallsign: attacker ? attacker.callsign : vehicle.callsign,
      killerTeam: attacker ? attacker.team : vehicle.team,
      killerUnitType: attacker?.unitType || 'AA_VEHICLE',
      victimId: vehicle.id,
      victimCallsign: vehicle.callsign,
      victimTeam: vehicle.team,
      victimUnitType: 'AA_VEHICLE',
      weapon,
      timestamp: Date.now(),
    };
    room.killFeed = [killEvent, ...room.killFeed].slice(0, 8);
    room.shootdownLog = [killEvent, ...room.shootdownLog].slice(0, 40);

    transport.broadcast({ type: 'explosion', pos: vehicle.pos, scale: 2.2 });
    transport.broadcast({ type: 'kill', event: killEvent });
    checkScoreVictory(room, transport, killEvent.killerCallsign);
  }
}

function applyFacilityDamage(
  room: RoomState,
  transport: RoomTransport,
  fac: ServerFacility,
  attacker: ServerPlayer | null,
  damage: number,
  weapon: Exclude<WeaponName, 'TERRAIN'>,
  hitPos: Vec3,
): void {
  if (fac.destroyed || room.matchWinner) return;
  const effectiveDmg = Math.max(1, Math.round(damage));
  fac.hp = Math.max(0, fac.hp - effectiveDmg);

  if (fac.runwayId && room.runwayHp[fac.runwayId] !== undefined) {
    room.runwayHp[fac.runwayId] = fac.hp;
  }

  // Keep blueBaseHp / redBaseHp synced with COMMAND + AIRBASE health for HUD summary
  if (fac.kind === 'COMMAND' || fac.kind === 'AIRBASE') {
    if (fac.team === 'BLUE') room.blueBaseHp = Math.max(0, room.blueBaseHp - Math.round(effectiveDmg * 0.6));
    else room.redBaseHp = Math.max(0, room.redBaseHp - Math.round(effectiveDmg * 0.6));
  }

  if (attacker) {
    attacker.score += Math.round(effectiveDmg * 0.55);
    transport.broadcast({
      type: 'hit',
      attackerId: attacker.id,
      victimId: fac.id,
      damage: effectiveDmg,
      weapon,
      pos: hitPos,
    });
  }

  if (fac.hp <= 0) {
    fac.destroyed = true;
    if (fac.runwayId && room.runwayHp[fac.runwayId] !== undefined) {
      room.runwayHp[fac.runwayId] = 0;
    }

    const attackerTeam: TeamId = fac.team === 'RED' ? 'BLUE' : 'RED';
    const killerCallsign = attacker?.callsign || `${attackerTeam} STRIKE`;
    const warVal =
      fac.kind === 'CARRIER'
        ? 180
        : fac.kind === 'COMMAND'
          ? 150
          : fac.kind === 'AIRBASE' || fac.kind === 'RUNWAY'
            ? 90
            : fac.kind === 'FLEET'
              ? 75
              : 55;

    if (attacker) attacker.score += warVal * 4;

    const killEvent: KillFeedItem = {
      id: uid('fac'),
      killerId: attacker?.id || attackerTeam,
      killerCallsign,
      killerTeam: attackerTeam,
      killerUnitType: attacker?.unitType,
      victimId: fac.id,
      victimCallsign: `${fac.labelKo} 파괴`,
      victimTeam: fac.team,
      weapon,
      timestamp: Date.now(),
    };
    room.killFeed = [killEvent, ...room.killFeed].slice(0, 8);
    room.shootdownLog = [killEvent, ...room.shootdownLog].slice(0, 40);

    transport.broadcast({
      type: 'explosion',
      pos: { x: fac.x, y: fac.y + 10, z: fac.z },
      scale: fac.kind === 'CARRIER' || fac.kind === 'COMMAND' ? 6.5 : 4.8,
    });
    transport.broadcast({ type: 'kill', event: killEvent });

    awardWarPoints(
      room,
      transport,
      attackerTeam,
      warVal,
      killerCallsign,
      fac.kind === 'CARRIER' ? 'CARRIER_SUNK' : 'WAR_VICTORY',
    );

    if (!room.matchWinner && room.mode === 'CARRIER_WARFARE') {
      const enemyCarriersLeft = Array.from(room.facilities.values()).some(
        (f) => f.team === fac.team && f.kind === 'CARRIER' && !f.destroyed,
      );
      if (!enemyCarriersLeft && fac.kind === 'CARRIER') {
        room.matchWinner = attackerTeam;
        transport.broadcast({
          type: 'match_over',
          winner: attackerTeam,
          killerCallsign,
          reason: 'CARRIER_SUNK',
        });
      }
    }

    if (!room.matchWinner && (fac.kind === 'COMMAND' || fac.kind === 'AIRBASE')) {
      const cmdAlive = Array.from(room.facilities.values()).some(
        (f) => f.team === fac.team && (f.kind === 'COMMAND' || f.kind === 'AIRBASE') && !f.destroyed,
      );
      if (!cmdAlive) {
        if (fac.team === 'BLUE') room.blueBaseHp = 0;
        else room.redBaseHp = 0;
        room.matchWinner = attackerTeam;
        transport.broadcast({
          type: 'match_over',
          winner: attackerTeam,
          killerCallsign,
          reason: room.mode === 'SURVIVAL' && fac.team === 'BLUE' ? 'SURVIVAL_DEFEAT' : 'BASE_DESTROYED',
        });
      }
    }
  }
}

function updateFacilityDefenses(
  room: RoomState,
  transport: RoomTransport,
  fac: ServerFacility,
  dt: number,
): void {
  if (fac.destroyed || room.mode === 'TEAM_DEATHMATCH') return;
  if (fac.kind !== 'AA_SITE' && fac.kind !== 'FLEET' && fac.kind !== 'CARRIER') return;

  fac.aiFireCooldown -= dt;
  fac.aiMissileCooldown -= dt;

  const engageRange = fac.kind === 'CARRIER' ? 3200 : fac.kind === 'FLEET' ? 2800 : 2400;
  let target: ServerPlayer | null = null;
  let bestDist = engageRange;

  for (const p of room.players.values()) {
    if (!p.alive || p.team === fac.team || p.unitType === 'AA_VEHICLE' || p.onGround) continue;
    const d = Math.hypot(p.pos.x - fac.x, p.pos.y - fac.y, p.pos.z - fac.z);
    if (p.stealthLowAlt && d > 520) continue;
    if (d < bestDist) {
      bestDist = d;
      target = p;
    }
  }
  if (!target) return;

  const leadT = bestDist / 720;
  const aim = {
    x: target.pos.x + target.vel.x * leadT - fac.x,
    y: target.pos.y + target.vel.y * leadT - (fac.y + 12),
    z: target.pos.z + target.vel.z * leadT - fac.z,
  };

  if (fac.aiFireCooldown <= 0 && bestDist < (fac.kind === 'CARRIER' ? 2100 : 1850)) {
    const gunId = fac.kind === 'CARRIER' ? 'AK630_30MM' : fac.kind === 'FLEET' ? 'BOFORS_40MM' : 'FLAK_35MM';
    const gs = getCannonStats(gunId);
    fac.aiFireCooldown = fac.kind === 'CARRIER' ? 0.16 : fac.kind === 'FLEET' ? 0.34 : 0.28;
    const dir = vecNorm({
      x: aim.x + (Math.random() - 0.5) * 44,
      y: aim.y + (Math.random() - 0.5) * 44,
      z: aim.z + (Math.random() - 0.5) * 44,
    });
    room.projectiles.push({
      id: uid('flk'),
      ownerId: fac.id,
      team: fac.team,
      kind: gs.projectileKind,
      pos: { x: fac.x + dir.x * 12, y: fac.y + 14 + dir.y * 12, z: fac.z + dir.z * 12 },
      vel: { x: dir.x * gs.muzzleVelocity, y: dir.y * gs.muzzleVelocity, z: dir.z * gs.muzzleVelocity },
      ttl: gs.ttl,
    });
  }

  if (fac.aiMissileCooldown <= 0 && !target.stealthLowAlt && bestDist > 480) {
    const samKind: MissileKind =
      fac.kind === 'CARRIER'
        ? 'SM-6'
        : fac.kind === 'FLEET'
          ? 'PATRIOT-PAC3'
          : 'S-400';
    const bal = getMissileBallistics(samKind, 'RADAR');
    fac.aiMissileCooldown = fac.kind === 'CARRIER' ? 10 : 14;
    const dir = vecNorm(aim);
    room.missiles.push({
      id: uid('sam'),
      ownerId: fac.id,
      team: fac.team,
      kind: samKind,
      seeker: 'RADAR',
      targetId: target.id,
      pos: { x: fac.x, y: fac.y + 16, z: fac.z },
      quat: quatFromForwardAndUp(dir),
      vel: { x: dir.x * (320 + bal.startBonus * 0.4), y: dir.y * (320 + bal.startBonus * 0.4), z: dir.z * (320 + bal.startBonus * 0.4) },
      speed: 320 + bal.startBonus * 0.4,
      maxSpeed: bal.maxSpeed,
      maxTurnRate: bal.maxTurnRate,
      boostTime: bal.boostTime,
      damage: bal.damage,
      ttl: bal.maxTtl,
      maxTtl: bal.maxTtl,
    });
    if (!target.isBot) {
      transport.sendToPlayer(target.id, {
        type: 'lock_warning',
        targetId: target.id,
        attackerId: fac.id,
        attackerPos: { x: fac.x, y: fac.y, z: fac.z },
        seeker: 'RADAR',
        missileIncoming: true,
      });
    }
  }
}

function updateAiVehicle(room: RoomState, transport: RoomTransport, v: ServerVehicle, dt: number): void {
  if (!v.alive) {
    v.respawnTimer -= dt;
    if (v.respawnTimer <= 0) {
      v.alive = true;
      v.hp = v.maxHp;
      v.missiles = v.unitKind === 'SPAAG' ? 4 : 0;
      v.pos = {
        x: v.homeX,
        y: Math.max(WATER_LEVEL + 1, terrainHeightAt(v.homeX, v.homeZ, room.mapId)),
        z: v.homeZ,
      };
    }
    return;
  }

  v.patrolPhase += dt * 0.22;
  const isArmoredAdvance = (v.unitKind === 'TANK' || v.unitKind === 'APC') && v.advanceTargetX !== undefined && v.advanceTargetZ !== undefined;
  const targetX = isArmoredAdvance ? (v.advanceTargetX ?? v.homeX) : v.homeX + Math.sin(v.patrolPhase) * 48;
  const targetZ = isArmoredAdvance ? (v.advanceTargetZ ?? v.homeZ) : v.homeZ + Math.cos(v.patrolPhase * 0.7) * 55;
  const dx = targetX - v.pos.x;
  const dz = targetZ - v.pos.z;
  const distToTarget = Math.hypot(dx, dz);
  if (distToTarget > (isArmoredAdvance ? 24 : 1)) {
    v.speed = v.unitKind === 'APC' ? 14 : v.unitKind === 'TANK' ? 10 : 9;
    const nextX = v.pos.x + (dx / distToTarget) * v.speed * dt;
    const nextZ = v.pos.z + (dz / distToTarget) * v.speed * dt;
    if (terrainHeightAt(nextX, nextZ, room.mapId) >= WATER_LEVEL + 0.5) {
      v.pos.x = nextX;
      v.pos.z = nextZ;
    }
    v.heading = Math.atan2(-dx, -dz);
  } else if (isArmoredAdvance) {
    // Flip advance route smoothly to patrol frontline sector
    const tmpX = v.advanceTargetX;
    const tmpZ = v.advanceTargetZ;
    v.advanceTargetX = v.homeX;
    v.advanceTargetZ = v.homeZ;
    v.homeX = tmpX!;
    v.homeZ = tmpZ!;
  }
  v.pos.y = Math.max(WATER_LEVEL + 0.8, terrainHeightAt(v.pos.x, v.pos.z, room.mapId));

  if (v.unitKind === 'SPAAG' && v.missiles < 4) {
    v.missileReloadTimer += dt;
    if (v.missileReloadTimer >= 12) {
      v.missileReloadTimer = 0;
      v.missiles += 1;
    }
  }

  v.aiFireCooldown -= dt;
  v.aiMissileCooldown -= dt;

  // Tanks & APCs also engage hostile ground vehicles!
  if (v.unitKind === 'TANK' || v.unitKind === 'APC') {
    let groundEnemy: ServerVehicle | null = null;
    let bestGroundDist = 1400;
    for (const other of room.vehicles.values()) {
      if (!other.alive || other.team === v.team) continue;
      const gd = Math.hypot(other.pos.x - v.pos.x, other.pos.z - v.pos.z);
      if (gd < bestGroundDist) {
        bestGroundDist = gd;
        groundEnemy = other;
      }
    }
    if (groundEnemy) {
      const gx = groundEnemy.pos.x - v.pos.x;
      const gy = groundEnemy.pos.y + 1.5 - (v.pos.y + 2.5);
      const gz = groundEnemy.pos.z - v.pos.z;
      v.turretYaw = Math.atan2(-gx, -gz) - v.heading;
      v.turretPitch = clamp(Math.atan2(gy, Math.hypot(gx, gz)), -0.1, 0.45);
      if (v.aiFireCooldown <= 0) {
        v.aiFireCooldown = v.unitKind === 'TANK' ? 2.4 : 0.45;
        const dir = vecNorm({ x: gx, y: gy, z: gz });
        room.projectiles.push({
          id: uid('prj'),
          ownerId: v.id,
          team: v.team,
          kind: v.unitKind === 'TANK' ? 'GAU8' : 'CANNON',
          pos: { x: v.pos.x + dir.x * 4, y: v.pos.y + 2.5 + dir.y * 4, z: v.pos.z + dir.z * 4 },
          vel: { x: dir.x * 620, y: dir.y * 620, z: dir.z * 620 },
          ttl: 2.2,
        });
      }
      return;
    }
  }

  let target: ServerPlayer | null = null;
  let bestDist = v.unitKind === 'SPAAG' ? 3200 : 1500;
  for (const p of room.players.values()) {
    if (!p.alive || p.team === v.team || p.unitType === 'AA_VEHICLE' || p.onGround) continue;
    const d = Math.hypot(p.pos.x - v.pos.x, p.pos.y - v.pos.y, p.pos.z - v.pos.z);
    if (p.stealthLowAlt && d > 450) continue;
    if (d < bestDist) {
      bestDist = d;
      target = p;
    }
  }

  if (!target) {
    v.turretYaw += dt * 0.55;
    v.turretPitch = v.unitKind === 'SPAAG' ? 0.22 : 0.04;
    return;
  }

  const leadT = bestDist / 720;
  const aimX = target.pos.x + target.vel.x * leadT - v.pos.x;
  const aimY = target.pos.y + target.vel.y * leadT - (v.pos.y + 3.2);
  const aimZ = target.pos.z + target.vel.z * leadT - v.pos.z;
  const worldYaw = Math.atan2(-aimX, -aimZ);
  v.turretYaw = worldYaw - v.heading;
  v.turretPitch = clamp(Math.atan2(aimY, Math.hypot(aimX, aimZ)), 0.05, 1.38);

  if (v.aiFireCooldown <= 0 && bestDist < (v.unitKind === 'SPAAG' ? 2200 : 1100)) {
    const hash = v.id.charCodeAt(v.id.length - 1);
    const aaGunId =
      v.unitKind === 'SPAAG'
        ? hash % 4 === 0
          ? 'FLAK_88MM'
          : hash % 3 === 0
            ? 'AK630_30MM'
            : hash % 2 === 0
              ? 'BOFORS_40MM'
              : 'FLAK_35MM'
        : 'VULCAN-20-AA';
    const gs = getCannonStats(aaGunId);
    v.aiFireCooldown = v.unitKind === 'SPAAG' ? (aaGunId === 'FLAK_88MM' ? 0.58 : aaGunId === 'AK630_30MM' ? 0.14 : 0.24) : 0.4;
    const dir = vecNorm({
      x: aimX + (Math.random() - 0.5) * 35,
      y: aimY + (Math.random() - 0.5) * 35,
      z: aimZ + (Math.random() - 0.5) * 35,
    });
    room.projectiles.push({
      id: uid('flk'),
      ownerId: v.id,
      team: v.team,
      kind: gs.projectileKind,
      pos: { x: v.pos.x + dir.x * 4.5, y: v.pos.y + 3.4 + dir.y * 4.5, z: v.pos.z + dir.z * 4.5 },
      vel: { x: dir.x * gs.muzzleVelocity, y: dir.y * gs.muzzleVelocity, z: dir.z * gs.muzzleVelocity },
      ttl: gs.ttl,
    });
  }

  if (
    v.unitKind === 'SPAAG' &&
    v.aiMissileCooldown <= 0 &&
    v.missiles > 0 &&
    !target.stealthLowAlt &&
    bestDist > 350 &&
    bestDist < 3600
  ) {
    v.missiles -= 1;
    v.aiMissileCooldown = 8.5 + Math.random() * 4;
    const hash = v.id.charCodeAt(v.id.length - 1);
    const samKind: MissileKind =
      hash % 4 === 0
        ? 'PATRIOT-PAC3'
        : hash % 3 === 0
          ? 'PANTSIR-57E6'
          : hash % 2 === 0
            ? 'NASAMS-AMRAAM'
            : 'IRON-DOME';
    const bal = getMissileBallistics(samKind, 'RADAR');
    const dir = vecNorm({ x: aimX, y: aimY, z: aimZ });
    room.missiles.push({
      id: uid('sam'),
      ownerId: v.id,
      team: v.team,
      kind: samKind,
      seeker: 'RADAR',
      targetId: target.id,
      pos: { x: v.pos.x, y: v.pos.y + 3.6, z: v.pos.z },
      quat: quatFromForwardAndUp(dir),
      vel: { x: dir.x * (360 + bal.startBonus * 0.3), y: dir.y * (360 + bal.startBonus * 0.3), z: dir.z * (360 + bal.startBonus * 0.3) },
      speed: 360 + bal.startBonus * 0.3,
      maxSpeed: bal.maxSpeed,
      maxTurnRate: bal.maxTurnRate,
      boostTime: bal.boostTime,
      damage: bal.damage,
      ttl: bal.maxTtl,
      maxTtl: bal.maxTtl,
    });
    if (!target.isBot) {
      transport.sendToPlayer(target.id, {
        type: 'lock_warning',
        targetId: target.id,
        attackerId: v.id,
        attackerPos: { ...v.pos },
        seeker: 'RADAR',
        missileIncoming: true,
        warningKind: 'LAUNCH',
      });
    }
  }
}

function updateSectors(room: RoomState, transport: RoomTransport, dt: number): void {
  if (room.sectors.length === 0 || room.matchWinner) return;

  for (const sec of room.sectors) {
    let blueCount = 0;
    let redCount = 0;
    for (const p of room.players.values()) {
      if (!p.alive || p.onGround || p.unitType === 'AA_VEHICLE') continue;
      const d = Math.hypot(p.pos.x - sec.x, p.pos.z - sec.z);
      if (d <= sec.radius) {
        if (p.team === 'BLUE') blueCount++;
        else redCount++;
      }
    }
    sec.blueCount = blueCount;
    sec.redCount = redCount;
    const diff = blueCount - redCount;
    if (diff !== 0) {
      sec.progress = clamp(sec.progress + diff * 14 * dt, -100, 100);
      if (sec.progress >= 65) sec.owner = 'BLUE';
      else if (sec.progress <= -65) sec.owner = 'RED';
      else if (Math.abs(sec.progress) < 25) sec.owner = null;
    }
  }

  room.sectorTickAccum += dt;
  if (room.sectorTickAccum >= 1.0) {
    room.sectorTickAccum -= 1.0;
    let blueOwned = 0;
    let redOwned = 0;
    for (const sec of room.sectors) {
      if (sec.owner === 'BLUE') blueOwned++;
      else if (sec.owner === 'RED') redOwned++;
    }
    const secPoints = room.mode === 'AIR_SUPERIORITY' ? 1.2 : 0.7;
    if (blueOwned > 0) awardWarPoints(room, transport, 'BLUE', blueOwned * secPoints, 'SECTOR CONTROL', 'AIR_SUPERIORITY');
    if (redOwned > 0) awardWarPoints(room, transport, 'RED', redOwned * secPoints, 'SECTOR CONTROL', 'AIR_SUPERIORITY');
  }
}

function assignPlayerUnitLoadout(
  player: ServerPlayer,
  unitType: UnitType,
  loadoutId?: string,
  customMod?: AircraftModConfig | null,
): void {
  if (customMod !== undefined) {
    player.customMod = customMod && customMod.unitType === unitType ? customMod : undefined;
  }
  const mod = player.customMod && player.customMod.unitType === unitType ? player.customMod : undefined;
  const summary = getUnitLoadoutSummary(unitType, loadoutId ?? player.loadoutId);
  player.unitType = unitType;
  player.loadoutId = summary.loadoutId;
  player.aiRole = summary.aiRole;
  if (mod) {
    player.hp = mod.maxHp;
    player.maxHp = mod.maxHp;
    player.fuel = mod.maxFuelKg;
    player.maxFuel = mod.maxFuelKg;
    player.missiles = mod.maxIrMissiles;
    player.maxMissiles = mod.maxIrMissiles;
    player.radarMissiles = mod.maxRadarMissiles;
    player.maxRadarMissiles = mod.maxRadarMissiles;
    player.bombs = mod.maxBombs;
    player.maxBombs = mod.maxBombs;
    player.flares = mod.maxFlares;
    player.maxFlares = mod.maxFlares;
    player.chaff = mod.maxChaff;
    player.maxChaff = mod.maxChaff;
  } else {
    player.hp = summary.maxHp;
    player.maxHp = summary.maxHp;
    player.fuel = summary.maxFuel;
    player.maxFuel = summary.maxFuel;
    player.missiles = summary.maxMissiles;
    player.maxMissiles = summary.maxMissiles;
    player.radarMissiles = summary.maxRadarMissiles;
    player.maxRadarMissiles = summary.maxRadarMissiles;
    player.bombs = summary.maxBombs;
    player.maxBombs = summary.maxBombs;
    player.flares = summary.maxFlares;
    player.maxFlares = summary.maxFlares;
    player.chaff = summary.maxChaff;
    player.maxChaff = summary.maxChaff;
  }
  player.parts = createFullPartHealth();
  player.gLoad = 1.0;
  player.gStamina = 100;
  player.engineTemp = 480;
  player.fuelLeaking = false;
  player.ecmActive = false;
  player.radarEmitting = true;
  player.flapsLevel = 0;
  player.airbrake = false;
  player.refueling = false;
  player.vtolHover = false;
  player.wingSweep = 0;
  player.carrierArrested = false;
}

export function tickRoom(room: RoomState, transport: RoomTransport, dt: number): void {
  const humansCount = Array.from(room.players.values()).filter((p) => !p.isBot).length;
  if (humansCount === 0) return;

  if (room.matchWinner) {
    transport.broadcast({ type: 'state', state: buildStatePayload(room) });
    return;
  }

  const operationalRunways = getOperationalRunwaySet(room);
  const tankers = Array.from(room.players.values()).filter(
    (p) => p.alive && !p.onGround && p.unitType === 'KC135',
  );
  const awacsUnits = Array.from(room.players.values()).filter(
    (p) => p.alive && !p.onGround && p.unitType === 'E3',
  );

  for (const player of room.players.values()) {
    if (!player.alive) {
      if (room.mode === 'SURVIVAL' && player.isBot && player.team === 'RED') {
        continue;
      }
      player.respawnTimer -= dt;
      if (player.respawnTimer <= 0) {
        if (player.unitType === 'AA_VEHICLE') {
          player.alive = true;
          player.groundedByRunway = false;
          assignPlayerUnitLoadout(player, player.unitType, player.loadoutId);
          const aaPose = getAaSpawnPose(player.team, Math.floor(Math.random() * 4), room.mapId);
          player.pos = aaPose.pos;
          player.heading = aaPose.heading;
          player.speed = 0;
          player.onGround = true;
          player.gearDown = false;
          player.stealthLowAlt = false;
        } else {
          const rwCheck = pickIntactRunway(
            player.team,
            player.runwayIndex,
            room.runwayHp,
            room.mapId,
            player.unitType,
          );
          const flightSpec = getAircraftFlightSpecs(player.unitType);
          const blocked = rwCheck.allDestroyed && !flightSpec.vtolCapable;

          if (blocked) {
            player.groundedByRunway = true;
            if (player.isBot) {
              player.alive = false;
              player.respawnTimer = 2.5;
              continue;
            }
            player.alive = true;
            assignPlayerUnitLoadout(player, player.unitType, player.loadoutId);
            const pose = getRunwaySpawnPose(
              player.team,
              player.runwayIndex,
              0,
              room.runwayHp,
              room.mapId,
              player.unitType,
            );
            player.pos = pose.pos;
            player.quat = pose.quat;
            player.vel = { x: 0, y: 0, z: 0 };
            player.speed = 0;
            player.onGround = true;
            player.gearDown = true;
            player.stealthLowAlt = false;
          } else {
            player.groundedByRunway = false;
            player.alive = true;
            if (player.isBot && room.botAssignmentMode === 'RANDOM') {
              const nextBotUnit = pickBotUnit(room, player.team, player.botSlotIndex);
              assignPlayerUnitLoadout(player, nextBotUnit, getDefaultBotLoadout(nextBotUnit, room.mode));
            } else {
              assignPlayerUnitLoadout(player, player.unitType, player.loadoutId);
            }
            // If hangar destroyed, respawned airframe starts at 80% HP
            const hangarAlive = Array.from(room.facilities.values()).some(
              (f) => f.team === player.team && f.kind === 'HANGAR' && !f.destroyed,
            );
            if (!hangarAlive && room.mode !== 'TEAM_DEATHMATCH') {
              player.hp = Math.round(player.maxHp * 0.8);
            }
            const pose = player.isBot
              ? getAirSpawnPose(player.team, player.unitType, player.botSlotIndex, room.runwayHp, room.mapId)
              : getRunwaySpawnPose(
                  player.team,
                  player.runwayIndex,
                  Math.floor(Math.random() * 3),
                  room.runwayHp,
                  room.mapId,
                  player.unitType,
                );
            player.pos = pose.pos;
            player.quat = pose.quat;
            player.vel = pose.vel;
            player.speed = player.isBot ? getUnitLoadoutSummary(player.unitType, player.loadoutId).cruiseSpeed : 0;
            player.onGround = !player.isBot;
            player.gearDown = !player.isBot;
            player.stealthLowAlt = false;
          }
        }
      }
      continue;
    }

    if (player.unitType !== 'AA_VEHICLE') {
      updateStealthLowAlt(player, room.mapId);
      const flightSpec = getAircraftFlightSpecs(player.unitType);
      player.awacsLinked = awacsUnits.some(
        (aw) =>
          aw.team === player.team &&
          Math.hypot(aw.pos.x - player.pos.x, aw.pos.z - player.pos.z) <= 15000,
      );

      const rwInfo = isOverRunway(player.pos.x, player.pos.z, room.mapId, operationalRunways);
      const rwAlive = rwInfo.runwayId ? (room.runwayHp[rwInfo.runwayId] ?? 0) > 0 : false;
      const rwCheck = pickIntactRunway(player.team, player.runwayIndex, room.runwayHp, room.mapId, player.unitType);
      player.groundedByRunway =
        !flightSpec.vtolCapable &&
        player.onGround &&
        (rwCheck.allDestroyed || (rwInfo.onRunway && !rwAlive));

      // Ground runway refueling / rearming OR Mid-air KC-135 Tanker refueling!
      const canServiceOnRunway =
        !player.isBot &&
        player.onGround &&
        player.speed < 24 &&
        rwInfo.onRunway &&
        rwInfo.team === player.team &&
        rwAlive;

      const nearTanker =
        !player.onGround &&
        player.unitType !== 'KC135' &&
        tankers.some(
          (tk) =>
            tk.team === player.team &&
            Math.hypot(tk.pos.x - player.pos.x, tk.pos.y - player.pos.y, tk.pos.z - player.pos.z) <= 280,
        );

      if (canServiceOnRunway) {
        const hasFuelDepot = Array.from(room.facilities.values()).some(
          (f) => f.team === player.team && f.kind === 'FUEL_DEPOT' && !f.destroyed,
        );
        const hasHangar = Array.from(room.facilities.values()).some(
          (f) => f.team === player.team && f.kind === 'HANGAR' && !f.destroyed,
        );
        const campaignLogiBoost = player.team === 'BLUE' ? 1 + (room.campaignTheater.logisticsBonus || 0) : 1;
        const fuelMult = (hasFuelDepot || room.mode === 'TEAM_DEATHMATCH' ? 0.25 : 0.08) * campaignLogiBoost;
        const repairRate = (hasHangar || room.mode === 'TEAM_DEATHMATCH' ? 22 : 8) * campaignLogiBoost;
        player.refueling = true;
        player.fuel = Math.min(player.maxFuel, player.fuel + player.maxFuel * fuelMult * dt);
        player.hp = Math.min(player.maxHp, player.hp + repairRate * dt);
        player.parts = repairPartsStep(player.parts, repairRate * 0.58 * dt);
        player.fuelLeaking = derivePartFlightEffects(player.parts).fuelLeakKgPerSec > 0;
        player.serviceTimer += dt;
        if (player.serviceTimer >= 0.7 / campaignLogiBoost) {
          player.serviceTimer = 0;
          if (player.missiles < player.maxMissiles) player.missiles += 1;
          else if (player.radarMissiles < player.maxRadarMissiles) player.radarMissiles += 1;
          else if (player.bombs < player.maxBombs) player.bombs += 1;
          else if (player.flares < player.maxFlares) player.flares += 1;
          else if (player.chaff < player.maxChaff) player.chaff += 1;
        }
      } else if (nearTanker) {
        player.refueling = true;
        player.fuel = Math.min(player.maxFuel, player.fuel + 340 * dt);
        player.hp = Math.min(player.maxHp, player.hp + 4 * dt);
      } else {
        player.refueling = false;
        player.serviceTimer = 0;
      }
    } else {
      player.stealthLowAlt = false;
      player.refueling = false;
      player.awacsLinked = false;
      player.groundedByRunway = false;
    }

    if (player.isBot) {
      updateAiPilot(room, transport, player, dt);
    }
  }

  for (const fac of room.facilities.values()) {
    updateFacilityDefenses(room, transport, fac, dt);
  }
  for (const vehicle of room.vehicles.values()) {
    updateAiVehicle(room, transport, vehicle, dt);
  }
  updateSectors(room, transport, dt);

  // SURVIVAL wave progression & victory/defeat checks
  if (room.mode === 'SURVIVAL' && !room.matchWinner) {
    const aliveEnemies = Array.from(room.players.values()).filter(
      (p) => p.team === 'RED' && p.alive,
    ).length;
    if (aliveEnemies === 0) {
      room.survivalWaveTimer += dt;
      if (room.survivalWaveTimer >= 2.2) {
        room.survivalWaveTimer = 0;
        if (room.survivalWave >= 5) {
          room.matchWinner = 'BLUE';
          transport.broadcast({
            type: 'match_over',
            winner: 'BLUE',
            killerCallsign: 'DEFENSE SQUADRON',
            reason: 'SURVIVAL_VICTORY',
          });
        } else {
          room.survivalWave += 1;
          for (const p of room.players.values()) {
            if (p.team === 'BLUE' && !p.isBot) {
              p.score += 250 * room.survivalWave;
            }
          }
          // Remove old downed wave bots and spawn escalated wave
          for (const [id, p] of room.players) {
            if (p.isBot && p.team === 'RED') room.players.delete(id);
          }
          const redWaveCount = Math.min(7, 3 + room.survivalWave);
          for (let wi = 0; wi < redWaveCount; wi++) {
            const waveBot = createBotEntity(room, 'RED', wi, false);
            room.players.set(waveBot.id, waveBot);
          }
        }
      }
    } else {
      room.survivalWaveTimer = 0;
    }
  }

  // RWR Radar Scan & Track detection emitter loop for human players
  room.rwrScanAccum += dt;
  if (room.rwrScanAccum >= 0.72) {
    room.rwrScanAccum = 0;
    for (const target of room.players.values()) {
      if (target.isBot || !target.alive || target.onGround || target.unitType === 'AA_VEHICLE') continue;
      const tSpec = getAircraftFlightSpecs(target.unitType);
      const ecmAtten = target.ecmActive ? 1 - (tSpec.ecmPower ?? 0.4) * 0.42 : 1.0;

      for (const emitter of room.players.values()) {
        if (!emitter.alive || emitter.team === target.team || emitter.onGround || !emitter.radarEmitting) continue;
        const eSpec = getAircraftFlightSpecs(emitter.unitType);
        const effRange = eSpec.radarRange * tSpec.rcs * ecmAtten;
        const dx = target.pos.x - emitter.pos.x;
        const dy = target.pos.y - emitter.pos.y;
        const dz = target.pos.z - emitter.pos.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist > effRange || dist < 10) continue;
        const eFwd = rotateVecByQuat({ x: 0, y: 0, z: -1 }, emitter.quat);
        const cosAng = vecDot(eFwd, { x: dx / dist, y: dy / dist, z: dz / dist });
        if (cosAng < eSpec.radarFovCos) continue;
        const isTrack = cosAng > 0.88 && dist < effRange * 0.78;
        transport.sendToPlayer(target.id, {
          type: 'lock_warning',
          targetId: target.id,
          attackerId: emitter.id,
          attackerPos: { ...emitter.pos },
          seeker: 'RADAR',
          missileIncoming: false,
          warningKind: isTrack ? 'TRACK' : 'SCAN',
        });
        break; // Send strongest emitter per tick
      }
    }
  }

  for (let i = room.flares.length - 1; i >= 0; i--) {
    const f = room.flares[i];
    f.ttl -= dt;
    f.vel.y -= 12 * dt;
    f.pos.x += f.vel.x * dt;
    f.pos.y += f.vel.y * dt;
    f.pos.z += f.vel.z * dt;
    if (f.ttl <= 0) room.flares.splice(i, 1);
  }

  for (let i = room.chaff.length - 1; i >= 0; i--) {
    const c = room.chaff[i];
    c.ttl -= dt;
    c.vel.x *= 0.94;
    c.vel.y = c.vel.y * 0.94 - 3 * dt;
    c.vel.z *= 0.94;
    c.pos.x += c.vel.x * dt;
    c.pos.y += c.vel.y * dt;
    c.pos.z += c.vel.z * dt;
    if (c.ttl <= 0) room.chaff.splice(i, 1);
  }

  // Projectiles
  for (let i = room.projectiles.length - 1; i >= 0; i--) {
    const p = room.projectiles[i];
    p.ttl -= dt;
    const prevX = p.pos.x;
    const prevY = p.pos.y;
    const prevZ = p.pos.z;
    p.pos.x += p.vel.x * dt;
    p.pos.y += p.vel.y * dt;
    p.pos.z += p.vel.z * dt;

    const ownerPlayer = room.players.get(p.ownerId) || null;
    const ownerVehicle = room.vehicles.get(p.ownerId) || null;
    const ownerFacility = room.facilities.get(p.ownerId) || null;
    const attackerCallsign =
      ownerPlayer?.callsign || ownerVehicle?.callsign || ownerFacility?.labelKo || 'AA-GUN';
    const attackerTeam = ownerPlayer?.team || ownerVehicle?.team || ownerFacility?.team || p.team;
    const cStats = getCannonStatsByProjectileKind(p.kind);
    const isFlak = p.kind === 'FLAK' || p.kind.startsWith('FLAK_') || p.kind === 'M102';
    const hitRadius = cStats.hitRadius;
    const projWeapon = cStats.id;
    const projPlayerDamage = cStats.playerDamage;

    let hit = false;
    for (const target of room.players.values()) {
      if (!target.alive || target.id === p.ownerId || target.team === p.team) continue;
      const segX = p.pos.x - prevX;
      const segY = p.pos.y - prevY;
      const segZ = p.pos.z - prevZ;
      const segLenSq = segX * segX + segY * segY + segZ * segZ || 1;
      const t = clamp(
        ((target.pos.x - prevX) * segX + (target.pos.y - prevY) * segY + (target.pos.z - prevZ) * segZ) /
          segLenSq,
        0,
        1,
      );
      const cx = prevX + segX * t;
      const cy = prevY + segY * t;
      const cz = prevZ + segZ * t;
      if (Math.hypot(target.pos.x - cx, target.pos.y - cy, target.pos.z - cz) <= hitRadius) {
        if (isFlak) transport.broadcast({ type: 'flak_burst', pos: { x: cx, y: cy, z: cz } });
        applyPlayerDamage(
          room,
          transport,
          target,
          p.ownerId,
          attackerCallsign,
          attackerTeam,
          projPlayerDamage,
          projWeapon,
          { x: cx, y: cy, z: cz },
        );
        hit = true;
        break;
      }
    }

    if (!hit) {
      for (const veh of room.vehicles.values()) {
        if (!veh.alive || veh.team === p.team) continue;
        if (Math.hypot(veh.pos.x - p.pos.x, veh.pos.y + 1.8 - p.pos.y, veh.pos.z - p.pos.z) <= 10) {
          applyVehicleDamage(
            room,
            transport,
            veh,
            ownerPlayer,
            cStats.vehicleDamage,
            projWeapon,
            { ...p.pos },
          );
          hit = true;
          break;
        }
      }
    }

    if (!hit && (!isFlak || p.kind === 'M102')) {
      for (const fac of room.facilities.values()) {
        if (fac.destroyed || fac.team === p.team) continue;
        if (
          Math.hypot(fac.x - p.pos.x, fac.z - p.pos.z) <= fac.radius &&
          p.pos.y <= fac.y + 42
        ) {
          applyFacilityDamage(
            room,
            transport,
            fac,
            ownerPlayer,
            cStats.facilityDamage,
            projWeapon,
            { ...p.pos },
          );
          hit = true;
          break;
        }
      }
    }

    if (hit || p.ttl <= 0 || p.pos.y < terrainHeightAt(p.pos.x, p.pos.z, room.mapId)) {
      room.projectiles.splice(i, 1);
    }
  }

  // Missiles
  const destroyedMissileIds = new Set<string>();
  for (let i = room.missiles.length - 1; i >= 0; i--) {
    const m = room.missiles[i];
    if (destroyedMissileIds.has(m.id)) continue;
    m.ttl -= dt;
    const elapsed = m.maxTtl - m.ttl;
    const boosting = elapsed <= m.boostTime;

    let currentDir = vecNorm(m.vel);
    let targetPos: Vec3 | null = null;
    let targetVel: Vec3 = { x: 0, y: 0, z: 0 };

    if (m.targetId) {
      const targetPlayer = room.players.get(m.targetId);
      const targetVehicle = room.vehicles.get(m.targetId);
      const targetFacility = room.facilities.get(m.targetId);
      const targetMissile =
        !targetPlayer && !targetVehicle && !targetFacility
          ? room.missiles.find(
              (other) => other.id === m.targetId && other.team !== m.team && !destroyedMissileIds.has(other.id),
            )
          : undefined;

      if (targetPlayer && targetPlayer.alive) {
        const relVec = {
          x: targetPlayer.pos.x - m.pos.x,
          y: targetPlayer.pos.y - m.pos.y,
          z: targetPlayer.pos.z - m.pos.z,
        };
        const dist = Math.max(1, vecLen(relVec));
        const losDir = { x: relVec.x / dist, y: relVec.y / dist, z: relVec.z / dist };
        const gimbalCos = m.seeker === 'IR' ? 0.56 : 0.45;
        if (vecDot(currentDir, losDir) < gimbalCos) {
          m.targetId = null;
        } else if (m.seeker === 'IR') {
          const weatherIrMult = room.weather === 'STORM' ? 0.78 : room.weather === 'OVERCAST' ? 0.9 : 1.0;
          const flareRange = (targetPlayer.afterburner ? 210 : 350) * (room.weather === 'STORM' ? 1.2 : 1.0);
          const decoyFlare = room.flares.find(
            (f) =>
              f.ownerId === targetPlayer.id &&
              Math.hypot(f.pos.x - m.pos.x, f.pos.y - m.pos.y, f.pos.z - m.pos.z) < flareRange,
          );
          if (weatherIrMult < 0.85 && dist > 2300) {
            m.targetId = null;
          }
          targetPos = decoyFlare ? decoyFlare.pos : targetPlayer.pos;
          targetVel = decoyFlare ? decoyFlare.vel : targetPlayer.vel;
        } else {
          const tSpd = vecLen(targetPlayer.vel);
          const tSpec = getAircraftFlightSpecs(targetPlayer.unitType);
          const tVelDir =
            tSpd > 5
              ? { x: targetPlayer.vel.x / tSpd, y: targetPlayer.vel.y / tSpd, z: targetPlayer.vel.z / tSpd }
              : losDir;
          const radialAlignment = Math.abs(vecDot(losDir, tVelDir));
          const targetGroundH = Math.max(WATER_LEVEL, terrainHeightAt(targetPlayer.pos.x, targetPlayer.pos.z, room.mapId));
          const targetAgl = targetPlayer.pos.y - targetGroundH;
          const isNotching = radialAlignment < 0.27 && targetAgl < 450;
          const ecmJamBreak =
            targetPlayer.ecmActive &&
            dist > 900 &&
            Math.random() < (tSpec.ecmPower ?? 0.4) * 0.045;
          if (targetPlayer.stealthLowAlt || isNotching || ecmJamBreak) {
            m.targetId = null;
          } else {
            const decoyChaff = room.chaff.find(
              (c) =>
                c.ownerId === targetPlayer.id &&
                Math.hypot(c.pos.x - targetPlayer.pos.x, c.pos.y - targetPlayer.pos.y, c.pos.z - targetPlayer.pos.z) < 420 &&
                Math.hypot(c.pos.x - m.pos.x, c.pos.y - m.pos.y, c.pos.z - m.pos.z) < 1100,
            );
            const chaffProb = targetPlayer.ecmActive ? 0.65 : 0.35;
            if (decoyChaff && (radialAlignment < 0.48 || Math.random() < chaffProb)) {
              targetPos = decoyChaff.pos;
              targetVel = decoyChaff.vel;
            } else {
              targetPos = targetPlayer.pos;
              targetVel = targetPlayer.vel;
            }
          }
        }
      } else if (targetVehicle && targetVehicle.alive) {
        targetPos = { x: targetVehicle.pos.x, y: targetVehicle.pos.y + 1.8, z: targetVehicle.pos.z };
      } else if (targetFacility && !targetFacility.destroyed) {
        targetPos = { x: targetFacility.x, y: targetFacility.y + 8, z: targetFacility.z };
      } else if (targetMissile) {
        targetPos = targetMissile.pos;
        targetVel = targetMissile.vel;
      }
    }

    let turnEffort = 0;
    if (targetPos) {
      const rVec = { x: targetPos.x - m.pos.x, y: targetPos.y - m.pos.y, z: targetPos.z - m.pos.z };
      const dist = Math.max(1, vecLen(rVec));
      const vRel = { x: targetVel.x - m.vel.x, y: targetVel.y - m.vel.y, z: targetVel.z - m.vel.z };
      const losRate = vecCross(rVec, vRel);
      const invDistSq = 1 / (dist * dist);
      const omega = { x: losRate.x * invDistSq, y: losRate.y * invDistSq, z: losRate.z * invDistSq };
      const desiredLead = vecNorm({
        x: rVec.x / dist + (targetVel.x * Math.min(0.85, dist / Math.max(150, m.speed))) / dist,
        y: rVec.y / dist + (targetVel.y * Math.min(0.85, dist / Math.max(150, m.speed))) / dist,
        z: rVec.z / dist + (targetVel.z * Math.min(0.85, dist / Math.max(150, m.speed))) / dist,
      });
      const pnBias = vecCross(omega, currentDir);
      const steerTarget = vecNorm({
        x: desiredLead.x + pnBias.x * 1.4,
        y: desiredLead.y + pnBias.y * 1.4,
        z: desiredLead.z + pnBias.z * 1.4,
      });
      const turnAlpha = Math.min(1, m.maxTurnRate * dt);
      const prevDir = currentDir;
      currentDir = vecNorm({
        x: currentDir.x + (steerTarget.x - currentDir.x) * turnAlpha,
        y: currentDir.y + (steerTarget.y - currentDir.y) * turnAlpha,
        z: currentDir.z + (steerTarget.z - currentDir.z) * turnAlpha,
      });
      turnEffort = Math.acos(clamp(vecDot(prevDir, currentDir), -1, 1)) / Math.max(0.001, dt);
    }

    m.speed = boosting
      ? Math.min(m.maxSpeed, m.speed + 95 * dt)
      : Math.max(180, m.speed - (14 + turnEffort * 18) * dt);
    m.vel = { x: currentDir.x * m.speed, y: currentDir.y * m.speed, z: currentDir.z * m.speed };
    m.quat = quatFromForwardAndUp(currentDir);
    m.pos.x += m.vel.x * dt;
    m.pos.y += m.vel.y * dt;
    m.pos.z += m.vel.z * dt;

    const ownerPlayer = room.players.get(m.ownerId) || null;
    const ownerVehicle = room.vehicles.get(m.ownerId) || null;
    const ownerFacility = room.facilities.get(m.ownerId) || null;
    const attackerCallsign =
      ownerPlayer?.callsign || ownerVehicle?.callsign || ownerFacility?.labelKo || 'SAM-SITE';
    const attackerTeam = ownerPlayer?.team || ownerVehicle?.team || ownerFacility?.team || m.team;
    const weaponName: Exclude<WeaponName, 'TERRAIN'> = m.kind;

    const mStats = getMissileStats(m.kind);
    const fuzeRadius = Math.max(20, mStats.splashRadius);
    let detonated = false;
    for (const target of room.players.values()) {
      if (!target.alive || target.id === m.ownerId || target.team === m.team) continue;
      if (m.seeker === 'RADAR' && target.stealthLowAlt && !m.targetId) continue;
      if (Math.hypot(target.pos.x - m.pos.x, target.pos.y - m.pos.y, target.pos.z - m.pos.z) <= fuzeRadius) {
        transport.broadcast({ type: 'explosion', pos: { ...m.pos }, scale: 1.9 });
        applyPlayerDamage(
          room,
          transport,
          target,
          m.ownerId,
          attackerCallsign,
          attackerTeam,
          m.damage,
          weaponName,
          { ...m.pos },
        );
        detonated = true;
        break;
      }
    }

    if (!detonated) {
      for (const veh of room.vehicles.values()) {
        if (!veh.alive || veh.team === m.team) continue;
        if (Math.hypot(veh.pos.x - m.pos.x, veh.pos.y + 1.8 - m.pos.y, veh.pos.z - m.pos.z) <= 16) {
          transport.broadcast({ type: 'explosion', pos: { ...m.pos }, scale: 1.9 });
          applyVehicleDamage(room, transport, veh, ownerPlayer, 95, weaponName, { ...m.pos });
          detonated = true;
          break;
        }
      }
    }

    if (!detonated && m.kind !== 'SAM') {
      for (const other of room.missiles) {
        if (other.kind !== 'SAM' || other.team === m.team || other.id === m.id || destroyedMissileIds.has(other.id))
          continue;
        if (Math.hypot(other.pos.x - m.pos.x, other.pos.y - m.pos.y, other.pos.z - m.pos.z) <= 26) {
          transport.broadcast({ type: 'explosion', pos: { ...other.pos }, scale: 1.7 });
          if (ownerPlayer) {
            ownerPlayer.score += 80;
            transport.broadcast({
              type: 'hit',
              attackerId: ownerPlayer.id,
              victimId: other.id,
              damage: 100,
              weapon: weaponName,
              pos: { ...other.pos },
            });
          }
          destroyedMissileIds.add(other.id);
          detonated = true;
          break;
        }
      }
    }

    const gndY = terrainHeightAt(m.pos.x, m.pos.z, room.mapId);
    if (detonated || m.ttl <= 0 || m.pos.y < gndY) {
      if (!detonated && m.pos.y < gndY) {
        transport.broadcast({ type: 'explosion', pos: { ...m.pos }, scale: 1.3 });
      }
      destroyedMissileIds.add(m.id);
    }
  }
  if (destroyedMissileIds.size > 0) {
    room.missiles = room.missiles.filter((m) => !destroyedMissileIds.has(m.id));
  }

  // Bombs & Standoff Air-to-Ground Missiles
  for (let i = room.bombs.length - 1; i >= 0; i--) {
    const b = room.bombs[i];
    b.ttl -= dt;
    b.elapsed += dt;
    const enemyTeam: TeamId = b.team === 'BLUE' ? 'RED' : 'BLUE';
    const bStats = getBombStats(b.kind);
    const standoff = bStats.standoff;

    if (standoff) {
      let targetPt: Vec3 = { x: 0, y: 12, z: enemyTeam === 'RED' ? -5200 : 5200 };
      const curDir = vecNorm(b.vel);

      if (b.targetId) {
        const lockedVeh = room.vehicles.get(b.targetId);
        const lockedFac = room.facilities.get(b.targetId);
        if (lockedVeh && lockedVeh.alive) {
          targetPt = { x: lockedVeh.pos.x, y: lockedVeh.pos.y + 1.5, z: lockedVeh.pos.z };
        } else if (lockedFac && !lockedFac.destroyed) {
          targetPt = { x: lockedFac.x, y: lockedFac.y + 6, z: lockedFac.z };
        }
      } else {
        let bestDist = bStats.category === 'ATGM' || bStats.category === 'ROCKET' ? 2600 : 7500;
        for (const fac of room.facilities.values()) {
          if (fac.destroyed || fac.team !== enemyTeam) continue;
          const rel = { x: fac.x - b.pos.x, y: fac.y - b.pos.y, z: fac.z - b.pos.z };
          const d = Math.hypot(rel.x, rel.y, rel.z);
          if (d < bestDist && vecDot(curDir, vecNorm(rel)) > 0.5) {
            bestDist = d;
            targetPt = { x: fac.x, y: fac.y + 5, z: fac.z };
          }
        }
        for (const veh of room.vehicles.values()) {
          if (!veh.alive || veh.team !== enemyTeam) continue;
          const rel = { x: veh.pos.x - b.pos.x, y: veh.pos.y - b.pos.y, z: veh.pos.z - b.pos.z };
          const d = Math.hypot(rel.x, rel.y, rel.z);
          if (d < bestDist && vecDot(curDir, vecNorm(rel)) > 0.55) {
            bestDist = d;
            targetPt = { x: veh.pos.x, y: veh.pos.y + 1.5, z: veh.pos.z };
          }
        }
      }

      const maxSpd = Math.max(260, bStats.cruiseSpeed || 420);
      b.speed = Math.min(maxSpd, b.speed + 115 * dt);
      const wantDir = vecNorm({ x: targetPt.x - b.pos.x, y: targetPt.y - b.pos.y, z: targetPt.z - b.pos.z });
      const steer = vecDot(curDir, wantDir) > 0.45 ? Math.min(1, 3.2 * dt) : 0;
      const newDir = vecNorm({
        x: curDir.x + (wantDir.x - curDir.x) * steer,
        y: curDir.y + (wantDir.y - curDir.y) * steer,
        z: curDir.z + (wantDir.z - curDir.z) * steer,
      });
      b.vel = { x: newDir.x * b.speed, y: newDir.y * b.speed, z: newDir.z * b.speed };
    } else {
      const spd = vecLen(b.vel);
      const dragFactor = Math.max(0.75, 1 - BOMB_DRAG * (spd / 140) * dt);
      b.vel.x *= dragFactor;
      b.vel.z *= dragFactor;
      b.vel.y = b.vel.y * dragFactor - BOMB_GRAVITY * dt;
    }

    b.pos.x += b.vel.x * dt;
    b.pos.y += b.vel.y * dt;
    b.pos.z += b.vel.z * dt;
    b.quat = quatFromForwardAndUp(vecNorm(b.vel));

    const groundY = Math.max(WATER_LEVEL, terrainHeightAt(b.pos.x, b.pos.z, room.mapId));
    let hitFac: ServerFacility | null = null;
    for (const fac of room.facilities.values()) {
      if (fac.destroyed || fac.team !== enemyTeam) continue;
      if (
        Math.hypot(fac.x - b.pos.x, fac.z - b.pos.z) <= fac.radius + 20 &&
        b.pos.y <= fac.y + 26
      ) {
        hitFac = fac;
        break;
      }
    }

    if (b.pos.y <= groundY + 1.6 || hitFac || b.ttl <= 0) {
      const armed = standoff || b.elapsed >= 0.42;
      const ownerPlayer = room.players.get(b.ownerId) || null;
      if (armed) {
        transport.broadcast({
          type: 'explosion',
          pos: { ...b.pos },
          scale: bStats.explosionScale,
        });

        const baseDmg = bStats.facilityDamage;
        const blastR = bStats.blastRadius;

        // Splash damage to all enemy facilities within blast radius
        for (const fac of room.facilities.values()) {
          if (fac.destroyed || fac.team !== enemyTeam) continue;
          const d = Math.hypot(fac.x - b.pos.x, fac.z - b.pos.z);
          if (d <= fac.radius + blastR + 25) {
            const falloff = d <= fac.radius ? 1.0 : Math.max(0.35, 1 - (d - fac.radius) / (blastR + 50));
            applyFacilityDamage(room, transport, fac, ownerPlayer, baseDmg * falloff, b.kind, { ...b.pos });
          }
        }

        for (const veh of room.vehicles.values()) {
          if (!veh.alive || veh.team === b.team) continue;
          const d = Math.hypot(veh.pos.x - b.pos.x, veh.pos.y - b.pos.y, veh.pos.z - b.pos.z);
          if (d <= blastR) {
            const splash = Math.round(bStats.vehicleDamage * (1 - d / (blastR + 12)));
            applyVehicleDamage(room, transport, veh, ownerPlayer, splash, b.kind, { ...b.pos });
          }
        }

        for (const target of room.players.values()) {
          if (!target.alive || target.team === b.team) continue;
          const d = Math.hypot(target.pos.x - b.pos.x, target.pos.y - b.pos.y, target.pos.z - b.pos.z);
          if (d <= Math.max(40, blastR * 0.85)) {
            const maxAirR = Math.max(45, blastR * 0.95);
            const splash = Math.round(bStats.airDamage * (1 - d / maxAirR));
            applyPlayerDamage(
              room,
              transport,
              target,
              b.ownerId,
              ownerPlayer?.callsign || 'STRIKE',
              b.team,
              splash,
              b.kind,
              { ...b.pos },
            );
          }
        }
      } else {
        transport.broadcast({ type: 'flak_burst', pos: { ...b.pos } });
      }
      room.bombs.splice(i, 1);
    }
  }

  transport.broadcast({ type: 'state', state: buildStatePayload(room) });
}

export function handleRoomMessage(
  room: RoomState,
  player: ServerPlayer,
  msg: ClientMessage,
  transport: RoomTransport,
): void {
  if (msg.type === 'ping') {
    transport.sendToPlayer(player.id, { type: 'pong', t: msg.t });
    return;
  }

  if (msg.type === 'update_bot_config') {
    if (msg.fillBots !== undefined) room.fillBots = Boolean(msg.fillBots);
    room.botAssignmentMode = msg.botAssignmentMode === 'MANUAL' ? 'MANUAL' : 'RANDOM';
    if (msg.aiDifficulty === 'RECRUIT' || msg.aiDifficulty === 'VETERAN' || msg.aiDifficulty === 'ACE') {
      room.aiDifficulty = msg.aiDifficulty;
    }
    if (Array.isArray(msg.botUnitsBlue) && msg.botUnitsBlue.length > 0) {
      room.botUnitsBlue = msg.botUnitsBlue.slice(0, 6).map((u) => normalizeFlyableUnitType(u));
    }
    if (Array.isArray(msg.botUnitsRed) && msg.botUnitsRed.length > 0) {
      room.botUnitsRed = msg.botUnitsRed.slice(0, 6).map((u) => normalizeFlyableUnitType(u));
    }
    for (const [id, p] of room.players) {
      if (p.isBot) room.players.delete(id);
    }
    reconcileRoomBots(room);
    return;
  }

  if (msg.type === 'wingman_command') {
    const validOrders = ['FOLLOW', 'ATTACK_TARGET', 'GROUND_STRIKE', 'COVER_ME', 'RTB'] as const;
    if (validOrders.includes(msg.order)) {
      room.wingmanOrder = msg.order;
      room.wingmanTargetId = msg.targetId ?? null;
      for (const p of room.players.values()) {
        if (p.isBot && p.team === player.team && p.isWingman) {
          p.wingmanOrder = msg.order;
        }
      }
    }
    return;
  }

  if (msg.type === 'toggle_ew') {
    if (msg.ecmActive !== undefined) player.ecmActive = Boolean(msg.ecmActive);
    if (msg.radarEmitting !== undefined) player.radarEmitting = Boolean(msg.radarEmitting);
    return;
  }

  if (msg.type === 'set_environment') {
    if (msg.weather === 'CLEAR' || msg.weather === 'OVERCAST' || msg.weather === 'STORM') {
      room.weather = msg.weather;
    }
    if (msg.timeOfDay === 'DAY' || msg.timeOfDay === 'DAWN' || msg.timeOfDay === 'NIGHT') {
      room.timeOfDay = msg.timeOfDay;
    }
    if (msg.aiDifficulty === 'RECRUIT' || msg.aiDifficulty === 'VETERAN' || msg.aiDifficulty === 'ACE') {
      room.aiDifficulty = msg.aiDifficulty;
    }
    return;
  }

  if (msg.type === 'structural_damage') {
    if (!player.alive || player.unitType === 'AA_VEHICLE') return;
    const validParts = ['wing', 'tail', 'engine', 'controls', 'fuelTank', 'gear'] as const;
    if (!validParts.includes(msg.part)) return;
    const dmg = clamp(Number(msg.damage) || 0, 1, 80);
    const res = applyComponentDamage(player.parts, msg.part, dmg, player.maxHp, 0.12);
    player.parts = res.updated;
    player.fuelLeaking = derivePartFlightEffects(player.parts).fuelLeakKgPerSec > 0;
    player.hp = Math.max(2, player.hp - res.hpLoss * 0.45);
    return;
  }

  if (msg.type === 'switch_unit') {
    const nextUnit = normalizeUnitType(msg.unitType);
    if (msg.runwayIndex !== undefined) player.runwayIndex = Number(msg.runwayIndex) || 0;
    assignPlayerUnitLoadout(player, nextUnit, msg.loadoutId, msg.customMod);
    player.alive = true;
    player.onGround = true;
    player.gearDown = nextUnit !== 'AA_VEHICLE';
    player.stealthLowAlt = false;
    player.speed = 0;
    player.throttle = 0;
    player.vel = { x: 0, y: 0, z: 0 };

    if (nextUnit === 'AA_VEHICLE') {
      player.groundedByRunway = false;
      const aaPose = getAaSpawnPose(player.team, Math.floor(Math.random() * 4), room.mapId);
      player.pos = aaPose.pos;
      player.heading = aaPose.heading;
      player.turretYaw = 0;
      player.turretPitch = 0.25;
    } else {
      const flightSpec = getAircraftFlightSpecs(nextUnit);
      const airPose = getRunwaySpawnPose(
        player.team,
        player.runwayIndex,
        Math.floor(Math.random() * 3),
        room.runwayHp,
        room.mapId,
        nextUnit,
      );
      player.groundedByRunway = airPose.allDestroyed && !flightSpec.vtolCapable;
      player.pos = airPose.pos;
      player.quat = airPose.quat;
    }

    transport.sendToPlayer(player.id, {
      type: 'welcome',
      playerId: player.id,
      roomId: room.roomId,
      mode: room.mode,
      mapId: room.mapId,
      team: player.team,
      unitType: player.unitType,
      loadoutId: player.loadoutId,
      state: buildStatePayload(room),
      killFeed: room.killFeed,
      shootdownLog: room.shootdownLog,
    });
    return;
  }

  if (msg.type === 'restart_match') {
    room.blueBaseHp = MAX_BASE_HP;
    room.redBaseHp = MAX_BASE_HP;
    room.runwayHp = createInitialRunwayHp(room.mapId);
    room.blueWarPoints = 0;
    room.redWarPoints = 0;
    room.survivalWave = room.mode === 'SURVIVAL' ? 1 : 0;
    room.survivalWaveTimer = 0;
    room.wingmanOrder = 'FOLLOW';
    room.wingmanTargetId = null;
    room.matchWinner = null;
    room.blueScore = 0;
    room.redScore = 0;
    room.projectiles = [];
    room.missiles = [];
    room.bombs = [];
    room.flares = [];
    room.chaff = [];
    room.killFeed = [];
    room.shootdownLog = [];
    seedFacilitiesAndSectors(room);
    seedRoomVehicles(room);
    reconcileRoomBots(room);

    let idx = 0;
    for (const p of room.players.values()) {
      p.alive = true;
      p.respawnTimer = 0;
      p.kills = 0;
      p.deaths = 0;
      p.score = 0;
      p.stealthLowAlt = false;
      p.groundedByRunway = false;
      if (p.isBot && room.botAssignmentMode === 'RANDOM') {
        const nextBotUnit = pickBotUnit(room, p.team, p.botSlotIndex);
        assignPlayerUnitLoadout(p, nextBotUnit, getDefaultBotLoadout(nextBotUnit, room.mode));
      } else {
        assignPlayerUnitLoadout(p, p.unitType, p.loadoutId);
      }
      if (p.unitType === 'AA_VEHICLE') {
        const aaPose = getAaSpawnPose(p.team, idx++, room.mapId);
        p.pos = aaPose.pos;
        p.heading = aaPose.heading;
        p.speed = 0;
        p.onGround = true;
        p.gearDown = false;
      } else {
        const pose = p.isBot
          ? getAirSpawnPose(p.team, p.unitType, idx++, room.runwayHp, room.mapId)
          : getRunwaySpawnPose(p.team, p.runwayIndex, idx++, room.runwayHp, room.mapId, p.unitType);
        p.pos = pose.pos;
        p.quat = pose.quat;
        p.vel = pose.vel;
        p.speed = p.isBot ? getUnitLoadoutSummary(p.unitType, p.loadoutId).cruiseSpeed : 0;
        p.onGround = !p.isBot;
        p.gearDown = !p.isBot;
      }
      if (!p.isBot) {
        transport.sendToPlayer(p.id, {
          type: 'welcome',
          playerId: p.id,
          roomId: room.roomId,
          mode: room.mode,
          mapId: room.mapId,
          team: p.team,
          unitType: p.unitType,
          loadoutId: p.loadoutId,
          state: buildStatePayload(room),
          killFeed: room.killFeed,
          shootdownLog: room.shootdownLog,
        });
      }
    }
    return;
  }

  if (msg.type === 'flight_update') {
    if (!player.alive || player.unitType === 'AA_VEHICLE') return;
    const reqOnGround = Boolean(msg.onGround);
    const reqPos = {
      x: clamp(Number(msg.pos?.x) || 0, -ARENA_RADIUS - 200, ARENA_RADIUS + 200),
      y: clamp(Number(msg.pos?.y) || 20, -30, MAX_ALTITUDE + 200),
      z: clamp(Number(msg.pos?.z) || 0, -ARENA_RADIUS - 200, ARENA_RADIUS + 200),
    };
    const flightSpec = getAircraftFlightSpecs(player.unitType);
    const rwInfo = isOverRunway(reqPos.x, reqPos.z, room.mapId);
    const rwDead = rwInfo.runwayId ? (room.runwayHp[rwInfo.runwayId] ?? 0) <= 0 : false;
    const allDead = pickIntactRunway(player.team, player.runwayIndex, room.runwayHp, room.mapId, player.unitType)
      .allDestroyed;
    const blockTakeoff =
      !flightSpec.vtolCapable && player.onGround && !reqOnGround && (rwDead || allDead);

    if (blockTakeoff) {
      player.onGround = true;
      player.speed = Math.min(12, Number(msg.speed) || 0);
      player.vel = { x: 0, y: 0, z: 0 };
      player.groundedByRunway = true;
      return;
    }

    player.pos = reqPos;
    player.quat = {
      x: Number(msg.quat?.x) || 0,
      y: Number(msg.quat?.y) || 0,
      z: Number(msg.quat?.z) || 0,
      w: Number(msg.quat?.w) ?? 1,
    };
    player.vel = {
      x: Number(msg.vel?.x) || 0,
      y: Number(msg.vel?.y) || 0,
      z: Number(msg.vel?.z) || 0,
    };
    player.speed = clamp(Number(msg.speed) || 0, 0, 560);
    player.throttle = clamp(Number(msg.throttle) || 0, 0, 1);
    player.afterburner = Boolean(msg.afterburner);
    player.onGround = reqOnGround;
    player.gearDown = Boolean(msg.gearDown);
    player.vtolHover = Boolean(msg.vtolHover) && flightSpec.vtolCapable;
    if (Number.isFinite(msg.wingSweep)) {
      player.wingSweep = clamp(Number(msg.wingSweep), 0, 1);
    }
    if (msg.flapsLevel === 0 || msg.flapsLevel === 1 || msg.flapsLevel === 2) {
      player.flapsLevel = msg.flapsLevel;
    }
    if (msg.airbrake !== undefined) player.airbrake = Boolean(msg.airbrake);
    if (msg.ecmActive !== undefined) player.ecmActive = Boolean(msg.ecmActive);
    if (msg.radarEmitting !== undefined) player.radarEmitting = Boolean(msg.radarEmitting);
    if (Number.isFinite(msg.gStamina)) player.gStamina = clamp(Number(msg.gStamina), 0, 100);
    if (Number.isFinite(msg.engineTemp)) player.engineTemp = clamp(Number(msg.engineTemp), 60, 1300);

    if (!player.refueling && Number.isFinite(msg.fuel)) {
      player.fuel = clamp(Number(msg.fuel), 0, player.maxFuel);
    }
    if (Number.isFinite(msg.gLoad)) {
      player.gLoad = clamp(Number(msg.gLoad), -5, 14);
    }
    player.pitchInput = clamp(Number(msg.pitchInput) || 0, -1, 1);
    player.rollInput = clamp(Number(msg.rollInput) || 0, -1, 1);
    player.yawInput = clamp(Number(msg.yawInput) || 0, -1, 1);
    player.lastUpdateAt = Date.now();
    return;
  }

  if (msg.type === 'aa_update') {
    if (!player.alive || player.unitType !== 'AA_VEHICLE') return;
    const x = clamp(Number(msg.pos?.x) || 0, -ARENA_RADIUS, ARENA_RADIUS);
    const z = clamp(Number(msg.pos?.z) || 0, -ARENA_RADIUS, ARENA_RADIUS);
    const y = Math.max(WATER_LEVEL + 0.5, terrainHeightAt(x, z, room.mapId));
    player.pos = { x, y, z };
    player.heading = Number(msg.heading) || 0;
    player.turretYaw = Number(msg.turretYaw) || 0;
    player.turretPitch = clamp(Number(msg.turretPitch) || 0.2, -0.05, 1.45);
    player.speed = clamp(Number(msg.speed) || 0, -25, 35);
    player.vel = {
      x: -Math.sin(player.heading) * player.speed,
      y: 0,
      z: -Math.cos(player.heading) * player.speed,
    };
    player.lastUpdateAt = Date.now();
    return;
  }

  if (msg.type === 'fire_cannon') {
    if (!player.alive || room.matchWinner) return;
    const dir = vecNorm(msg.dir);
    const preset = getEffectiveLoadoutPreset(player.unitType, player.loadoutId, player.customMod);
    const kind = getProjectileKindForWeapon(preset.cannonWeapon);
    const cStats = getCannonStats(preset.cannonWeapon);
    const muzzleVel = cStats.muzzleVelocity;
    room.projectiles.push({
      id: uid('prj'),
      ownerId: player.id,
      team: player.team,
      kind,
      pos: { ...msg.muzzlePos },
      vel: {
        x: dir.x * muzzleVel + player.vel.x * 0.25,
        y: dir.y * muzzleVel + player.vel.y * 0.25,
        z: dir.z * muzzleVel + player.vel.z * 0.25,
      },
      ttl: cStats.ttl,
    });
    return;
  }

  if (msg.type === 'fire_flak') {
    if (!player.alive || player.unitType !== 'AA_VEHICLE' || room.matchWinner) return;
    const dir = vecNorm(msg.dir);
    const preset = getEffectiveLoadoutPreset(player.unitType, player.loadoutId, player.customMod);
    const cStats = getCannonStats(preset.cannonWeapon);
    room.projectiles.push({
      id: uid('flk'),
      ownerId: player.id,
      team: player.team,
      kind: cStats.projectileKind,
      pos: { ...msg.muzzlePos },
      vel: { x: dir.x * cStats.muzzleVelocity, y: dir.y * cStats.muzzleVelocity, z: dir.z * cStats.muzzleVelocity },
      ttl: cStats.ttl,
    });
    return;
  }

  if (msg.type === 'fire_bomb') {
    const preset = getEffectiveLoadoutPreset(player.unitType, player.loadoutId, player.customMod);
    if (!player.alive || !preset.bombKind || player.bombs <= 0 || room.matchWinner) return;
    const bombKind: BombKind = preset.bombKind;
    const bStats = getBombStats(bombKind);
    const standoff = bStats.standoff;
    player.bombs -= 1;
    room.bombs.push({
      id: uid('bmb'),
      ownerId: player.id,
      team: player.team,
      kind: bombKind,
      pos: { ...msg.pos },
      vel: { ...msg.vel },
      quat: { ...msg.quat },
      speed: standoff ? Math.max(240, vecLen(msg.vel)) : 0,
      elapsed: 0,
      ttl: bStats.ttl,
      targetId: msg.targetId ?? null,
    });
    return;
  }

  if (msg.type === 'fire_missile') {
    if (!player.alive || room.matchWinner) return;
    const preset = getEffectiveLoadoutPreset(player.unitType, player.loadoutId, player.customMod);
    const seeker: MissileSeekerKind = msg.seeker === 'RADAR' ? 'RADAR' : 'IR';
    let fireKind: MissileKind = preset.irMissileKind;
    if (seeker === 'RADAR' && msg.kind !== 'SAM' && player.unitType !== 'AA_VEHICLE') {
      if (player.radarMissiles <= 0 || !preset.radarMissileKind) return;
      player.radarMissiles -= 1;
      fireKind = preset.radarMissileKind;
    } else {
      if (player.missiles <= 0) return;
      player.missiles -= 1;
      fireKind = preset.irMissileKind;
    }

    const forward = rotateVecByQuat({ x: 0, y: 0, z: -1 }, msg.quat);
    const bal = getMissileBallistics(fireKind, seeker);
    const startSpeed = Math.max(330, player.speed + bal.startBonus);

    room.missiles.push({
      id: uid('msl'),
      ownerId: player.id,
      team: player.team,
      kind: fireKind,
      seeker,
      targetId: msg.targetId,
      pos: { ...msg.launchPos },
      quat: { ...msg.quat },
      vel: { x: forward.x * startSpeed, y: forward.y * startSpeed, z: forward.z * startSpeed },
      speed: startSpeed,
      maxSpeed: bal.maxSpeed,
      maxTurnRate: bal.maxTurnRate,
      boostTime: bal.boostTime,
      damage: bal.damage,
      ttl: bal.maxTtl,
      maxTtl: bal.maxTtl,
    });

    if (msg.targetId) {
      const target = room.players.get(msg.targetId);
      if (target && !target.isBot) {
        transport.sendToPlayer(target.id, {
          type: 'lock_warning',
          targetId: target.id,
          attackerId: player.id,
          attackerPos: { ...player.pos },
          seeker,
          missileIncoming: true,
          warningKind: 'LAUNCH',
        });
      }
    }
    return;
  }

  if (msg.type === 'deploy_flare') {
    if (!player.alive || player.flares <= 0) return;
    player.flares -= 1;
    room.flares.push({ id: uid('flr'), ownerId: player.id, pos: { ...msg.pos }, vel: { ...msg.vel }, ttl: 3.5 });
    return;
  }

  if (msg.type === 'deploy_chaff') {
    if (!player.alive || player.chaff <= 0) return;
    player.chaff -= 1;
    room.chaff.push({ id: uid('chf'), ownerId: player.id, pos: { ...msg.pos }, vel: { ...msg.vel }, ttl: 4.5 });
    return;
  }

  if (msg.type === 'terrain_crash') {
    if (!player.alive) return;
    applyPlayerDamage(
      room,
      transport,
      player,
      null,
      player.callsign,
      player.team,
      999,
      'TERRAIN',
      { ...player.pos },
    );
  }
}

export function joinPlayerToRoom(
  room: RoomState,
  msg: Extract<ClientMessage, { type: 'join' }>,
  transport: RoomTransport,
): ServerPlayer {
  room.fillBots = msg.fillBots !== false;
  if (msg.botAssignmentMode) {
    room.botAssignmentMode = msg.botAssignmentMode === 'MANUAL' ? 'MANUAL' : 'RANDOM';
  }
  if (msg.aiDifficulty === 'RECRUIT' || msg.aiDifficulty === 'VETERAN' || msg.aiDifficulty === 'ACE') {
    room.aiDifficulty = msg.aiDifficulty;
  }
  if (msg.weather === 'CLEAR' || msg.weather === 'OVERCAST' || msg.weather === 'STORM') {
    room.weather = msg.weather;
  }
  if (msg.timeOfDay === 'DAY' || msg.timeOfDay === 'DAWN' || msg.timeOfDay === 'NIGHT') {
    room.timeOfDay = msg.timeOfDay;
  }
  if (msg.campaignTheater) {
    room.campaignTheater = {
      sortiesPlayed: Math.max(0, Number(msg.campaignTheater.sortiesPlayed) || 0),
      wins: Math.max(0, Number(msg.campaignTheater.wins) || 0),
      winStreak: Math.max(0, Number(msg.campaignTheater.winStreak) || 0),
      airSuperiorityBonus: clamp(Number(msg.campaignTheater.airSuperiorityBonus) || 0, 0, 0.25),
      logisticsBonus: clamp(Number(msg.campaignTheater.logisticsBonus) || 0, 0, 0.25),
      radarSuppression: clamp(Number(msg.campaignTheater.radarSuppression) || 0, 0, 0.25),
      lastOutcome:
        msg.campaignTheater.lastOutcome === 'WIN' || msg.campaignTheater.lastOutcome === 'LOSS'
          ? msg.campaignTheater.lastOutcome
          : null,
    };
  }
  if (Array.isArray(msg.botUnitsBlue) && msg.botUnitsBlue.length > 0) {
    room.botUnitsBlue = msg.botUnitsBlue.slice(0, 6).map((u) => normalizeFlyableUnitType(u));
  }
  if (Array.isArray(msg.botUnitsRed) && msg.botUnitsRed.length > 0) {
    room.botUnitsRed = msg.botUnitsRed.slice(0, 6).map((u) => normalizeFlyableUnitType(u));
  }

  const playersList = Array.from(room.players.values()).filter((p) => !p.isBot);
  const blueCount = playersList.filter((p) => p.team === 'BLUE').length;
  const redCount = playersList.filter((p) => p.team === 'RED').length;
  const assignedTeam: TeamId =
    room.mode === 'SURVIVAL' ? 'BLUE' : msg.team || (blueCount <= redCount ? 'BLUE' : 'RED');
  const unitType = normalizeUnitType(msg.unitType);
  const runwayIndex = Number.isFinite(msg.runwayIndex) ? Number(msg.runwayIndex) : 0;

  const callsign =
    (msg.callsign || 'FALCON-1')
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 14) || 'FALCON-1';

  const airPose = getRunwaySpawnPose(
    assignedTeam,
    runwayIndex,
    playersList.length,
    room.runwayHp,
    room.mapId,
    unitType,
  );
  const aaPose = getAaSpawnPose(assignedTeam, playersList.length, room.mapId);
  const summary = getUnitLoadoutSummary(unitType, msg.loadoutId);
  const flightSpec = getAircraftFlightSpecs(unitType);

  const player: ServerPlayer = {
    id: uid('ply'),
    callsign,
    team: assignedTeam,
    unitType,
    loadoutId: summary.loadoutId,
    aiRole: summary.aiRole,
    isBot: false,
    alive: true,
    onGround: true,
    gearDown: unitType !== 'AA_VEHICLE',
    vtolHover: false,
    wingSweep: 0,
    stealthLowAlt: false,
    refueling: false,
    awacsLinked: false,
    carrierArrested: false,
    groundedByRunway: unitType !== 'AA_VEHICLE' && airPose.allDestroyed && !flightSpec.vtolCapable,
    respawnTimer: 0,
    hp: summary.maxHp,
    maxHp: summary.maxHp,
    parts: createFullPartHealth(),
    fuel: summary.maxFuel,
    maxFuel: summary.maxFuel,
    gLoad: 1.0,
    gStamina: 100,
    engineTemp: 480,
    fuelLeaking: false,
    ecmActive: false,
    radarEmitting: true,
    flapsLevel: 0,
    airbrake: false,
    pos: unitType === 'AA_VEHICLE' ? aaPose.pos : airPose.pos,
    quat: airPose.quat,
    vel: { x: 0, y: 0, z: 0 },
    speed: 0,
    throttle: 0,
    afterburner: false,
    missiles: summary.maxMissiles,
    maxMissiles: summary.maxMissiles,
    radarMissiles: summary.maxRadarMissiles,
    maxRadarMissiles: summary.maxRadarMissiles,
    bombs: summary.maxBombs,
    maxBombs: summary.maxBombs,
    flares: summary.maxFlares,
    maxFlares: summary.maxFlares,
    chaff: summary.maxChaff,
    maxChaff: summary.maxChaff,
    kills: 0,
    deaths: 0,
    score: 0,
    pitchInput: 0,
    rollInput: 0,
    yawInput: 0,
    heading: aaPose.heading,
    turretYaw: 0,
    turretPitch: 0.2,
    runwayIndex,
    lastUpdateAt: Date.now(),
    serviceTimer: 0,
    aiFireCooldown: 0,
    aiMissileCooldown: 0,
    aiBombCooldown: 0,
    aiFlareCooldown: 0,
    aiChaffCooldown: 0,
    aiManeuverPhase: 0,
    aiState: 'CAP_PATROL',
    aiStateTimer: 0,
    aiOrbitDir: 1,
    aiCrankDir: 1,
    botSlotIndex: 0,
  };

  if (msg.customMod && msg.customMod.unitType === unitType) {
    assignPlayerUnitLoadout(player, unitType, msg.loadoutId, msg.customMod);
  }

  room.players.set(player.id, player);
  reconcileRoomBots(room);

  transport.sendToPlayer(player.id, {
    type: 'welcome',
    playerId: player.id,
    roomId: room.roomId,
    mode: room.mode,
    mapId: room.mapId,
    team: player.team,
    unitType: player.unitType,
    loadoutId: player.loadoutId,
    state: buildStatePayload(room),
    killFeed: room.killFeed,
    shootdownLog: room.shootdownLog,
  });

  return player;
}
