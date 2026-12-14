import {
  ARENA_RADIUS,
  BLUE_BASE_POS,
  BOMB_DRAG,
  BOMB_GRAVITY,
  FLYABLE_AIRCRAFT,
  LOW_ALT_STEALTH_AGL,
  MAX_ALTITUDE,
  MAX_BASE_HP,
  RED_BASE_POS,
  RUNWAYS,
  WATER_LEVEL,
  getAircraftFlightSpecs,
  getLoadoutPreset,
  isOverRunway,
  terrainHeightAt,
  type BombKind,
  type BombSnapshot,
  type BotAssignmentMode,
  type ChaffSnapshot,
  type ClientMessage,
  type FlareSnapshot,
  type GameMode,
  type KillFeedItem,
  type LoadoutId,
  type MissileKind,
  type MissileSeekerKind,
  type MissileSnapshot,
  type PlayerSnapshot,
  type ProjectileKind,
  type ProjectileSnapshot,
  type Quat,
  type RoomStatePayload,
  type RoomSummary,
  type RunwaySpec,
  type RunwayStatusSnapshot,
  type ServerMessage,
  type TeamId,
  type UnitType,
  type Vec3,
  type VehicleSnapshot,
  type WeaponName,
} from './protocol';

export type AiCombatState =
  | 'CAP_PATROL'
  | 'BVR_INTERCEPT'
  | 'BVR_CRANK'
  | 'BFM_ENGAGE'
  | 'GROUND_STRIKE'
  | 'DEFENSIVE_NOTCH'
  | 'DEFENSIVE_BREAK'
  | 'RTB_REFUEL';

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
}

export interface ServerVehicle extends VehicleSnapshot {
  homeX: number;
  homeZ: number;
  patrolPhase: number;
  aiFireCooldown: number;
  aiMissileCooldown: number;
  missileReloadTimer: number;
}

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
  scoreLimit: number;
  fillBots: boolean;
  botAssignmentMode: BotAssignmentMode;
  botUnitsBlue: UnitType[];
  botUnitsRed: UnitType[];
  blueScore: number;
  redScore: number;
  blueBaseHp: number;
  redBaseHp: number;
  maxBaseHp: number;
  runwayHp: Record<string, number>;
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
}

export interface PersistedRoomMeta {
  roomId: string;
  mode: GameMode;
  fillBots: boolean;
  botAssignmentMode: BotAssignmentMode;
  botUnitsBlue: UnitType[];
  botUnitsRed: UnitType[];
  blueScore: number;
  redScore: number;
  blueBaseHp: number;
  redBaseHp: number;
  runwayHp: Record<string, number>;
  matchWinner: TeamId | null;
  shootdownLog: KillFeedItem[];
}

const BOT_CALLSIGNS_RED = ['CRIMSON-1', 'BERKUT-2', 'FLANKER-3', 'FOXHOUND-4'];
const BOT_CALLSIGNS_BLUE = ['FALCON-2', 'EAGLE-3', 'VIPER-4', 'BORAMAE-5'];

export const DEFAULT_BLUE_BOTS: UnitType[] = ['F16', 'FA18', 'A10', 'KF21'];
export const DEFAULT_RED_BOTS: UnitType[] = ['SU27', 'MIG31', 'RAFALE', 'TYPHOON'];

let nextEntitySeq = 1;
function uid(prefix: string): string {
  return `${prefix}-${(nextEntitySeq++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function vecLen(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z);
}

function vecNorm(v: Vec3): Vec3 {
  const l = Math.hypot(v.x, v.y, v.z);
  if (l < 1e-6) return { x: 0, y: 0, z: -1 };
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}

function vecDot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function vecCross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function rotateVecByQuat(v: Vec3, q: Quat): Vec3 {
  const ix = q.w * v.x + q.y * v.z - q.z * v.y;
  const iy = q.w * v.y + q.z * v.x - q.x * v.z;
  const iz = q.w * v.z + q.x * v.y - q.y * v.x;
  const iw = -q.x * v.x - q.y * v.y - q.z * v.z;
  return {
    x: ix * q.w + iw * -q.x + iy * -q.z - iz * -q.y,
    y: iy * q.w + iw * -q.y + iz * -q.x - ix * -q.z,
    z: iz * q.w + iw * -q.z + ix * -q.y - iy * -q.x,
  };
}

function quatFromForwardAndUp(forward: Vec3, upHint: Vec3 = { x: 0, y: 1, z: 0 }): Quat {
  const zAxis = vecNorm({ x: -forward.x, y: -forward.y, z: -forward.z });
  let xAxis = vecCross(upHint, zAxis);
  if (vecLen(xAxis) < 1e-4) {
    xAxis = vecCross({ x: 1, y: 0, z: 0 }, zAxis);
  }
  xAxis = vecNorm(xAxis);
  const yAxis = vecCross(zAxis, xAxis);

  const m00 = xAxis.x, m01 = yAxis.x, m02 = zAxis.x;
  const m10 = xAxis.y, m11 = yAxis.y, m12 = zAxis.y;
  const m20 = xAxis.z, m21 = yAxis.z, m22 = zAxis.z;
  const trace = m00 + m11 + m22;
  let qw = 1, qx = 0, qy = 0, qz = 0;

  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1.0);
    qw = 0.25 / s;
    qx = (m21 - m12) * s;
    qy = (m02 - m20) * s;
    qz = (m10 - m01) * s;
  } else if (m00 > m11 && m00 > m22) {
    const s = 2.0 * Math.sqrt(1.0 + m00 - m11 - m22);
    qw = (m21 - m12) / s;
    qx = 0.25 * s;
    qy = (m01 + m10) / s;
    qz = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = 2.0 * Math.sqrt(1.0 + m11 - m00 - m22);
    qw = (m02 - m20) / s;
    qx = (m01 + m10) / s;
    qy = 0.25 * s;
    qz = (m12 + m21) / s;
  } else {
    const s = 2.0 * Math.sqrt(1.0 + m22 - m00 - m11);
    qw = (m10 - m01) / s;
    qx = (m02 + m20) / s;
    qy = (m12 + m21) / s;
    qz = 0.25 * s;
  }
  return { x: qx, y: qy, z: qz, w: qw };
}

function slerpQuat(a: Quat, b: Quat, t: number): Quat {
  let dot = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
  const b2 = { ...b };
  if (dot < 0) {
    dot = -dot;
    b2.x = -b2.x;
    b2.y = -b2.y;
    b2.z = -b2.z;
    b2.w = -b2.w;
  }
  if (dot > 0.9995) {
    const x = a.x + t * (b2.x - a.x);
    const y = a.y + t * (b2.y - a.y);
    const z = a.z + t * (b2.z - a.z);
    const w = a.w + t * (b2.w - a.w);
    const l = Math.hypot(x, y, z, w) || 1;
    return { x: x / l, y: y / l, z: z / l, w: w / l };
  }
  const theta0 = Math.acos(clamp(dot, -1, 1));
  const theta = theta0 * t;
  const sinTheta = Math.sin(theta);
  const sinTheta0 = Math.sin(theta0);
  const s0 = Math.cos(theta) - (dot * sinTheta) / sinTheta0;
  const s1 = sinTheta / sinTheta0;
  return {
    x: s0 * a.x + s1 * b2.x,
    y: s0 * a.y + s1 * b2.y,
    z: s0 * a.z + s1 * b2.z,
    w: s0 * a.w + s1 * b2.w,
  };
}

export function normalizeUnitType(u?: string): UnitType {
  if (
    u === 'AA_VEHICLE' ||
    u === 'A10' ||
    u === 'SU27' ||
    u === 'MIG31' ||
    u === 'B52' ||
    u === 'FA18' ||
    u === 'F15C' ||
    u === 'RAFALE' ||
    u === 'TYPHOON' ||
    u === 'KF21' ||
    u === 'F16'
  ) {
    return u;
  }
  return 'F16';
}

function normalizeFlyableUnitType(u?: string): UnitType {
  const n = normalizeUnitType(u);
  return n === 'AA_VEHICLE' ? 'F16' : n;
}

function getUnitSpec(unitType: UnitType, loadoutId?: string): {
  maxHp: number;
  maxFuel: number;
  loadoutId: LoadoutId;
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
    maxMissiles: preset.maxIrMissiles,
    maxRadarMissiles: preset.maxRadarMissiles,
    maxBombs: preset.maxBombs,
    maxFlares: preset.maxFlares,
    maxChaff: preset.maxChaff,
    cruiseSpeed: flightSpec.cruiseSpeed,
  };
}

export function pickIntactRunway(
  team: TeamId,
  preferredIndex = 0,
  runwayHp?: Record<string, number>,
): { runway: RunwaySpec; allDestroyed: boolean; fallbackUsed: boolean } {
  const teamRunways = RUNWAYS.filter((r) => r.team === team);
  const requested = teamRunways[Math.abs(preferredIndex) % teamRunways.length] || teamRunways[0] || RUNWAYS[0];
  if (!runwayHp) {
    return { runway: requested, allDestroyed: false, fallbackUsed: false };
  }
  if ((runwayHp[requested.id] ?? requested.maxHp) > 0) {
    return { runway: requested, allDestroyed: false, fallbackUsed: false };
  }
  const intact = teamRunways.find((rw) => (runwayHp[rw.id] ?? rw.maxHp) > 0);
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
): { pos: Vec3; quat: Quat; vel: Vec3; allDestroyed: boolean } {
  const { runway: rw, allDestroyed } = pickIntactRunway(team, runwayIndex, runwayHp);
  const laneX = rw.x + ((laneOffset % 3) - 1) * 14;
  if (team === 'BLUE') {
    const pos = { x: laneX, y: rw.y + 1.56, z: rw.z + rw.halfLen * 0.72 };
    const forward = { x: 0, y: 0, z: -1 };
    return { pos, quat: quatFromForwardAndUp(forward), vel: { x: 0, y: 0, z: 0 }, allDestroyed };
  }
  const pos = { x: laneX, y: rw.y + 1.56, z: rw.z - rw.halfLen * 0.72 };
  const forward = { x: 0, y: 0, z: 1 };
  return { pos, quat: quatFromForwardAndUp(forward), vel: { x: 0, y: 0, z: 0 }, allDestroyed };
}

export function getAirSpawnPose(
  team: TeamId,
  unitType: UnitType,
  indexOffset = 0,
  runwayHp?: Record<string, number>,
): { pos: Vec3; quat: Quat; vel: Vec3 } {
  const { runway } = pickIntactRunway(team, indexOffset, runwayHp);
  const spread = ((indexOffset % 5) - 2) * 580;
  const cruise = getUnitSpec(unitType).cruiseSpeed || 175;
  const alt =
    unitType === 'MIG31'
      ? 1450 + (indexOffset % 3) * 180
      : unitType === 'B52'
        ? 1050 + (indexOffset % 3) * 95
        : 640 + (indexOffset % 3) * 90;
  if (team === 'BLUE') {
    const pos = { x: clamp(runway.x + spread, -ARENA_RADIUS * 0.7, ARENA_RADIUS * 0.7), y: alt, z: runway.z - 800 };
    const forward = vecNorm({ x: -spread * 0.1, y: 0, z: -1 });
    return {
      pos,
      quat: quatFromForwardAndUp(forward),
      vel: { x: forward.x * cruise, y: forward.y * cruise, z: forward.z * cruise },
    };
  }
  const pos = { x: clamp(runway.x + spread, -ARENA_RADIUS * 0.7, ARENA_RADIUS * 0.7), y: alt, z: runway.z + 800 };
  const forward = vecNorm({ x: -spread * 0.1, y: 0, z: 1 });
  return {
    pos,
    quat: quatFromForwardAndUp(forward),
    vel: { x: forward.x * cruise, y: forward.y * cruise, z: forward.z * cruise },
  };
}

export function getAaSpawnPose(team: TeamId, indexOffset = 0): { pos: Vec3; heading: number } {
  const side = indexOffset % 2 === 0 ? -1 : 1;
  const teamRunways = RUNWAYS.filter((r) => r.team === team);
  const rw = teamRunways[indexOffset % teamRunways.length] || RUNWAYS[0];
  if (team === 'BLUE') {
    const x = rw.x + side * 145;
    const z = rw.z - 280 - Math.floor(indexOffset / 2) * 220;
    return { pos: { x, y: Math.max(WATER_LEVEL + 1, terrainHeightAt(x, z)), z }, heading: 0 };
  }
  const x = rw.x + side * 145;
  const z = rw.z + 280 + Math.floor(indexOffset / 2) * 220;
  return { pos: { x, y: Math.max(WATER_LEVEL + 1, terrainHeightAt(x, z)), z }, heading: Math.PI };
}

export function createInitialRunwayHp(): Record<string, number> {
  const map: Record<string, number> = {};
  for (const rw of RUNWAYS) {
    map[rw.id] = rw.maxHp;
  }
  return map;
}

export function seedRoomVehicles(room: RoomState): void {
  room.vehicles.clear();
  if (room.mode === 'AIR_COMBAT') return;

  const baseSpecs: Array<{ team: TeamId; x: number; z: number; callsign: string }> = [
    { team: 'BLUE', x: -165, z: 6250, callsign: 'GIRAFFE-B1' },
    { team: 'BLUE', x: 185, z: 5900, callsign: 'AEGIS-B2' },
    { team: 'RED', x: -165, z: -7050, callsign: 'SHILKA-R1' },
    { team: 'RED', x: 185, z: -6700, callsign: 'TUNGUSKA-R2' },
  ];

  const extraGroundSpecs: Array<{ team: TeamId; x: number; z: number; callsign: string }> = [
    { team: 'BLUE', x: -3420, z: 1860, callsign: 'ROLAND-B3' },
    { team: 'BLUE', x: -1100, z: 1100, callsign: 'CHUNMA-B4' },
    { team: 'RED', x: 3420, z: -2260, callsign: 'PANTSIR-R3' },
    { team: 'RED', x: 1100, z: -1350, callsign: 'TOR-R4' },
  ];

  const specs = room.mode === 'GROUND_BATTLE' ? [...baseSpecs, ...extraGroundSpecs] : baseSpecs;

  for (const s of specs) {
    const y = Math.max(WATER_LEVEL + 1, terrainHeightAt(s.x, s.z));
    const v: ServerVehicle = {
      id: uid('spaag'),
      team: s.team,
      controllerId: null,
      callsign: s.callsign,
      alive: true,
      respawnTimer: 0,
      hp: 150,
      maxHp: 150,
      pos: { x: s.x, y, z: s.z },
      heading: s.team === 'BLUE' ? 0 : Math.PI,
      turretYaw: 0,
      turretPitch: 0.25,
      speed: 0,
      missiles: 4,
      homeX: s.x,
      homeZ: s.z,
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
  requestedMode?: GameMode,
  botAssignmentMode: BotAssignmentMode = 'RANDOM',
  botUnitsBlue?: UnitType[],
  botUnitsRed?: UnitType[],
): RoomState {
  const normalized = roomId.trim().toUpperCase().slice(0, 16) || 'ALPHA-1';
  const mode: GameMode =
    requestedMode === 'GROUND_BATTLE' || requestedMode === 'AIR_COMBAT' || requestedMode === 'FULL_WARFARE'
      ? requestedMode
      : 'FULL_WARFARE';
  const scoreLimit = mode === 'AIR_COMBAT' ? 20 : mode === 'GROUND_BATTLE' ? 25 : 30;
  const room: RoomState = {
    roomId: normalized,
    mode,
    scoreLimit,
    fillBots,
    botAssignmentMode,
    botUnitsBlue: (botUnitsBlue && botUnitsBlue.length > 0 ? botUnitsBlue : DEFAULT_BLUE_BOTS)
      .slice(0, 4)
      .map((u) => normalizeFlyableUnitType(u)),
    botUnitsRed: (botUnitsRed && botUnitsRed.length > 0 ? botUnitsRed : DEFAULT_RED_BOTS)
      .slice(0, 4)
      .map((u) => normalizeFlyableUnitType(u)),
    blueScore: 0,
    redScore: 0,
    blueBaseHp: MAX_BASE_HP,
    redBaseHp: MAX_BASE_HP,
    maxBaseHp: MAX_BASE_HP,
    runwayHp: createInitialRunwayHp(),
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
  };
  seedRoomVehicles(room);
  return room;
}

export function serializePersistedRoomMeta(room: RoomState): PersistedRoomMeta {
  return {
    roomId: room.roomId,
    mode: room.mode,
    fillBots: room.fillBots,
    botAssignmentMode: room.botAssignmentMode,
    botUnitsBlue: room.botUnitsBlue,
    botUnitsRed: room.botUnitsRed,
    blueScore: room.blueScore,
    redScore: room.redScore,
    blueBaseHp: room.blueBaseHp,
    redBaseHp: room.redBaseHp,
    runwayHp: room.runwayHp,
    matchWinner: room.matchWinner,
    shootdownLog: room.shootdownLog.slice(0, 40),
  };
}

export function restoreRoomFromMeta(meta: PersistedRoomMeta): RoomState {
  const room = createRoomState(
    meta.roomId,
    meta.fillBots,
    meta.mode,
    meta.botAssignmentMode,
    meta.botUnitsBlue,
    meta.botUnitsRed,
  );
  room.blueScore = meta.blueScore ?? 0;
  room.redScore = meta.redScore ?? 0;
  room.blueBaseHp = meta.blueBaseHp ?? MAX_BASE_HP;
  room.redBaseHp = meta.redBaseHp ?? MAX_BASE_HP;
  if (meta.runwayHp) {
    room.runwayHp = { ...createInitialRunwayHp(), ...meta.runwayHp };
  }
  room.matchWinner = meta.matchWinner ?? null;
  room.shootdownLog = Array.isArray(meta.shootdownLog) ? meta.shootdownLog : [];
  return room;
}

function getDefaultBotLoadout(unitType: UnitType, mode: GameMode): LoadoutId | undefined {
  switch (unitType) {
    case 'A10':
      return 'A10_CAS';
    case 'B52':
      return mode === 'GROUND_BATTLE' ? 'B52_PRECISION' : 'B52_CARPET';
    case 'MIG31':
      return 'MIG31_INTERCEPT';
    case 'F16':
      return mode === 'GROUND_BATTLE' ? 'F16_STRIKE' : 'F16_CAP';
    case 'FA18':
      return mode === 'GROUND_BATTLE' ? 'FA18_STRIKE' : 'FA18_BVR';
    case 'F15C':
      return 'F15C_BVR';
    case 'RAFALE':
      return mode === 'GROUND_BATTLE' ? 'RAFALE_OMNI' : 'RAFALE_BVR';
    case 'TYPHOON':
      return mode === 'GROUND_BATTLE' ? 'TYPHOON_SWING' : 'TYPHOON_BVR';
    case 'KF21':
      return mode === 'GROUND_BATTLE' ? 'KF21_STRIKE' : 'KF21_CAP';
    default:
      return undefined;
  }
}

export function pickBotUnit(room: RoomState, team: TeamId, slotIdx: number): UnitType {
  if (room.botAssignmentMode === 'MANUAL') {
    const manualList = team === 'BLUE' ? room.botUnitsBlue : room.botUnitsRed;
    if (manualList.length > 0) {
      return normalizeFlyableUnitType(manualList[slotIdx % manualList.length]);
    }
  }

  let pool: UnitType[];
  if (room.mode === 'AIR_COMBAT') {
    pool = ['F16', 'FA18', 'F15C', 'RAFALE', 'TYPHOON', 'KF21', 'SU27', 'MIG31'];
  } else if (room.mode === 'GROUND_BATTLE') {
    pool = ['A10', 'B52', 'F16', 'FA18', 'RAFALE', 'TYPHOON', 'KF21', 'SU27'];
  } else {
    pool = FLYABLE_AIRCRAFT;
  }
  return pool[Math.floor(Math.random() * pool.length)] || 'F16';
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

  const targetTotalPerTeam = room.mode === 'AIR_COMBAT' ? 4 : 3;
  const bluePlayers = Array.from(room.players.values()).filter((p) => p.team === 'BLUE');
  const redPlayers = Array.from(room.players.values()).filter((p) => p.team === 'RED');

  let blueBotsNeeded = Math.max(0, targetTotalPerTeam - bluePlayers.length);
  let redBotsNeeded = Math.max(0, targetTotalPerTeam - redPlayers.length);

  if (bluePlayers.length > targetTotalPerTeam) {
    const bots = bluePlayers.filter((p) => p.isBot);
    for (let i = 0; i < Math.min(bots.length, bluePlayers.length - targetTotalPerTeam); i++) {
      room.players.delete(bots[i].id);
    }
  }
  if (redPlayers.length > targetTotalPerTeam) {
    const bots = redPlayers.filter((p) => p.isBot);
    for (let i = 0; i < Math.min(bots.length, redPlayers.length - targetTotalPerTeam); i++) {
      room.players.delete(bots[i].id);
    }
  }

  const spawnBot = (team: TeamId, slotIdx: number) => {
    const names = team === 'RED' ? BOT_CALLSIGNS_RED : BOT_CALLSIGNS_BLUE;
    const used = new Set(Array.from(room.players.values()).map((p) => p.callsign));
    const callsign = names.find((n) => !used.has(n)) || `${team}-AI-${slotIdx + 1}`;
    const unitType = pickBotUnit(room, team, slotIdx);
    const botLoadout = getDefaultBotLoadout(unitType, room.mode);
    const spec = getUnitSpec(unitType, botLoadout);
    const rwCheck = pickIntactRunway(team, slotIdx, room.runwayHp);
    const pose = getAirSpawnPose(team, unitType, slotIdx + 1, room.runwayHp);
    const canLaunch = !rwCheck.allDestroyed;

    const bot: ServerPlayer = {
      id: uid('bot'),
      callsign,
      team,
      unitType,
      loadoutId: spec.loadoutId,
      isBot: true,
      alive: canLaunch,
      onGround: false,
      gearDown: false,
      stealthLowAlt: false,
      refueling: false,
      groundedByRunway: !canLaunch,
      respawnTimer: canLaunch ? 0 : 2.5,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      fuel: spec.maxFuel,
      maxFuel: spec.maxFuel,
      gLoad: 1.0,
      pos: pose.pos,
      quat: pose.quat,
      vel: pose.vel,
      speed: spec.cruiseSpeed,
      throttle: 0.78,
      afterburner: false,
      missiles: spec.maxMissiles,
      maxMissiles: spec.maxMissiles,
      radarMissiles: spec.maxRadarMissiles,
      maxRadarMissiles: spec.maxRadarMissiles,
      bombs: spec.maxBombs,
      maxBombs: spec.maxBombs,
      flares: spec.maxFlares,
      maxFlares: spec.maxFlares,
      chaff: spec.maxChaff,
      maxChaff: spec.maxChaff,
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
    room.players.set(bot.id, bot);
  };

  let blueIdx = bluePlayers.filter((p) => p.isBot).length;
  while (blueBotsNeeded > 0) {
    spawnBot('BLUE', blueIdx++);
    blueBotsNeeded--;
  }
  let redIdx = redPlayers.filter((p) => p.isBot).length;
  while (redBotsNeeded > 0) {
    spawnBot('RED', redIdx++);
    redBotsNeeded--;
  }
}

function serializePlayer(p: ServerPlayer): PlayerSnapshot {
  return {
    id: p.id,
    callsign: p.callsign,
    team: p.team,
    unitType: p.unitType,
    loadoutId: p.loadoutId,
    isBot: p.isBot,
    alive: p.alive,
    onGround: p.onGround,
    gearDown: p.gearDown,
    stealthLowAlt: p.stealthLowAlt,
    refueling: p.refueling,
    groundedByRunway: p.groundedByRunway,
    respawnTimer: p.respawnTimer,
    hp: p.hp,
    maxHp: p.maxHp,
    fuel: p.fuel,
    maxFuel: p.maxFuel,
    gLoad: p.gLoad,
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
  };
}

function serializeVehicle(v: ServerVehicle): VehicleSnapshot {
  return {
    id: v.id,
    team: v.team,
    controllerId: v.controllerId,
    callsign: v.callsign,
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
  return RUNWAYS.map((rw) => {
    const hp = clamp(room.runwayHp[rw.id] ?? rw.maxHp, 0, rw.maxHp);
    return {
      id: rw.id,
      team: rw.team,
      labelKo: rw.labelKo,
      isMain: rw.isMain,
      hp,
      maxHp: rw.maxHp,
      destructionPct: Math.round(((rw.maxHp - hp) / rw.maxHp) * 100),
    };
  });
}

export function buildStatePayload(room: RoomState): RoomStatePayload {
  return {
    roomId: room.roomId,
    mode: room.mode,
    botAssignmentMode: room.botAssignmentMode,
    scoreLimit: room.scoreLimit,
    serverTime: Date.now(),
    blueScore: room.blueScore,
    redScore: room.redScore,
    blueBaseHp: room.blueBaseHp,
    redBaseHp: room.redBaseHp,
    maxBaseHp: room.maxBaseHp,
    runways: serializeRunways(room),
    matchWinner: room.matchWinner,
    players: Array.from(room.players.values()).map(serializePlayer),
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
    flares: room.flares.map(({ id, ownerId, pos, vel }) => ({
      id,
      ownerId,
      pos,
      vel,
    })),
    chaff: room.chaff.map(({ id, ownerId, pos, vel }) => ({
      id,
      ownerId,
      pos,
      vel,
    })),
  };
}

export function getRoomSummary(room: RoomState): RoomSummary {
  const players = Array.from(room.players.values());
  const humans = players.filter((p) => !p.isBot).length;
  const bots = players.filter((p) => p.isBot).length;
  return {
    roomId: room.roomId,
    mode: room.mode,
    humans,
    bots,
    blueScore: room.blueScore,
    redScore: room.redScore,
    botAssignmentMode: room.botAssignmentMode,
  };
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
  victim.hp = Math.max(0, victim.hp - damage);

  if (attackerId && weapon !== 'TERRAIN') {
    transport.broadcast({
      type: 'hit',
      attackerId,
      victimId: victim.id,
      damage,
      weapon: weapon as Exclude<WeaponName, 'TERRAIN'>,
      pos: hitPos,
    });
  }

  if (victim.hp <= 0) {
    victim.alive = false;
    victim.respawnTimer = 3.5;
    victim.deaths += 1;

    const attackerPlayer = attackerId ? room.players.get(attackerId) : null;
    if (attackerPlayer && attackerPlayer.id !== victim.id) {
      attackerPlayer.kills += 1;
      attackerPlayer.score +=
        weapon === 'CANNON' || weapon === 'GAU-8' || weapon === 'FLAK_35MM' || weapon === 'BK-27' || weapon === 'GIAT-30'
          ? 120
          : 150;
      if (attackerPlayer.team === 'BLUE') room.blueScore += 1;
      else room.redScore += 1;
    } else if (attackerId && attackerTeam !== victim.team) {
      if (attackerTeam === 'BLUE') room.blueScore += 1;
      else room.redScore += 1;
    } else {
      if (victim.team === 'BLUE') room.redScore += 1;
      else room.blueScore += 1;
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
    transport.broadcast({
      type: 'kill',
      event: killEvent,
    });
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

    transport.broadcast({
      type: 'explosion',
      pos: vehicle.pos,
      scale: 2.2,
    });
    transport.broadcast({
      type: 'kill',
      event: killEvent,
    });
    checkScoreVictory(room, transport, killEvent.killerCallsign);
  }
}

function applyRunwayAndBaseDamage(
  room: RoomState,
  transport: RoomTransport,
  targetTeam: TeamId,
  attacker: ServerPlayer | null,
  damage: number,
  weapon: Exclude<WeaponName, 'TERRAIN'>,
  hitPos: Vec3,
  runwayId?: string,
  hitMainBunker = false,
): void {
  if (room.matchWinner) return;

  if (runwayId && room.runwayHp[runwayId] !== undefined) {
    const prevRwHp = room.runwayHp[runwayId];
    room.runwayHp[runwayId] = Math.max(0, prevRwHp - Math.round(damage * 1.25));
    const rw = RUNWAYS.find((r) => r.id === runwayId);

    if (prevRwHp > 0 && room.runwayHp[runwayId] <= 0 && rw) {
      if (attacker) attacker.score += 240;
      const rwKill: KillFeedItem = {
        id: uid('rwy'),
        killerId: attacker ? attacker.id : targetTeam === 'RED' ? 'BLUE' : 'RED',
        killerCallsign: attacker?.callsign || (targetTeam === 'RED' ? 'BLUE STRIKE' : 'RED STRIKE'),
        killerTeam: targetTeam === 'RED' ? 'BLUE' : 'RED',
        killerUnitType: attacker?.unitType,
        victimId: rw.id,
        victimCallsign: `${rw.labelKo} (이륙 차단)`,
        victimTeam: targetTeam,
        weapon,
        timestamp: Date.now(),
      };
      room.killFeed = [rwKill, ...room.killFeed].slice(0, 8);
      transport.broadcast({ type: 'kill', event: rwKill });
      transport.broadcast({
        type: 'explosion',
        pos: { x: rw.x, y: rw.y + 8, z: rw.z },
        scale: 5.0,
      });
    }
  }

  // Damage main command bunker & hangar complex when struck directly
  if (hitMainBunker) {
    if (targetTeam === 'BLUE') {
      room.blueBaseHp = Math.max(0, room.blueBaseHp - damage);
    } else {
      room.redBaseHp = Math.max(0, room.redBaseHp - damage);
    }
  }

  if (attacker) {
    attacker.score += Math.round(damage * 0.6);
    transport.broadcast({
      type: 'hit',
      attackerId: attacker.id,
      victimId: hitMainBunker ? (targetTeam === 'RED' ? 'RED_BASE' : 'BLUE_BASE') : runwayId || 'RUNWAY',
      damage,
      weapon,
      pos: hitPos,
    });
  }

  const remaining = targetTeam === 'BLUE' ? room.blueBaseHp : room.redBaseHp;
  if (remaining <= 0) {
    const winner: TeamId = targetTeam === 'RED' ? 'BLUE' : 'RED';
    room.matchWinner = winner;
    if (winner === 'BLUE') room.blueScore += 5;
    else room.redScore += 5;

    const basePos = targetTeam === 'RED' ? RED_BASE_POS : BLUE_BASE_POS;
    const killerCallsign = attacker?.callsign || `${winner} STRIKE`;
    if (attacker) attacker.score += 500;

    const killEvent: KillFeedItem = {
      id: uid('kill'),
      killerId: attacker ? attacker.id : winner,
      killerCallsign,
      killerTeam: winner,
      killerUnitType: attacker?.unitType,
      victimId: targetTeam === 'RED' ? 'RED_BASE' : 'BLUE_BASE',
      victimCallsign: targetTeam === 'RED' ? '레드 본기지 사령부' : '블루 본기지 사령부',
      victimTeam: targetTeam,
      weapon,
      timestamp: Date.now(),
    };
    room.killFeed = [killEvent, ...room.killFeed].slice(0, 8);
    room.shootdownLog = [killEvent, ...room.shootdownLog].slice(0, 40);

    transport.broadcast({
      type: 'explosion',
      pos: { x: basePos.x + 25, y: basePos.y + 12, z: basePos.z },
      scale: 6.5,
    });
    transport.broadcast({ type: 'kill', event: killEvent });
    transport.broadcast({
      type: 'match_over',
      winner,
      killerCallsign,
      reason: 'BASE_DESTROYED',
    });
  }
}

function getCannonKindForUnit(unitType: UnitType): Exclude<ProjectileKind, 'FLAK'> {
  switch (unitType) {
    case 'A10':
      return 'GAU8';
    case 'SU27':
      return 'GSH30';
    case 'MIG31':
      return 'GSH23';
    case 'TYPHOON':
      return 'BK27';
    case 'RAFALE':
      return 'GIAT30';
    default:
      return 'CANNON';
  }
}

function getCannonWeaponName(kind: ProjectileKind): Exclude<WeaponName, 'TERRAIN'> {
  switch (kind) {
    case 'FLAK':
      return 'FLAK_35MM';
    case 'GAU8':
      return 'GAU-8';
    case 'GSH30':
      return 'GSH-30-1';
    case 'GSH23':
      return 'GSH-6-23';
    case 'BK27':
      return 'BK-27';
    case 'GIAT30':
      return 'GIAT-30';
    case 'CANNON':
    default:
      return 'CANNON';
  }
}

function updateAiPilot(room: RoomState, transport: RoomTransport, bot: ServerPlayer, dt: number): void {
  bot.aiManeuverPhase += dt;
  bot.aiFireCooldown -= dt;
  bot.aiMissileCooldown -= dt;
  bot.aiBombCooldown -= dt;
  bot.aiFlareCooldown -= dt;
  bot.aiChaffCooldown -= dt;
  bot.aiStateTimer = Math.max(0, bot.aiStateTimer - dt);

  const flightSpec = getAircraftFlightSpecs(bot.unitType);
  const preset = getLoadoutPreset(bot.unitType, bot.loadoutId);
  const groundH = Math.max(WATER_LEVEL, terrainHeightAt(bot.pos.x, bot.pos.z));
  const agl = bot.pos.y - groundH;
  bot.stealthLowAlt = !bot.onGround && agl <= LOW_ALT_STEALTH_AGL;

  const burnRate = bot.afterburner
    ? flightSpec.abFuelBurnPerSec
    : flightSpec.milFuelBurnPerSec * Math.max(0.25, bot.throttle);
  if (!bot.onGround) {
    bot.fuel = Math.max(0, bot.fuel - burnRate * dt);
  }

  const rwChoice = pickIntactRunway(bot.team, bot.runwayIndex, room.runwayHp);
  const friendlyRw = rwChoice.runway;
  if (bot.onGround) {
    // Grounded bots can only refuel & take off if an intact runway exists!
    const rwAlive = !rwChoice.allDestroyed && (room.runwayHp[friendlyRw.id] ?? 0) > 0;
    bot.refueling = rwAlive;
    bot.groundedByRunway = rwChoice.allDestroyed;
    bot.speed = 0;
    bot.throttle = 0;
    bot.afterburner = false;
    bot.gearDown = true;
    if (rwAlive) {
      bot.fuel = Math.min(bot.maxFuel, bot.fuel + bot.maxFuel * 0.28 * dt);
      bot.hp = Math.min(bot.maxHp, bot.hp + 24 * dt);
      bot.missiles = bot.maxMissiles;
      bot.radarMissiles = bot.maxRadarMissiles;
      bot.bombs = bot.maxBombs;
      bot.flares = bot.maxFlares;
      bot.chaff = bot.maxChaff;
      if (bot.fuel >= bot.maxFuel * 0.96 && bot.hp >= bot.maxHp * 0.95) {
        bot.onGround = false;
        bot.refueling = false;
        bot.gearDown = false;
        bot.pos.y = friendlyRw.y + 85;
        bot.speed = flightSpec.cruiseSpeed;
        bot.aiState = 'CAP_PATROL';
      }
    }
    return;
  }
  bot.refueling = false;
  bot.groundedByRunway = false;

  let incoming: ServerMissile | null = null;
  let incomingDist = 2600;
  for (const m of room.missiles) {
    if (m.targetId !== bot.id || m.team === bot.team) continue;
    const d = Math.hypot(m.pos.x - bot.pos.x, m.pos.y - bot.pos.y, m.pos.z - bot.pos.z);
    if (d < incomingDist) {
      incomingDist = d;
      incoming = m;
    }
  }

  let airTarget: ServerPlayer | null = null;
  let airDist = Infinity;
  for (const other of room.players.values()) {
    if (!other.alive || other.team === bot.team || other.unitType === 'AA_VEHICLE') continue;
    const d = Math.hypot(other.pos.x - bot.pos.x, other.pos.y - bot.pos.y, other.pos.z - bot.pos.z);
    if (other.stealthLowAlt && d > 950) continue;
    if (d < airDist) {
      airDist = d;
      airTarget = other;
    }
  }

  let groundVehicleTarget: ServerVehicle | null = null;
  let groundVehDist = Infinity;
  if (room.mode !== 'AIR_COMBAT') {
    for (const veh of room.vehicles.values()) {
      if (!veh.alive || veh.team === bot.team) continue;
      const d = Math.hypot(veh.pos.x - bot.pos.x, veh.pos.y - bot.pos.y, veh.pos.z - bot.pos.z);
      if (d < groundVehDist) {
        groundVehDist = d;
        groundVehicleTarget = veh;
      }
    }
  }

  const fuelRatio = bot.fuel / Math.max(1, bot.maxFuel);
  const canStrike =
    room.mode !== 'AIR_COMBAT' &&
    (bot.unitType === 'A10' || bot.unitType === 'B52' || (preset.bombKind !== null && bot.bombs > 0));
  const enemyMainPos = bot.team === 'BLUE' ? RED_BASE_POS : BLUE_BASE_POS;

  if (incoming) {
    if (incoming.seeker === 'RADAR') {
      bot.aiState = 'DEFENSIVE_NOTCH';
      if (incomingDist < 1500 && bot.chaff > 0 && bot.aiChaffCooldown <= 0) {
        bot.chaff -= 1;
        bot.aiChaffCooldown = 2.4;
        const back = rotateVecByQuat({ x: 0, y: -0.2, z: 1 }, bot.quat);
        room.chaff.push({
          id: uid('chf'),
          ownerId: bot.id,
          pos: { ...bot.pos },
          vel: {
            x: bot.vel.x * 0.35 + back.x * 38,
            y: bot.vel.y * 0.35 - 8,
            z: bot.vel.z * 0.35 + back.z * 38,
          },
          ttl: 4.5,
        });
      }
    } else {
      bot.aiState = 'DEFENSIVE_BREAK';
      if (incomingDist < 1100 && bot.flares > 0 && bot.aiFlareCooldown <= 0) {
        bot.flares -= 1;
        bot.aiFlareCooldown = 2.1;
        const back = rotateVecByQuat({ x: 0, y: -0.35, z: 1 }, bot.quat);
        room.flares.push({
          id: uid('flr'),
          ownerId: bot.id,
          pos: { ...bot.pos },
          vel: {
            x: bot.vel.x * 0.45 + back.x * 46,
            y: bot.vel.y * 0.45 - 24,
            z: bot.vel.z * 0.45 + back.z * 46,
          },
          ttl: 3.4,
        });
      }
    }
  } else if (
    !rwChoice.allDestroyed &&
    (fuelRatio < 0.18 || (bot.missiles === 0 && bot.radarMissiles === 0 && bot.bombs === 0 && bot.unitType !== 'A10'))
  ) {
    bot.aiState = 'RTB_REFUEL';
  } else if (canStrike && (!airTarget || airDist > 2600 || bot.unitType === 'A10' || bot.unitType === 'B52')) {
    bot.aiState = 'GROUND_STRIKE';
  } else if (airTarget) {
    if (bot.aiState === 'BVR_CRANK' && bot.aiStateTimer > 0 && airDist > 1800) {
      bot.aiState = 'BVR_CRANK';
    } else if (airDist > 2200 && bot.radarMissiles > 0 && preset.radarMissileKind) {
      bot.aiState = 'BVR_INTERCEPT';
    } else {
      bot.aiState = 'BFM_ENGAGE';
    }
  } else {
    bot.aiState = 'CAP_PATROL';
  }

  const currentForward = vecNorm(rotateVecByQuat({ x: 0, y: 0, z: -1 }, bot.quat));
  const distFromCenter = Math.hypot(bot.pos.x, bot.pos.z);
  let desiredDir: Vec3 = currentForward;
  let wantAfterburner = false;
  let wantThrottle = 0.78;
  let forceRollBias = 0;

  if (agl < 150 && bot.aiState !== 'RTB_REFUEL') {
    const horiz = vecNorm({ x: currentForward.x, y: 0, z: currentForward.z });
    desiredDir = vecNorm({ x: horiz.x, y: 0.72, z: horiz.z });
    wantAfterburner = true;
    wantThrottle = 1.0;
  } else if (distFromCenter > ARENA_RADIUS * 0.84) {
    desiredDir = vecNorm({
      x: -bot.pos.x,
      y: clamp(980 - bot.pos.y, -280, 280),
      z: -bot.pos.z,
    });
    wantAfterburner = false;
    wantThrottle = 0.82;
  } else if (bot.aiState === 'RTB_REFUEL') {
    const toRw = {
      x: friendlyRw.x - bot.pos.x,
      y: friendlyRw.y + 40 - bot.pos.y,
      z: friendlyRw.z - bot.pos.z,
    };
    const dRw = Math.hypot(toRw.x, toRw.z);
    if (dRw < 320 && agl < 115 && !rwChoice.allDestroyed) {
      bot.onGround = true;
      bot.gearDown = true;
      bot.pos = { x: friendlyRw.x, y: friendlyRw.y + 1.56, z: friendlyRw.z };
      bot.speed = 0;
      return;
    }
    bot.gearDown = dRw < 1150;
    const glideAlt = clamp(friendlyRw.y + Math.min(540, dRw * 0.14), friendlyRw.y + 18, 950);
    desiredDir = vecNorm({
      x: toRw.x,
      y: clamp(glideAlt - bot.pos.y, -180, 180),
      z: toRw.z,
    });
    wantThrottle = dRw < 1400 ? 0.45 : 0.72;
    wantAfterburner = false;
  } else if (bot.aiState === 'DEFENSIVE_NOTCH' && incoming) {
    const toMsl = vecNorm({
      x: incoming.pos.x - bot.pos.x,
      y: 0,
      z: incoming.pos.z - bot.pos.z,
    });
    const beam = { x: -toMsl.z * bot.aiOrbitDir, y: 0, z: toMsl.x * bot.aiOrbitDir };
    const targetAlt = Math.max(groundH + 78, Math.min(bot.pos.y, groundH + 150));
    desiredDir = vecNorm({
      x: beam.x,
      y: clamp((targetAlt - bot.pos.y) * 0.008, -0.38, 0.28),
      z: beam.z,
    });
    wantAfterburner = true;
    wantThrottle = 1.0;
    forceRollBias = bot.aiOrbitDir * 0.7;
  } else if (bot.aiState === 'DEFENSIVE_BREAK' && incoming) {
    const toMsl = vecNorm({
      x: incoming.pos.x - bot.pos.x,
      y: incoming.pos.y - bot.pos.y,
      z: incoming.pos.z - bot.pos.z,
    });
    const perp = vecNorm({
      x: -toMsl.z * bot.aiOrbitDir + Math.cos(bot.aiManeuverPhase * 4.5) * 0.35,
      y: 0.18 + Math.sin(bot.aiManeuverPhase * 5.2) * 0.38,
      z: toMsl.x * bot.aiOrbitDir + Math.sin(bot.aiManeuverPhase * 4.5) * 0.35,
    });
    desiredDir = perp;
    wantAfterburner = false;
    wantThrottle = 0.48;
    forceRollBias = Math.sin(bot.aiManeuverPhase * 5.5) * 0.9;
  } else if (bot.aiState === 'GROUND_STRIKE') {
    const strikePt: Vec3 = groundVehicleTarget
      ? { x: groundVehicleTarget.pos.x, y: groundVehicleTarget.pos.y + 2, z: groundVehicleTarget.pos.z }
      : { x: enemyMainPos.x, y: enemyMainPos.y + 8, z: enemyMainPos.z };
    const horizDist = Math.hypot(strikePt.x - bot.pos.x, strikePt.z - bot.pos.z);

    if (bot.unitType === 'B52') {
      const cruiseAlt = Math.max(groundH + 840, strikePt.y + 860);
      if (bot.aiBombCooldown > 3.5 || horizDist < 280) {
        const away = vecNorm({ x: bot.pos.x - strikePt.x, y: 0, z: bot.pos.z - strikePt.z });
        desiredDir = vecNorm({
          x: away.x + Math.cos(bot.aiManeuverPhase) * 0.35,
          y: clamp((cruiseAlt - bot.pos.y) * 0.008, -0.22, 0.32),
          z: away.z + Math.sin(bot.aiManeuverPhase) * 0.35,
        });
        wantAfterburner = false;
        wantThrottle = 0.85;
      } else {
        desiredDir = vecNorm({
          x: strikePt.x - bot.pos.x,
          y: clamp((cruiseAlt - bot.pos.y) * 0.008, -0.2, 0.25),
          z: strikePt.z - bot.pos.z,
        });
        wantAfterburner = false;
        wantThrottle = 0.82;
      }
    } else if (bot.aiBombCooldown > 3.5 || horizDist < 280) {
      const away = vecNorm({ x: bot.pos.x - strikePt.x, y: 0, z: bot.pos.z - strikePt.z });
      desiredDir = vecNorm({
        x: away.x + Math.cos(bot.aiManeuverPhase) * 0.35,
        y: clamp((groundH + 420 - bot.pos.y) * 0.008, -0.2, 0.42),
        z: away.z + Math.sin(bot.aiManeuverPhase) * 0.35,
      });
      wantAfterburner = bot.unitType !== 'A10';
      wantThrottle = 0.85;
    } else if (horizDist > 1650) {
      const cruiseAlt = Math.max(groundH + 300, strikePt.y + 320);
      desiredDir = vecNorm({
        x: strikePt.x - bot.pos.x,
        y: clamp((cruiseAlt - bot.pos.y) * 0.006, -0.25, 0.3),
        z: strikePt.z - bot.pos.z,
      });
      wantThrottle = 0.84;
    } else {
      const runAlt = horizDist > 920 ? strikePt.y + 420 : strikePt.y + 100;
      desiredDir = vecNorm({
        x: strikePt.x - bot.pos.x,
        y: clamp((runAlt - bot.pos.y) * 0.008, -0.46, 0.32),
        z: strikePt.z - bot.pos.z,
      });
      wantThrottle = 0.72;
    }
  } else if (bot.aiState === 'BVR_INTERCEPT' && airTarget) {
    const preferredAlt = bot.unitType === 'MIG31' ? 1850 : 1150;
    const altBias = clamp((Math.max(preferredAlt, airTarget.pos.y + 180) - bot.pos.y) * 0.005, -0.3, 0.45);
    const toTarget = vecNorm({
      x: airTarget.pos.x + airTarget.vel.x * 1.1 - bot.pos.x,
      y: airTarget.pos.y - bot.pos.y,
      z: airTarget.pos.z + airTarget.vel.z * 1.1 - bot.pos.z,
    });
    desiredDir = vecNorm({ x: toTarget.x, y: clamp(toTarget.y + altBias * 0.4, -0.45, 0.5), z: toTarget.z });
    wantAfterburner = airDist > 3400 && fuelRatio > 0.35;
    wantThrottle = wantAfterburner ? 1.0 : 0.86;
  } else if (bot.aiState === 'BVR_CRANK' && airTarget) {
    const toT = vecNorm({
      x: airTarget.pos.x - bot.pos.x,
      y: clamp(airTarget.pos.y - bot.pos.y, -220, 220),
      z: airTarget.pos.z - bot.pos.z,
    });
    const angle = 0.66 * bot.aiCrankDir;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    desiredDir = vecNorm({
      x: toT.x * cosA - toT.z * sinA,
      y: toT.y * 0.5,
      z: toT.x * sinA + toT.z * cosA,
    });
    wantAfterburner = false;
    wantThrottle = 0.78;
  } else if (bot.aiState === 'BFM_ENGAGE' && airTarget) {
    const rel = {
      x: airTarget.pos.x - bot.pos.x,
      y: airTarget.pos.y - bot.pos.y,
      z: airTarget.pos.z - bot.pos.z,
    };
    const relNorm = vecNorm(rel);
    const myAspect = vecDot(currentForward, relNorm);
    const enemyFwd = vecNorm(airTarget.vel);
    const enemyOnTail = vecDot(enemyFwd, vecNorm({ x: -rel.x, y: -rel.y, z: -rel.z })) > 0.72 && airDist < 1050;

    if (enemyOnTail) {
      const perp = { x: -relNorm.z * bot.aiOrbitDir, y: 0.35, z: relNorm.x * bot.aiOrbitDir };
      desiredDir = vecNorm(perp);
      wantAfterburner = bot.unitType !== 'A10' && bot.unitType !== 'B52' && fuelRatio > 0.3;
      wantThrottle = 0.92;
    } else if (airDist < 360 && myAspect > 0.4) {
      desiredDir = vecNorm({
        x: relNorm.x * 0.5 + (-relNorm.z * bot.aiOrbitDir) * 0.45,
        y: 0.68,
        z: relNorm.z * 0.5 + (relNorm.x * bot.aiOrbitDir) * 0.45,
      });
      wantAfterburner = false;
      wantThrottle = 0.65;
    } else {
      const leadT = clamp(airDist / 720, 0.15, 0.95);
      const aimPt = {
        x: airTarget.pos.x + airTarget.vel.x * leadT - bot.pos.x,
        y: clamp(airTarget.pos.y + airTarget.vel.y * leadT, groundH + 150, MAX_ALTITUDE - 150) - bot.pos.y,
        z: airTarget.pos.z + airTarget.vel.z * leadT - bot.pos.z,
      };
      desiredDir = vecNorm(aimPt);
      wantAfterburner = bot.unitType !== 'B52' && airDist > 1250 && fuelRatio > 0.35;
      wantThrottle = wantAfterburner ? 1.0 : 0.84;
    }
  } else {
    const patrolCenterZ = bot.team === 'BLUE' ? 1400 : -1800;
    const patrolAlt =
      bot.unitType === 'MIG31'
        ? 1850
        : bot.unitType === 'B52'
          ? 1100
          : bot.unitType === 'A10'
            ? 480
            : 1050;
    const orbitX = Math.cos(bot.aiManeuverPhase * 0.22) * 3800 * bot.aiOrbitDir;
    const orbitZ = patrolCenterZ + Math.sin(bot.aiManeuverPhase * 0.44) * 2200;
    desiredDir = vecNorm({
      x: orbitX - bot.pos.x,
      y: clamp((patrolAlt - bot.pos.y) * 0.008, -0.3, 0.3),
      z: orbitZ - bot.pos.z,
    });
    wantAfterburner = false;
    wantThrottle = 0.74;
  }

  const turnAngle = Math.acos(clamp(vecDot(currentForward, desiredDir), -1, 1));
  const maxTurnRadPerSec = clamp((flightSpec.maxPosG * 9.81) / Math.max(85, bot.speed), 0.35, flightSpec.pitchRate);
  const stepAngle = Math.min(turnAngle, maxTurnRadPerSec * dt);
  let steeredForward = currentForward;
  if (turnAngle > 1e-4) {
    const alpha = stepAngle / turnAngle;
    steeredForward = vecNorm({
      x: currentForward.x + (desiredDir.x - currentForward.x) * alpha,
      y: currentForward.y + (desiredDir.y - currentForward.y) * alpha,
      z: currentForward.z + (desiredDir.z - currentForward.z) * alpha,
    });
  }

  const lateralTurn = currentForward.x * desiredDir.z - currentForward.z * desiredDir.x;
  const bankAmount = clamp(lateralTurn * 2.6 + forceRollBias, -1.25, 1.25);
  const rightVec = vecNorm(vecCross(steeredForward, { x: 0, y: 1, z: 0 }));
  const bankedUp = vecNorm({
    x: rightVec.x * Math.sin(bankAmount),
    y: Math.cos(bankAmount),
    z: rightVec.z * Math.sin(bankAmount),
  });

  const targetQuat = quatFromForwardAndUp(steeredForward, bankedUp);
  bot.quat = slerpQuat(bot.quat, targetQuat, clamp(dt * 4.2, 0, 1));
  bot.rollInput = clamp(bankAmount * 0.75, -1, 1);
  bot.pitchInput = clamp(stepAngle / Math.max(0.01, maxTurnRadPerSec * dt), 0, 1);

  const forward = rotateVecByQuat({ x: 0, y: 0, z: -1 }, bot.quat);
  const effectiveG = clamp(1.0 + (stepAngle / Math.max(0.001, dt)) * (bot.speed / 9.81) * 0.42, 1.0, flightSpec.maxPosG);
  bot.gLoad = Number(effectiveG.toFixed(1));
  bot.afterburner = wantAfterburner && bot.unitType !== 'A10' && bot.unitType !== 'B52' && bot.fuel > bot.maxFuel * 0.04;
  bot.throttle = bot.afterburner ? 1.0 : wantThrottle;

  const targetSpeed = bot.afterburner
    ? flightSpec.burnerSpeed
    : flightSpec.minSpeed + (flightSpec.cruiseSpeed - flightSpec.minSpeed) * (bot.throttle / 0.78);
  const inducedDrag = Math.max(0, effectiveG - 1.5) * 4.2 * dt;
  const gravityDelta = -forward.y * 24 * dt;
  bot.speed = clamp(
    bot.speed + (targetSpeed - bot.speed) * Math.min(1, dt * 1.65) + gravityDelta - inducedDrag,
    flightSpec.minSpeed,
    flightSpec.maxSpeed,
  );

  bot.vel = {
    x: forward.x * bot.speed,
    y: forward.y * bot.speed,
    z: forward.z * bot.speed,
  };
  bot.pos = {
    x: clamp(bot.pos.x + bot.vel.x * dt, -ARENA_RADIUS, ARENA_RADIUS),
    y: clamp(bot.pos.y + bot.vel.y * dt, groundH + 45, MAX_ALTITUDE),
    z: clamp(bot.pos.z + bot.vel.z * dt, -ARENA_RADIUS, ARENA_RADIUS),
  };

  if (bot.aiState === 'GROUND_STRIKE' && canStrike && bot.bombs > 0 && bot.aiBombCooldown <= 0) {
    const strikePt: Vec3 = groundVehicleTarget
      ? { x: groundVehicleTarget.pos.x, y: groundVehicleTarget.pos.y + 1.8, z: groundVehicleTarget.pos.z }
      : { x: enemyMainPos.x, y: enemyMainPos.y + 4, z: enemyMainPos.z };
    const toGnd = vecNorm({
      x: strikePt.x - bot.pos.x,
      y: strikePt.y - bot.pos.y,
      z: strikePt.z - bot.pos.z,
    });
    const distGnd = Math.hypot(strikePt.x - bot.pos.x, strikePt.z - bot.pos.z);
    const alignGnd = vecDot(forward, toGnd);
    const fwdHoriz = vecNorm({ x: forward.x, y: 0, z: forward.z });
    const toGndHoriz = vecNorm({ x: strikePt.x - bot.pos.x, y: 0, z: strikePt.z - bot.pos.z });
    const alignHoriz = vecDot(fwdHoriz, toGndHoriz);

    const isStandoff = preset.bombKind === 'AGM-65' || preset.bombKind === 'AGM-86' || preset.bombKind === 'TAURUS';
    if (isStandoff && distGnd < 4800 && distGnd > 600 && alignGnd > 0.8) {
      bot.bombs -= 1;
      bot.aiBombCooldown = preset.bombKind === 'AGM-65' ? 5.2 : 3.0;
      const launchSpd = preset.bombKind === 'AGM-65' ? 265 : 295;
      const launchPos = {
        x: bot.pos.x + forward.x * 6,
        y: bot.pos.y - 1.6,
        z: bot.pos.z + forward.z * 6,
      };
      room.bombs.push({
        id: uid('bmb'),
        ownerId: bot.id,
        team: bot.team,
        kind: preset.bombKind!,
        pos: launchPos,
        vel: { x: forward.x * launchSpd, y: forward.y * launchSpd, z: forward.z * launchSpd },
        quat: { ...bot.quat },
        speed: launchSpd,
        elapsed: 0,
        ttl: preset.bombKind === 'AGM-65' ? 16 : 28,
        targetId: groundVehicleTarget?.id ?? null,
      });
    } else if (
      bot.unitType === 'B52' &&
      preset.bombKind &&
      !isStandoff &&
      distGnd < 1150 &&
      agl > 220 &&
      alignHoriz > 0.85
    ) {
      bot.bombs -= 1;
      bot.aiBombCooldown = 1.6;
      room.bombs.push({
        id: uid('bmb'),
        ownerId: bot.id,
        team: bot.team,
        kind: preset.bombKind,
        pos: { x: bot.pos.x, y: bot.pos.y - 2.0, z: bot.pos.z },
        vel: { x: bot.vel.x, y: bot.vel.y - 6, z: bot.vel.z },
        quat: { ...bot.quat },
        speed: 0,
        elapsed: 0,
        ttl: 24,
        targetId: null,
      });
    } else if (
      bot.unitType !== 'B52' &&
      preset.bombKind &&
      !isStandoff &&
      distGnd < 950 &&
      agl > 95 &&
      alignGnd > 0.82
    ) {
      bot.bombs -= 1;
      bot.aiBombCooldown = 5.2;
      room.bombs.push({
        id: uid('bmb'),
        ownerId: bot.id,
        team: bot.team,
        kind: preset.bombKind,
        pos: { x: bot.pos.x, y: bot.pos.y - 1.6, z: bot.pos.z },
        vel: { x: bot.vel.x, y: bot.vel.y - 6, z: bot.vel.z },
        quat: { ...bot.quat },
        speed: 0,
        elapsed: 0,
        ttl: 24,
        targetId: null,
      });
    } else if (bot.unitType === 'A10' && distGnd < 1200 && alignGnd > 0.94 && bot.aiFireCooldown <= 0) {
      bot.aiFireCooldown = 0.14;
      room.projectiles.push({
        id: uid('prj'),
        ownerId: bot.id,
        team: bot.team,
        kind: 'GAU8',
        pos: { x: bot.pos.x + forward.x * 9, y: bot.pos.y + forward.y * 9, z: bot.pos.z + forward.z * 9 },
        vel: {
          x: toGnd.x * 840 + bot.vel.x * 0.25,
          y: toGnd.y * 840 + bot.vel.y * 0.25,
          z: toGnd.z * 840 + bot.vel.z * 0.25,
        },
        ttl: 1.7,
      });
    }
  }

  if (airTarget && bot.aiState !== 'RTB_REFUEL') {
    const leadT = clamp(airDist / 780, 0.05, 0.85);
    const toEnemy = vecNorm({
      x: airTarget.pos.x + airTarget.vel.x * leadT - bot.pos.x,
      y: airTarget.pos.y + airTarget.vel.y * leadT - bot.pos.y,
      z: airTarget.pos.z + airTarget.vel.z * leadT - bot.pos.z,
    });
    const align = vecDot(forward, toEnemy);

    if (align > 0.94 && airDist < 1050 && bot.aiFireCooldown <= 0) {
      bot.aiFireCooldown = 0.14;
      const muzzlePos = {
        x: bot.pos.x + forward.x * 9,
        y: bot.pos.y + forward.y * 9,
        z: bot.pos.z + forward.z * 9,
      };
      const spread = 0.022;
      const shotDir = vecNorm({
        x: toEnemy.x + (Math.random() - 0.5) * spread,
        y: toEnemy.y + (Math.random() - 0.5) * spread,
        z: toEnemy.z + (Math.random() - 0.5) * spread,
      });
      const cannonKind = getCannonKindForUnit(bot.unitType);
      room.projectiles.push({
        id: uid('prj'),
        ownerId: bot.id,
        team: bot.team,
        kind: cannonKind,
        pos: muzzlePos,
        vel: {
          x: shotDir.x * 780 + bot.vel.x * 0.25,
          y: shotDir.y * 780 + bot.vel.y * 0.25,
          z: shotDir.z * 780 + bot.vel.z * 0.25,
        },
        ttl: 1.5,
      });
    }

    if (
      !airTarget.onGround &&
      !airTarget.stealthLowAlt &&
      align > 0.86 &&
      airDist > 1800 &&
      airDist < flightSpec.radarRange * 0.92 &&
      bot.radarMissiles > 0 &&
      preset.radarMissileKind &&
      bot.aiMissileCooldown <= 0
    ) {
      bot.radarMissiles -= 1;
      bot.aiMissileCooldown = 9 + Math.random() * 4;
      bot.aiState = 'BVR_CRANK';
      bot.aiStateTimer = 5.0;
      bot.aiCrankDir = -bot.aiCrankDir;
      const rKind = preset.radarMissileKind;
      const launchPos = {
        x: bot.pos.x + forward.x * 9,
        y: bot.pos.y + forward.y * 9 - 1.2,
        z: bot.pos.z + forward.z * 9,
      };
      const maxTtl = rKind === 'R-33' || rKind === 'METEOR' ? 15.0 : 12.0;
      room.missiles.push({
        id: uid('msl'),
        ownerId: bot.id,
        team: bot.team,
        kind: rKind,
        seeker: 'RADAR',
        targetId: airTarget.id,
        pos: launchPos,
        quat: { ...bot.quat },
        vel: {
          x: forward.x * (bot.speed + 180),
          y: forward.y * (bot.speed + 180),
          z: forward.z * (bot.speed + 180),
        },
        speed: bot.speed + 180,
        maxSpeed: rKind === 'R-33' ? 650 : rKind === 'METEOR' ? 635 : rKind === 'R-77' ? 585 : 560,
        maxTurnRate: rKind === 'R-33' ? 2.4 : rKind === 'METEOR' ? 3.5 : 3.3,
        boostTime: rKind === 'METEOR' ? 4.2 : 3.2,
        damage: rKind === 'R-33' ? 80 : 74,
        ttl: maxTtl,
        maxTtl,
      });
      if (!airTarget.isBot) {
        transport.sendToPlayer(airTarget.id, {
          type: 'lock_warning',
          targetId: airTarget.id,
          attackerId: bot.id,
          attackerPos: { ...bot.pos },
          seeker: 'RADAR',
          missileIncoming: true,
        });
      }
    } else if (
      !airTarget.onGround &&
      align > 0.88 &&
      airDist > 380 &&
      airDist <= 2800 &&
      bot.missiles > 0 &&
      bot.aiMissileCooldown <= 0
    ) {
      bot.missiles -= 1;
      bot.aiMissileCooldown = 8 + Math.random() * 4;
      const irKind = preset.irMissileKind;
      const launchPos = {
        x: bot.pos.x + forward.x * 8,
        y: bot.pos.y + forward.y * 8 - 1.2,
        z: bot.pos.z + forward.z * 8,
      };
      const maxTtl = irKind === 'R-40TD' ? 9.8 : 8.5;
      room.missiles.push({
        id: uid('msl'),
        ownerId: bot.id,
        team: bot.team,
        kind: irKind,
        seeker: 'IR',
        targetId: airTarget.id,
        pos: launchPos,
        quat: { ...bot.quat },
        vel: {
          x: forward.x * (bot.speed + 140),
          y: forward.y * (bot.speed + 140),
          z: forward.z * (bot.speed + 140),
        },
        speed: bot.speed + 140,
        maxSpeed: irKind === 'R-40TD' ? 520 : 485,
        maxTurnRate:
          irKind === 'AIM-9X' || irKind === 'R-73' || irKind === 'IRIS-T' || irKind === 'MICA-IR' ? 4.4 : 3.4,
        boostTime: 2.5,
        damage: 68,
        ttl: maxTtl,
        maxTtl,
      });
      if (!airTarget.isBot) {
        transport.sendToPlayer(airTarget.id, {
          type: 'lock_warning',
          targetId: airTarget.id,
          attackerId: bot.id,
          attackerPos: { ...bot.pos },
          seeker: 'IR',
          missileIncoming: true,
        });
      }
    }
  }
}

function updateAiVehicle(room: RoomState, transport: RoomTransport, v: ServerVehicle, dt: number): void {
  if (!v.alive) {
    v.respawnTimer -= dt;
    if (v.respawnTimer <= 0) {
      v.alive = true;
      v.hp = v.maxHp;
      v.missiles = 4;
      v.pos = {
        x: v.homeX,
        y: Math.max(WATER_LEVEL + 1, terrainHeightAt(v.homeX, v.homeZ)),
        z: v.homeZ,
      };
    }
    return;
  }

  v.patrolPhase += dt * 0.22;
  const targetX = v.homeX + Math.sin(v.patrolPhase) * 48;
  const targetZ = v.homeZ + Math.cos(v.patrolPhase * 0.7) * 55;
  const dx = targetX - v.pos.x;
  const dz = targetZ - v.pos.z;
  const distToTarget = Math.hypot(dx, dz);
  if (distToTarget > 1) {
    v.speed = 9;
    v.pos.x += (dx / distToTarget) * v.speed * dt;
    v.pos.z += (dz / distToTarget) * v.speed * dt;
    v.heading = Math.atan2(-dx, -dz);
  }
  v.pos.y = Math.max(WATER_LEVEL + 0.8, terrainHeightAt(v.pos.x, v.pos.z));

  if (v.missiles < 4) {
    v.missileReloadTimer += dt;
    if (v.missileReloadTimer >= 12) {
      v.missileReloadTimer = 0;
      v.missiles += 1;
    }
  }

  v.aiFireCooldown -= dt;
  v.aiMissileCooldown -= dt;

  let target: ServerPlayer | null = null;
  let bestDist = 2300;
  for (const p of room.players.values()) {
    if (!p.alive || p.team === v.team || p.unitType === 'AA_VEHICLE' || p.onGround) continue;
    const d = Math.hypot(p.pos.x - v.pos.x, p.pos.y - v.pos.y, p.pos.z - v.pos.z);
    if (p.stealthLowAlt && d > 420) continue;
    if (d < bestDist) {
      bestDist = d;
      target = p;
    }
  }

  if (!target) {
    v.turretYaw += dt * 0.55;
    v.turretPitch = 0.22;
    return;
  }

  const leadT = bestDist / 680;
  const aimX = target.pos.x + target.vel.x * leadT - v.pos.x;
  const aimY = target.pos.y + target.vel.y * leadT - (v.pos.y + 3.2);
  const aimZ = target.pos.z + target.vel.z * leadT - v.pos.z;

  const worldYaw = Math.atan2(-aimX, -aimZ);
  v.turretYaw = worldYaw - v.heading;
  v.turretPitch = clamp(Math.atan2(aimY, Math.hypot(aimX, aimZ)), 0.05, 1.38);

  if (v.aiFireCooldown <= 0 && bestDist < 1350) {
    v.aiFireCooldown = 0.28;
    const dir = vecNorm({
      x: aimX + (Math.random() - 0.5) * 45,
      y: aimY + (Math.random() - 0.5) * 45,
      z: aimZ + (Math.random() - 0.5) * 45,
    });
    room.projectiles.push({
      id: uid('flk'),
      ownerId: v.id,
      team: v.team,
      kind: 'FLAK',
      pos: { x: v.pos.x + dir.x * 4.5, y: v.pos.y + 3.4 + dir.y * 4.5, z: v.pos.z + dir.z * 4.5 },
      vel: { x: dir.x * 680, y: dir.y * 680, z: dir.z * 680 },
      ttl: 2.0,
    });
  }

  if (
    v.aiMissileCooldown <= 0 &&
    v.missiles > 0 &&
    !target.stealthLowAlt &&
    bestDist > 420 &&
    bestDist < 2200
  ) {
    v.missiles -= 1;
    v.aiMissileCooldown = 14 + Math.random() * 5;
    const dir = vecNorm({ x: aimX, y: aimY, z: aimZ });
    room.missiles.push({
      id: uid('sam'),
      ownerId: v.id,
      team: v.team,
      kind: 'SAM',
      seeker: 'RADAR',
      targetId: target.id,
      pos: { x: v.pos.x, y: v.pos.y + 3.6, z: v.pos.z },
      quat: quatFromForwardAndUp(dir),
      vel: { x: dir.x * 340, y: dir.y * 340, z: dir.z * 340 },
      speed: 350,
      maxSpeed: 500,
      maxTurnRate: 3.1,
      boostTime: 2.8,
      damage: 72,
      ttl: 9.0,
      maxTtl: 9.0,
    });
    if (!target.isBot) {
      transport.sendToPlayer(target.id, {
        type: 'lock_warning',
        targetId: target.id,
        attackerId: v.id,
        attackerPos: { ...v.pos },
        seeker: 'RADAR',
        missileIncoming: true,
      });
    }
  }
}

function assignPlayerUnitLoadout(player: ServerPlayer, unitType: UnitType, loadoutId?: string): void {
  const spec = getUnitSpec(unitType, loadoutId ?? player.loadoutId);
  player.unitType = unitType;
  player.loadoutId = spec.loadoutId;
  player.hp = spec.maxHp;
  player.maxHp = spec.maxHp;
  player.fuel = spec.maxFuel;
  player.maxFuel = spec.maxFuel;
  player.gLoad = 1.0;
  player.refueling = false;
  player.missiles = spec.maxMissiles;
  player.maxMissiles = spec.maxMissiles;
  player.radarMissiles = spec.maxRadarMissiles;
  player.maxRadarMissiles = spec.maxRadarMissiles;
  player.bombs = spec.maxBombs;
  player.maxBombs = spec.maxBombs;
  player.flares = spec.maxFlares;
  player.maxFlares = spec.maxFlares;
  player.chaff = spec.maxChaff;
  player.maxChaff = spec.maxChaff;
}

export function tickRoom(room: RoomState, transport: RoomTransport, dt: number): void {
  const humansCount = Array.from(room.players.values()).filter((p) => !p.isBot).length;
  if (humansCount === 0) return;

  if (room.matchWinner) {
    transport.broadcast({
      type: 'state',
      state: buildStatePayload(room),
    });
    return;
  }

  for (const player of room.players.values()) {
    if (!player.alive) {
      player.respawnTimer -= dt;
      if (player.respawnTimer <= 0) {
        if (player.unitType === 'AA_VEHICLE') {
          player.alive = true;
          player.groundedByRunway = false;
          assignPlayerUnitLoadout(player, player.unitType, player.loadoutId);
          const aaPose = getAaSpawnPose(player.team, Math.floor(Math.random() * 4));
          player.pos = aaPose.pos;
          player.heading = aaPose.heading;
          player.speed = 0;
          player.onGround = true;
          player.gearDown = false;
          player.stealthLowAlt = false;
        } else {
          const rwCheck = pickIntactRunway(player.team, player.runwayIndex, room.runwayHp);
          if (rwCheck.allDestroyed) {
            // Destroyed runways block aircraft respawn/takeoff!
            player.groundedByRunway = true;
            if (player.isBot) {
              player.alive = false;
              player.respawnTimer = 2.0;
              continue;
            }
            // Human player spawns grounded on ruined runway with takeoff locked until runway or AA switch
            player.alive = true;
            assignPlayerUnitLoadout(player, player.unitType, player.loadoutId);
            const pose = getRunwaySpawnPose(player.team, player.runwayIndex, 0, room.runwayHp);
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
            const pose = player.isBot
              ? getAirSpawnPose(player.team, player.unitType, player.botSlotIndex, room.runwayHp)
              : getRunwaySpawnPose(player.team, player.runwayIndex, Math.floor(Math.random() * 3), room.runwayHp);
            player.pos = pose.pos;
            player.quat = pose.quat;
            player.vel = pose.vel;
            player.speed = player.isBot ? getUnitSpec(player.unitType, player.loadoutId).cruiseSpeed : 0;
            player.onGround = !player.isBot;
            player.gearDown = !player.isBot;
            player.stealthLowAlt = false;
          }
        }
      }
      continue;
    }

    if (player.unitType !== 'AA_VEHICLE') {
      const groundH = Math.max(WATER_LEVEL, terrainHeightAt(player.pos.x, player.pos.z));
      player.stealthLowAlt = !player.onGround && player.pos.y - groundH <= LOW_ALT_STEALTH_AGL;

      const rwInfo = isOverRunway(player.pos.x, player.pos.z);
      const rwAlive = rwInfo.runwayId ? (room.runwayHp[rwInfo.runwayId] ?? 0) > 0 : false;
      const rwCheck = pickIntactRunway(player.team, player.runwayIndex, room.runwayHp);
      player.groundedByRunway = player.onGround && (rwCheck.allDestroyed || (rwInfo.onRunway && !rwAlive));

      const canServiceOnRunway =
        !player.isBot &&
        player.onGround &&
        player.speed < 24 &&
        rwInfo.onRunway &&
        rwInfo.team === player.team &&
        rwAlive;

      if (canServiceOnRunway) {
        player.refueling = true;
        player.fuel = Math.min(player.maxFuel, player.fuel + player.maxFuel * 0.24 * dt);
        player.hp = Math.min(player.maxHp, player.hp + 20 * dt);
        player.serviceTimer += dt;
        if (player.serviceTimer >= 0.7) {
          player.serviceTimer = 0;
          if (player.missiles < player.maxMissiles) player.missiles += 1;
          else if (player.radarMissiles < player.maxRadarMissiles) player.radarMissiles += 1;
          else if (player.bombs < player.maxBombs) player.bombs += 1;
          else if (player.flares < player.maxFlares) player.flares += 1;
          else if (player.chaff < player.maxChaff) player.chaff += 1;
        }
      } else {
        player.refueling = false;
        player.serviceTimer = 0;
      }
    } else {
      player.stealthLowAlt = false;
      player.refueling = false;
      player.groundedByRunway = false;
    }

    if (player.isBot) {
      updateAiPilot(room, transport, player, dt);
    }
  }

  for (const vehicle of room.vehicles.values()) {
    updateAiVehicle(room, transport, vehicle, dt);
  }

  for (let i = room.flares.length - 1; i >= 0; i--) {
    const f = room.flares[i];
    f.ttl -= dt;
    f.vel.y -= 12 * dt;
    f.pos.x += f.vel.x * dt;
    f.pos.y += f.vel.y * dt;
    f.pos.z += f.vel.z * dt;
    if (f.ttl <= 0) {
      room.flares.splice(i, 1);
    }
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
    if (c.ttl <= 0) {
      room.chaff.splice(i, 1);
    }
  }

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
    const attackerCallsign = ownerPlayer?.callsign || ownerVehicle?.callsign || 'AA-GUN';
    const attackerTeam = ownerPlayer?.team || ownerVehicle?.team || p.team;
    const hitRadius = p.kind === 'FLAK' ? 24 : p.kind === 'GAU8' ? 15 : 13.5;
    const projWeapon = getCannonWeaponName(p.kind);
    const projPlayerDamage =
      p.kind === 'FLAK' ? 16 : p.kind === 'GAU8' ? 22 : p.kind === 'GSH30' || p.kind === 'GIAT30' ? 17 : 15;

    let hit = false;
    for (const target of room.players.values()) {
      if (!target.alive || target.id === p.ownerId || target.team === p.team) continue;
      const segX = p.pos.x - prevX;
      const segY = p.pos.y - prevY;
      const segZ = p.pos.z - prevZ;
      const segLenSq = segX * segX + segY * segY + segZ * segZ || 1;
      const t = clamp(
        ((target.pos.x - prevX) * segX + (target.pos.y - prevY) * segY + (target.pos.z - prevZ) * segZ) / segLenSq,
        0,
        1,
      );
      const cx = prevX + segX * t;
      const cy = prevY + segY * t;
      const cz = prevZ + segZ * t;
      const dist = Math.hypot(target.pos.x - cx, target.pos.y - cy, target.pos.z - cz);
      if (dist <= hitRadius) {
        if (p.kind === 'FLAK') {
          transport.broadcast({ type: 'flak_burst', pos: { x: cx, y: cy, z: cz } });
        }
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
        const dist = Math.hypot(veh.pos.x - p.pos.x, veh.pos.y + 1.8 - p.pos.y, veh.pos.z - p.pos.z);
        if (dist <= 9.5) {
          applyVehicleDamage(
            room,
            transport,
            veh,
            ownerPlayer,
            p.kind === 'FLAK' ? 18 : p.kind === 'GAU8' ? 30 : 16,
            projWeapon,
            { ...p.pos },
          );
          hit = true;
          break;
        }
      }
    }

    if (!hit) {
      for (let mi = room.missiles.length - 1; mi >= 0; mi--) {
        const m = room.missiles[mi];
        if (m.kind !== 'SAM' || m.team === p.team) continue;
        const segX = p.pos.x - prevX;
        const segY = p.pos.y - prevY;
        const segZ = p.pos.z - prevZ;
        const segLenSq = segX * segX + segY * segY + segZ * segZ || 1;
        const t = clamp(
          ((m.pos.x - prevX) * segX + (m.pos.y - prevY) * segY + (m.pos.z - prevZ) * segZ) / segLenSq,
          0,
          1,
        );
        const cx = prevX + segX * t;
        const cy = prevY + segY * t;
        const cz = prevZ + segZ * t;
        const dist = Math.hypot(m.pos.x - cx, m.pos.y - cy, m.pos.z - cz);
        if (dist <= 18) {
          transport.broadcast({ type: 'explosion', pos: { x: cx, y: cy, z: cz }, scale: 1.5 });
          if (ownerPlayer) {
            ownerPlayer.score += 80;
            transport.broadcast({
              type: 'hit',
              attackerId: ownerPlayer.id,
              victimId: m.id,
              damage: 100,
              weapon: projWeapon,
              pos: { x: cx, y: cy, z: cz },
            });
          }
          room.missiles.splice(mi, 1);
          hit = true;
          break;
        }
      }
    }

    if (!hit && p.kind !== 'FLAK') {
      const enemyTeam: TeamId = p.team === 'BLUE' ? 'RED' : 'BLUE';
      const enemyBase = enemyTeam === 'RED' ? RED_BASE_POS : BLUE_BASE_POS;
      const distBase = Math.hypot(p.pos.x - (enemyBase.x + 15), p.pos.z - enemyBase.z);
      const hitEnemyRunway = RUNWAYS.find(
        (rw) =>
          rw.team === enemyTeam &&
          Math.abs(p.pos.x - rw.x) <= rw.halfWidth + 45 &&
          Math.abs(p.pos.z - rw.z) <= rw.halfLen + 45 &&
          p.pos.y <= rw.y + 28,
      );
      const hitBunker = distBase <= 95 && p.pos.y <= enemyBase.y + 38;
      if (hitBunker || hitEnemyRunway) {
        applyRunwayAndBaseDamage(
          room,
          transport,
          enemyTeam,
          ownerPlayer,
          p.kind === 'GAU8' ? 20 : 10,
          projWeapon,
          { ...p.pos },
          hitEnemyRunway?.id,
          hitBunker,
        );
        hit = true;
      }
    }

    if (hit || p.ttl <= 0 || p.pos.y < terrainHeightAt(p.pos.x, p.pos.z)) {
      room.projectiles.splice(i, 1);
    }
  }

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
      const targetMissile =
        !targetPlayer && !targetVehicle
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
          const flareRange = targetPlayer.afterburner ? 210 : 350;
          const decoyFlare = room.flares.find(
            (f) =>
              f.ownerId === targetPlayer.id &&
              Math.hypot(f.pos.x - m.pos.x, f.pos.y - m.pos.y, f.pos.z - m.pos.z) < flareRange,
          );
          if (decoyFlare) {
            targetPos = decoyFlare.pos;
            targetVel = decoyFlare.vel;
          } else {
            targetPos = targetPlayer.pos;
            targetVel = targetPlayer.vel;
          }
        } else {
          const tSpd = vecLen(targetPlayer.vel);
          const tVelDir =
            tSpd > 5 ? { x: targetPlayer.vel.x / tSpd, y: targetPlayer.vel.y / tSpd, z: targetPlayer.vel.z / tSpd } : losDir;
          const radialAlignment = Math.abs(vecDot(losDir, tVelDir));
          const targetGroundH = Math.max(WATER_LEVEL, terrainHeightAt(targetPlayer.pos.x, targetPlayer.pos.z));
          const targetAgl = targetPlayer.pos.y - targetGroundH;
          const isNotching = radialAlignment < 0.27 && targetAgl < 450;

          if (targetPlayer.stealthLowAlt || isNotching) {
            m.targetId = null;
          } else {
            const decoyChaff = room.chaff.find(
              (c) =>
                c.ownerId === targetPlayer.id &&
                Math.hypot(c.pos.x - targetPlayer.pos.x, c.pos.y - targetPlayer.pos.y, c.pos.z - targetPlayer.pos.z) < 420 &&
                Math.hypot(c.pos.x - m.pos.x, c.pos.y - m.pos.y, c.pos.z - m.pos.z) < 1100,
            );
            if (decoyChaff && (radialAlignment < 0.48 || Math.random() < 0.35)) {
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
      } else if (targetMissile) {
        const relVec = {
          x: targetMissile.pos.x - m.pos.x,
          y: targetMissile.pos.y - m.pos.y,
          z: targetMissile.pos.z - m.pos.z,
        };
        const dist = Math.max(1, vecLen(relVec));
        const losDir = { x: relVec.x / dist, y: relVec.y / dist, z: relVec.z / dist };
        const gimbalCos = m.seeker === 'IR' ? 0.56 : 0.45;
        if (vecDot(currentDir, losDir) < gimbalCos) {
          m.targetId = null;
        } else {
          targetPos = targetMissile.pos;
          targetVel = targetMissile.vel;
        }
      }
    }

    let turnEffort = 0;
    if (targetPos) {
      const rVec = {
        x: targetPos.x - m.pos.x,
        y: targetPos.y - m.pos.y,
        z: targetPos.z - m.pos.z,
      };
      const dist = Math.max(1, vecLen(rVec));
      const vRel = {
        x: targetVel.x - m.vel.x,
        y: targetVel.y - m.vel.y,
        z: targetVel.z - m.vel.z,
      };
      const losRate = vecCross(rVec, vRel);
      const invDistSq = 1 / (dist * dist);
      const omega = {
        x: losRate.x * invDistSq,
        y: losRate.y * invDistSq,
        z: losRate.z * invDistSq,
      };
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

    if (boosting) {
      m.speed = Math.min(m.maxSpeed, m.speed + 95 * dt);
    } else {
      m.speed = Math.max(180, m.speed - (14 + turnEffort * 18) * dt);
    }

    m.vel = {
      x: currentDir.x * m.speed,
      y: currentDir.y * m.speed,
      z: currentDir.z * m.speed,
    };
    m.quat = quatFromForwardAndUp(currentDir);
    m.pos.x += m.vel.x * dt;
    m.pos.y += m.vel.y * dt;
    m.pos.z += m.vel.z * dt;

    const ownerPlayer = room.players.get(m.ownerId) || null;
    const ownerVehicle = room.vehicles.get(m.ownerId) || null;
    const attackerCallsign = ownerPlayer?.callsign || ownerVehicle?.callsign || 'SAM-SITE';
    const attackerTeam = ownerPlayer?.team || ownerVehicle?.team || m.team;
    const weaponName: Exclude<WeaponName, 'TERRAIN'> = m.kind;

    let detonated = false;
    for (const target of room.players.values()) {
      if (!target.alive || target.id === m.ownerId || target.team === m.team) continue;
      if (m.seeker === 'RADAR' && target.stealthLowAlt && !m.targetId) continue;
      const dist = Math.hypot(target.pos.x - m.pos.x, target.pos.y - m.pos.y, target.pos.z - m.pos.z);
      if (dist <= 22) {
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
        const dist = Math.hypot(veh.pos.x - m.pos.x, veh.pos.y + 1.8 - m.pos.y, veh.pos.z - m.pos.z);
        if (dist <= 16) {
          transport.broadcast({ type: 'explosion', pos: { ...m.pos }, scale: 1.9 });
          applyVehicleDamage(room, transport, veh, ownerPlayer, 95, weaponName, { ...m.pos });
          detonated = true;
          break;
        }
      }
    }

    if (!detonated && m.kind !== 'SAM') {
      for (const other of room.missiles) {
        if (other.kind !== 'SAM' || other.team === m.team || other.id === m.id || destroyedMissileIds.has(other.id)) {
          continue;
        }
        const dist = Math.hypot(other.pos.x - m.pos.x, other.pos.y - m.pos.y, other.pos.z - m.pos.z);
        if (dist <= 26) {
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

    if (detonated || m.ttl <= 0 || m.pos.y < terrainHeightAt(m.pos.x, m.pos.z)) {
      if (!detonated && m.pos.y < terrainHeightAt(m.pos.x, m.pos.z)) {
        transport.broadcast({ type: 'explosion', pos: { ...m.pos }, scale: 1.3 });
        if (m.kind !== 'SAM') {
          const enemyTeam: TeamId = m.team === 'BLUE' ? 'RED' : 'BLUE';
          const enemyBase = enemyTeam === 'RED' ? RED_BASE_POS : BLUE_BASE_POS;
          const hitRw = RUNWAYS.find(
            (rw) =>
              rw.team === enemyTeam &&
              Math.abs(m.pos.x - rw.x) <= rw.halfWidth + 55 &&
              Math.abs(m.pos.z - rw.z) <= rw.halfLen + 55,
          );
          const hitBunker = Math.hypot(m.pos.x - (enemyBase.x + 15), m.pos.z - enemyBase.z) <= 115;
          if (hitBunker || hitRw) {
            applyRunwayAndBaseDamage(
              room,
              transport,
              enemyTeam,
              ownerPlayer,
              55,
              weaponName,
              { ...m.pos },
              hitRw?.id,
              hitBunker,
            );
          }
        }
      }
      destroyedMissileIds.add(m.id);
    }
  }
  if (destroyedMissileIds.size > 0) {
    room.missiles = room.missiles.filter((m) => !destroyedMissileIds.has(m.id));
  }

  for (let i = room.bombs.length - 1; i >= 0; i--) {
    const b = room.bombs[i];
    b.ttl -= dt;
    b.elapsed += dt;
    const enemyTeam: TeamId = b.team === 'BLUE' ? 'RED' : 'BLUE';
    const enemyBase = enemyTeam === 'RED' ? RED_BASE_POS : BLUE_BASE_POS;
    const isStandoff = b.kind === 'AGM-65' || b.kind === 'AGM-86' || b.kind === 'TAURUS';

    if (isStandoff) {
      let targetPt: Vec3 = { x: enemyBase.x + 15, y: enemyBase.y + 8, z: enemyBase.z };
      const curDir = vecNorm(b.vel);
      if (b.targetId) {
        const lockedVeh = room.vehicles.get(b.targetId);
        if (lockedVeh && lockedVeh.alive) {
          targetPt = { x: lockedVeh.pos.x, y: lockedVeh.pos.y + 1.5, z: lockedVeh.pos.z };
        }
      } else {
        let bestVehDist = b.kind === 'AGM-65' ? 1900 : 3200;
        for (const veh of room.vehicles.values()) {
          if (!veh.alive || veh.team !== enemyTeam) continue;
          const rel = { x: veh.pos.x - b.pos.x, y: veh.pos.y - b.pos.y, z: veh.pos.z - b.pos.z };
          const d = Math.hypot(rel.x, rel.y, rel.z);
          if (d < bestVehDist && vecDot(curDir, vecNorm(rel)) > 0.55) {
            bestVehDist = d;
            targetPt = { x: veh.pos.x, y: veh.pos.y + 1.5, z: veh.pos.z };
          }
        }
      }
      const maxSpd = b.kind === 'AGM-65' ? 410 : 445;
      b.speed = Math.min(maxSpd, b.speed + 95 * dt);
      const wantDir = vecNorm({
        x: targetPt.x - b.pos.x,
        y: targetPt.y - b.pos.y,
        z: targetPt.z - b.pos.z,
      });
      const steer = vecDot(curDir, wantDir) > 0.5 ? Math.min(1, 2.8 * dt) : 0;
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

    const distToEnemyBase = Math.hypot(b.pos.x - (enemyBase.x + 15), b.pos.z - enemyBase.z);
    const groundY = Math.max(WATER_LEVEL, terrainHeightAt(b.pos.x, b.pos.z));
    const hitBaseBuilding = distToEnemyBase < 105 && b.pos.y <= enemyBase.y + 22;
    const hitGround = b.pos.y <= groundY + 1.6;

    if (hitGround || hitBaseBuilding || b.ttl <= 0) {
      const armed = isStandoff || b.elapsed >= 0.42;
      const ownerPlayer = room.players.get(b.ownerId) || null;
      if (armed) {
        transport.broadcast({
          type: 'explosion',
          pos: { ...b.pos },
          scale: b.kind === 'AGM-86' || b.kind === 'TAURUS' ? 5.2 : 4.5,
        });

        const hitRunway = RUNWAYS.find(
          (rw) =>
            rw.team === enemyTeam &&
            Math.abs(b.pos.x - rw.x) <= rw.halfWidth + 80 &&
            Math.abs(b.pos.z - rw.z) <= rw.halfLen + 80,
        );
        const baseDmg =
          b.kind === 'AGM-86' || b.kind === 'TAURUS'
            ? 360
            : b.kind === 'AGM-65'
              ? 310
              : b.kind === 'AASM'
                ? 285
                : b.kind === 'FAB-250'
                  ? 255
                  : 265;
        const hitBunker = distToEnemyBase <= 165;
        if (hitBunker || hitRunway) {
          applyRunwayAndBaseDamage(
            room,
            transport,
            enemyTeam,
            ownerPlayer,
            baseDmg,
            b.kind,
            { ...b.pos },
            hitRunway?.id,
            hitBunker,
          );
        }

        for (const veh of room.vehicles.values()) {
          if (!veh.alive || veh.team === b.team) continue;
          const d = Math.hypot(veh.pos.x - b.pos.x, veh.pos.y - b.pos.y, veh.pos.z - b.pos.z);
          if (d <= 85) {
            const splash = Math.round(
              (b.kind === 'AGM-86' || b.kind === 'TAURUS' ? 260 : b.kind === 'AGM-65' ? 220 : 180) * (1 - d / 95),
            );
            applyVehicleDamage(room, transport, veh, ownerPlayer, splash, b.kind, { ...b.pos });
          }
        }
        for (const target of room.players.values()) {
          if (!target.alive || target.team === b.team) continue;
          const d = Math.hypot(target.pos.x - b.pos.x, target.pos.y - b.pos.y, target.pos.z - b.pos.z);
          if (d <= 75) {
            const splash = Math.round(160 * (1 - d / 88));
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

  transport.broadcast({
    type: 'state',
    state: buildStatePayload(room),
  });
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
    if (Array.isArray(msg.botUnitsBlue) && msg.botUnitsBlue.length > 0) {
      room.botUnitsBlue = msg.botUnitsBlue.slice(0, 4).map((u) => normalizeFlyableUnitType(u));
    }
    if (Array.isArray(msg.botUnitsRed) && msg.botUnitsRed.length > 0) {
      room.botUnitsRed = msg.botUnitsRed.slice(0, 4).map((u) => normalizeFlyableUnitType(u));
    }
    for (const [id, p] of room.players) {
      if (p.isBot) room.players.delete(id);
    }
    reconcileRoomBots(room);
    return;
  }

  if (msg.type === 'switch_unit') {
    const nextUnit = normalizeUnitType(msg.unitType);
    if (msg.runwayIndex !== undefined) {
      player.runwayIndex = Number(msg.runwayIndex) || 0;
    }
    assignPlayerUnitLoadout(player, nextUnit, msg.loadoutId);
    player.alive = true;
    player.onGround = true;
    player.gearDown = nextUnit !== 'AA_VEHICLE';
    player.stealthLowAlt = false;
    player.speed = 0;
    player.throttle = 0;
    player.vel = { x: 0, y: 0, z: 0 };

    if (nextUnit === 'AA_VEHICLE') {
      player.groundedByRunway = false;
      const aaPose = getAaSpawnPose(player.team, Math.floor(Math.random() * 4));
      player.pos = aaPose.pos;
      player.heading = aaPose.heading;
      player.turretYaw = 0;
      player.turretPitch = 0.25;
    } else {
      const airPose = getRunwaySpawnPose(player.team, player.runwayIndex, Math.floor(Math.random() * 3), room.runwayHp);
      player.groundedByRunway = airPose.allDestroyed;
      player.pos = airPose.pos;
      player.quat = airPose.quat;
    }

    transport.sendToPlayer(player.id, {
      type: 'welcome',
      playerId: player.id,
      roomId: room.roomId,
      mode: room.mode,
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
    room.runwayHp = createInitialRunwayHp();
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
    seedRoomVehicles(room);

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
        const aaPose = getAaSpawnPose(p.team, idx++);
        p.pos = aaPose.pos;
        p.heading = aaPose.heading;
        p.speed = 0;
        p.onGround = true;
        p.gearDown = false;
      } else {
        const pose = p.isBot
          ? getAirSpawnPose(p.team, p.unitType, idx++, room.runwayHp)
          : getRunwaySpawnPose(p.team, p.runwayIndex, idx++, room.runwayHp);
        p.pos = pose.pos;
        p.quat = pose.quat;
        p.vel = pose.vel;
        p.speed = p.isBot ? getUnitSpec(p.unitType, p.loadoutId).cruiseSpeed : 0;
        p.onGround = !p.isBot;
        p.gearDown = !p.isBot;
      }
      if (!p.isBot) {
        transport.sendToPlayer(p.id, {
          type: 'welcome',
          playerId: p.id,
          roomId: room.roomId,
          mode: room.mode,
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
    const rwInfo = isOverRunway(reqPos.x, reqPos.z);
    const rwDead = rwInfo.runwayId ? (room.runwayHp[rwInfo.runwayId] ?? 0) <= 0 : false;
    const allDead = pickIntactRunway(player.team, player.runwayIndex, room.runwayHp).allDestroyed;
    const blockTakeoff = player.onGround && !reqOnGround && (rwDead || allDead);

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
    player.speed = clamp(Number(msg.speed) || 0, 0, 520);
    player.throttle = clamp(Number(msg.throttle) || 0, 0, 1);
    player.afterburner = Boolean(msg.afterburner);
    player.onGround = reqOnGround;
    player.gearDown = Boolean(msg.gearDown);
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
    const y = Math.max(WATER_LEVEL + 0.5, terrainHeightAt(x, z));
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
    const kind: Exclude<ProjectileKind, 'FLAK'> =
      msg.kind === 'GAU8' ||
      msg.kind === 'GSH30' ||
      msg.kind === 'GSH23' ||
      msg.kind === 'BK27' ||
      msg.kind === 'GIAT30'
        ? msg.kind
        : 'CANNON';
    const muzzleVel = kind === 'GAU8' ? 840 : kind === 'BK27' || kind === 'GIAT30' ? 810 : 780;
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
      ttl: kind === 'GAU8' ? 1.7 : 1.5,
    });
    return;
  }

  if (msg.type === 'fire_flak') {
    if (!player.alive || player.unitType !== 'AA_VEHICLE' || room.matchWinner) return;
    const dir = vecNorm(msg.dir);
    room.projectiles.push({
      id: uid('flk'),
      ownerId: player.id,
      team: player.team,
      kind: 'FLAK',
      pos: { ...msg.muzzlePos },
      vel: {
        x: dir.x * 710,
        y: dir.y * 710,
        z: dir.z * 710,
      },
      ttl: 2.2,
    });
    return;
  }

  if (msg.type === 'fire_bomb') {
    const preset = getLoadoutPreset(player.unitType, player.loadoutId);
    if (!player.alive || !preset.bombKind || player.bombs <= 0 || room.matchWinner) {
      return;
    }
    const bombKind: BombKind = preset.bombKind;
    const isStandoff = bombKind === 'AGM-65' || bombKind === 'AGM-86' || bombKind === 'TAURUS';
    player.bombs -= 1;
    room.bombs.push({
      id: uid('bmb'),
      ownerId: player.id,
      team: player.team,
      kind: bombKind,
      pos: { ...msg.pos },
      vel: { ...msg.vel },
      quat: { ...msg.quat },
      speed: isStandoff ? Math.max(255, vecLen(msg.vel)) : 0,
      elapsed: 0,
      ttl: isStandoff ? 28 : 24,
      targetId: msg.targetId ?? null,
    });
    return;
  }

  if (msg.type === 'fire_missile') {
    if (!player.alive || room.matchWinner) return;
    const preset = getLoadoutPreset(player.unitType, player.loadoutId);
    const seeker: MissileSeekerKind = msg.seeker === 'RADAR' ? 'RADAR' : 'IR';
    let fireKind: MissileKind = preset.irMissileKind;
    if (seeker === 'RADAR' && msg.kind !== 'SAM') {
      if (player.radarMissiles <= 0 || !preset.radarMissileKind) return;
      player.radarMissiles -= 1;
      fireKind = preset.radarMissileKind;
    } else {
      if (player.missiles <= 0) return;
      player.missiles -= 1;
      fireKind = player.unitType === 'AA_VEHICLE' ? 'SAM' : preset.irMissileKind;
    }

    const forward = rotateVecByQuat({ x: 0, y: 0, z: -1 }, msg.quat);
    const startSpeed =
      seeker === 'RADAR' ? Math.max(380, player.speed + 180) : Math.max(330, player.speed + 140);
    const maxSpeed =
      fireKind === 'R-33'
        ? 650
        : fireKind === 'METEOR'
          ? 635
          : fireKind === 'R-77'
            ? 585
            : fireKind === 'R-40TD'
              ? 520
              : seeker === 'RADAR'
                ? 560
                : 485;
    const maxTurnRate =
      fireKind === 'AIM-9X' || fireKind === 'R-73' || fireKind === 'IRIS-T' || fireKind === 'MICA-IR'
        ? 4.4
        : fireKind === 'R-33'
          ? 2.4
          : fireKind === 'METEOR'
            ? 3.5
            : 3.3;
    const dmg = fireKind === 'R-33' ? 80 : seeker === 'RADAR' ? 74 : 68;
    const maxTtl = fireKind === 'R-33' || fireKind === 'METEOR' ? 15.0 : seeker === 'RADAR' ? 12.0 : 8.5;

    room.missiles.push({
      id: uid('msl'),
      ownerId: player.id,
      team: player.team,
      kind: fireKind,
      seeker,
      targetId: msg.targetId,
      pos: { ...msg.launchPos },
      quat: { ...msg.quat },
      vel: {
        x: forward.x * startSpeed,
        y: forward.y * startSpeed,
        z: forward.z * startSpeed,
      },
      speed: startSpeed,
      maxSpeed,
      maxTurnRate,
      boostTime: fireKind === 'METEOR' ? 4.2 : seeker === 'RADAR' ? 3.2 : 2.5,
      damage: dmg,
      ttl: maxTtl,
      maxTtl,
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
        });
      }
    }
    return;
  }

  if (msg.type === 'deploy_flare') {
    if (!player.alive || player.flares <= 0) return;
    player.flares -= 1;
    room.flares.push({
      id: uid('flr'),
      ownerId: player.id,
      pos: { ...msg.pos },
      vel: { ...msg.vel },
      ttl: 3.5,
    });
    return;
  }

  if (msg.type === 'deploy_chaff') {
    if (!player.alive || player.chaff <= 0) return;
    player.chaff -= 1;
    room.chaff.push({
      id: uid('chf'),
      ownerId: player.id,
      pos: { ...msg.pos },
      vel: { ...msg.vel },
      ttl: 4.5,
    });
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
  if (Array.isArray(msg.botUnitsBlue) && msg.botUnitsBlue.length > 0) {
    room.botUnitsBlue = msg.botUnitsBlue.slice(0, 4).map((u) => normalizeFlyableUnitType(u));
  }
  if (Array.isArray(msg.botUnitsRed) && msg.botUnitsRed.length > 0) {
    room.botUnitsRed = msg.botUnitsRed.slice(0, 4).map((u) => normalizeFlyableUnitType(u));
  }

  const playersList = Array.from(room.players.values()).filter((p) => !p.isBot);
  const blueCount = playersList.filter((p) => p.team === 'BLUE').length;
  const redCount = playersList.filter((p) => p.team === 'RED').length;
  const assignedTeam: TeamId = msg.team || (blueCount <= redCount ? 'BLUE' : 'RED');
  const unitType = normalizeUnitType(msg.unitType);
  const runwayIndex = Number.isFinite(msg.runwayIndex) ? Number(msg.runwayIndex) : 0;

  const callsign =
    (msg.callsign || 'FALCON-1')
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 14) || 'FALCON-1';

  const airPose = getRunwaySpawnPose(assignedTeam, runwayIndex, playersList.length, room.runwayHp);
  const aaPose = getAaSpawnPose(assignedTeam, playersList.length);
  const spec = getUnitSpec(unitType, msg.loadoutId);

  const player: ServerPlayer = {
    id: uid('ply'),
    callsign,
    team: assignedTeam,
    unitType,
    loadoutId: spec.loadoutId,
    isBot: false,
    alive: true,
    onGround: true,
    gearDown: unitType !== 'AA_VEHICLE',
    stealthLowAlt: false,
    refueling: false,
    groundedByRunway: unitType !== 'AA_VEHICLE' && airPose.allDestroyed,
    respawnTimer: 0,
    hp: spec.maxHp,
    maxHp: spec.maxHp,
    fuel: spec.maxFuel,
    maxFuel: spec.maxFuel,
    gLoad: 1.0,
    pos: unitType === 'AA_VEHICLE' ? aaPose.pos : airPose.pos,
    quat: airPose.quat,
    vel: { x: 0, y: 0, z: 0 },
    speed: 0,
    throttle: 0,
    afterburner: false,
    missiles: spec.maxMissiles,
    maxMissiles: spec.maxMissiles,
    radarMissiles: spec.maxRadarMissiles,
    maxRadarMissiles: spec.maxRadarMissiles,
    bombs: spec.maxBombs,
    maxBombs: spec.maxBombs,
    flares: spec.maxFlares,
    maxFlares: spec.maxFlares,
    chaff: spec.maxChaff,
    maxChaff: spec.maxChaff,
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

  room.players.set(player.id, player);
  reconcileRoomBots(room);

  transport.sendToPlayer(player.id, {
    type: 'welcome',
    playerId: player.id,
    roomId: room.roomId,
    mode: room.mode,
    team: player.team,
    unitType: player.unitType,
    loadoutId: player.loadoutId,
    state: buildStatePayload(room),
    killFeed: room.killFeed,
    shootdownLog: room.shootdownLog,
  });

  return player;
}
