import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  ARENA_RADIUS,
  BOMB_DRAG,
  BOMB_GRAVITY,
  LOW_ALT_STEALTH_AGL,
  MAX_ALTITUDE,
  MAX_BASE_HP,
  WATER_LEVEL,
  getAircraftFlightSpecs,
  getGameModeMeta,
  getLoadoutPreset,
  getMapRunways,
  getMapSpec,
  getWeaponNameKo,
  getWeaponShortKo,
  isAfterburnerCapableUnit,
  isAircraftUnit,
  isOverRunway,
  terrainHeightAt,
  type BombKind,
  type BotAssignmentMode,
  type CannonWeaponName,
  type FacilitySnapshot,
  type GameMode,
  type HudMasterMode,
  type KillFeedItem,
  type LoadoutId,
  type MapId,
  type MissileKind,
  type MissileSeekerKind,
  type MissileSnapshot,
  type PlayerSnapshot,
  type ProjectileKind,
  type RoomStatePayload,
  type RunwayStatusSnapshot,
  type SectorSnapshot,
  type TeamId,
  type UnitType,
  type Vec3,
  type VehicleSnapshot,
  type WarStatusSnapshot,
  type WeaponName,
  type AircraftModConfig,
  type AiDifficulty,
  type AircraftPartHealth,
  type CampaignTheaterState,
  type RwrWarningKind,
  type TimeOfDay,
  type WeatherMode,
  type WingmanOrder,
  addPilotCredits,
  getPilotCredits,
  getEffectiveFlightSpecs,
  getEffectiveLoadoutPreset,
  getTacticalRoleLabelKo,
  isModActiveForUnit,
  loadSavedMod,
} from '../shared/protocol';
import { getCannonKindForUnit, isStandoffBomb } from '../shared/simTypes';
import { createFullPartHealth, derivePartFlightEffects, PART_LABELS_KO } from '../shared/damageModel';
import {
  RADAR_SCALE_STEPS_KM,
  RADAR_TRACK_MEMORY_SEC,
  analyzeRwrEnvironment,
  computeDlzMetrics,
  computeRadarDetection,
  getRadarScanHalfAngleDeg,
  type RwrEmitterInput,
} from '../shared/radarSystem';
import {
  computeAirDensityRatio,
  stepFixedWingFlight,
  type AerodynamicInput,
  type FlightPhysicsState,
} from '../shared/flightPhysics';
import { loadFalconTextures, type FalconTextures } from './falconModel';
import { loadA10Textures, type A10Textures } from './a10Model';
import { createUnifiedAircraftRig, type UnifiedAirRig } from './aircraftModels';
import {
  buildCompositeAgmGeometry,
  buildCompositeBombGeometry,
  getBombReleaseOffsetLocal,
} from './aircraftPartHelpers';
import {
  createCockpitInterior,
  updateCockpitInterior,
  type CockpitInteriorRig,
  type CockpitMfdBlip,
} from './cockpitInterior';
import {
  createAaVehicleModel,
  updateAaVehicleRig,
  type AaVehicleRig,
} from './aaVehicleModel';
import { CombatEffectsPool } from './effectsPool';
import { createWorld, type WorldHandles } from './world';
import { FlightAudioEngine } from './audio';
import { MultiplayerClient } from '../net/multiplayerClient';

export type CameraMode = 'CHASE' | 'COCKPIT' | 'TACTICAL';
export type GamePhase = 'TITLE' | 'PLAYING' | 'PAUSED';

export interface TouchInputState {
  active: boolean;
  pitch: number;
  roll: number;
  yaw: number;
  throttleTarget: number | null;
  afterburner: boolean;
  firingCannon: boolean;
  brake: boolean;
  zoom: boolean;
}

export type TouchAction =
  | 'FIRE_IR'
  | 'FIRE_RADAR'
  | 'FIRE_BOMB'
  | 'FLARE'
  | 'CHAFF'
  | 'CYCLE_TARGET'
  | 'CYCLE_GROUND'
  | 'TOGGLE_GEAR'
  | 'TOGGLE_VTOL'
  | 'TOGGLE_ECM'
  | 'TOGGLE_RADAR_EMITTING'
  | 'CYCLE_FLAPS'
  | 'TOGGLE_AIRBRAKE'
  | 'CYCLE_CAMERA'
  | 'TOGGLE_MAP'
  | 'PAUSE'
  | 'CYCLE_RADAR_MODE'
  | 'TOGGLE_RADAR_DISPLAY'
  | 'TOGGLE_MUTE';

export interface TargetIndicator {
  id: string;
  callsign: string;
  team: TeamId;
  kind: 'JET' | 'AA' | 'SAM' | 'FACILITY';
  unitType: UnitType;
  x: number;
  y: number;
  onScreen: boolean;
  distance: number;
  hp: number;
  stealthLowAlt: boolean;
  isLocked: boolean;
  lockProgress: number;
  radarLockProgress: number;
  leadX: number;
  leadY: number;
  leadVisible: boolean;
  beyondRadar?: boolean;
  detectSource?: 'VISUAL' | 'RADAR' | 'DATALINK';
}

export type RadarFcrMode = 'TWS' | 'RWS' | 'STT' | 'GMT';
export type RadarDisplayMode = 'BSCOPE' | 'PPI';

export interface RadarBlip {
  id: string;
  team: TeamId;
  kind: 'JET' | 'AA' | 'SAM' | 'RUNWAY' | 'CARRIER' | 'FACILITY';
  dx: number;
  dz: number;
  isLocked: boolean;
  callsign?: string;
  unitType?: UnitType;
  relAzimuthDeg: number;
  rangeMeters: number;
  altMeters: number;
  altDiffM?: number;
  speedMps: number;
  closureKts: number;
  headingRelDeg: number;
  viaAwacs?: boolean;
  beyondRadar?: boolean;
  staleAlpha?: number;
  notched?: boolean;
  jammed?: boolean;
  trackState?: 'SEARCH' | 'TRACK' | 'LOCK';
}

export interface RwrThreat {
  id: string;
  relAngleDeg: number;
  seeker: MissileSeekerKind;
  incoming: boolean;
  warningKind?: RwrWarningKind;
  emitterLabel?: 'R' | 'I' | 'S' | 'A';
}

export interface EnemyBaseMarker {
  x: number;
  y: number;
  onScreen: boolean;
  distance: number;
  hp: number;
  maxHp: number;
  radarDx: number;
  radarDz: number;
}

export interface CcipMarker {
  x: number;
  y: number;
  visible: boolean;
  safe: boolean;
  onTarget: boolean;
  etaSec: number;
  distance: number;
  clamped: boolean;
}

export interface BombFallLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  safe: boolean;
  onTarget: boolean;
}

export interface DlzInfo {
  rMax: number;
  rNe: number;
  rMin: number;
  range: number;
  closureKt: number;
  aspect: 'HOT' | 'FLANK' | 'COLD';
  inRange: boolean;
}

export interface FriendlyRunwayMarker {
  x: number;
  y: number;
  onScreen: boolean;
  distance: number;
  labelKo: string;
}

export interface FlightPathMarker {
  x: number;
  y: number;
  visible: boolean;
}

export interface CombatEventBanner {
  text: string;
  subtext: string;
  tone: 'hit' | 'kill' | 'base';
  alpha: number;
}

export interface HudTelemetry {
  phase: GamePhase;
  cameraMode: CameraMode;
  gameMode: GameMode;
  mapId: MapId;
  botAssignmentMode: BotAssignmentMode;
  scoreLimit: number;
  masterMode: HudMasterMode;
  unitType: UnitType;
  loadoutId: LoadoutId;
  cannonWeapon: CannonWeaponName;
  irMissileKind: MissileKind;
  radarMissileKind: MissileKind | null;
  bombKind: BombKind | null;
  onGround: boolean;
  gearDown: boolean;
  vtolCapable: boolean;
  vtolHover: boolean;
  wingSweep: number;
  awacsLinked: boolean;
  carrierArrested: boolean;
  stallWarning: boolean;
  takeoffBlocked: boolean;
  mapOpen: boolean;
  stealthLowAlt: boolean;
  invertPitch: boolean;
  aaZoom: boolean;
  pointerLocked: boolean;
  connectionStatus: 'connecting' | 'connected' | 'disconnected';
  pingMs: number;
  roomId: string;
  playerId: string;
  callsign: string;
  team: TeamId;
  alive: boolean;
  respawnTimer: number;
  killCamActive: boolean;
  killerCallsign: string | null;
  killerUnitType: UnitType | null;
  killerWeapon: WeaponName | null;
  hp: number;
  maxHp: number;
  speedKnots: number;
  speedKmh: number;
  speedMph: number;
  mach: number;
  altitudeMeters: number;
  aglMeters: number;
  vsiMps: number;
  aoaDeg: number;
  headingDeg: number;
  pitchDeg: number;
  rollDeg: number;
  turretAzimuthDeg: number;
  turretElevationDeg: number;
  gLoad: number;
  peakG: number;
  maxPosG: number;
  maxNegG: number;
  fuelPct: number;
  fuelKg: number;
  maxFuelKg: number;
  bingoFuel: boolean;
  engineFlameout: boolean;
  fuelJettison: boolean;
  refueling: boolean;
  throttle: number;
  afterburner: boolean;
  cannonHeat: number;
  cannonOverheated: boolean;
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
  matchWinnerCallsign: string | null;
  matchWinReason:
    | 'BASE_DESTROYED'
    | 'AIR_SUPERIORITY'
    | 'WAR_VICTORY'
    | 'CARRIER_SUNK'
    | 'SURVIVAL_VICTORY'
    | 'SURVIVAL_DEFEAT'
    | null;
  lockedTargetId: string | null;
  lockedTargetCallsign: string | null;
  lockProgress: number;
  radarLockedTargetId: string | null;
  radarLockProgress: number;
  selectedTargetId: string | null;
  groundTargetId: string | null;
  dlz: DlzInfo | null;
  missileWarning: boolean;
  rwrWarningKind: RwrWarningKind;
  incomingSeeker: MissileSeekerKind;
  terrainWarning: boolean;
  hitFlash: number;
  combatBanner: CombatEventBanner | null;
  flightPath: FlightPathMarker | null;
  enemyBase: EnemyBaseMarker | null;
  friendlyRunway: FriendlyRunwayMarker | null;
  ccip: CcipMarker | null;
  bombFallLine: BombFallLine | null;
  targets: TargetIndicator[];
  radarBlips: RadarBlip[];
  radarMode: RadarFcrMode;
  radarDisplayMode: RadarDisplayMode;
  radarRangeMeters: number;
  radarSweepDeg: number;
  radarJammed?: boolean;
  radarScanHalfDeg?: number;
  mouseAimX?: number;
  mouseAimY?: number;
  mouseAimActive?: boolean;
  pilotCredits: number;
  sessionCreditsEarned: number;
  rwrThreats: RwrThreat[];
  tacticalRoleKo: string;
  parts: AircraftPartHealth;
  gStamina: number;
  engineTemp: number;
  iasSpeedKnots: number;
  iasSpeedKmh: number;
  stalled: boolean;
  isGliding?: boolean;
  glideRatio?: number;
  updraftMps?: number;
  fuelLeaking: boolean;
  ecmActive: boolean;
  radarEmitting: boolean;
  flapsLevel: 0 | 1 | 2;
  airbrake: boolean;
  wingmanOrder: WingmanOrder;
  wingmanCount: number;
  aiDifficulty: AiDifficulty;
  weather: WeatherMode;
  timeOfDay: TimeOfDay;
  survivalWave: number;
  survivalEnemiesLeft: number;
  campaignTheater?: CampaignTheaterState;
  playerPos: Vec3;
  players: PlayerSnapshot[];
  vehicles: VehicleSnapshot[];
  missilesList: MissileSnapshot[];
  killFeed: KillFeedItem[];
  shootdownLog: KillFeedItem[];
  muted: boolean;
}

interface RemoteJetEntity {
  id: string;
  team: TeamId;
  unitType: UnitType;
  rig: UnifiedAirRig;
  targetPos: THREE.Vector3;
  targetQuat: THREE.Quaternion;
  vel: THREE.Vector3;
  alive: boolean;
  hp: number;
  maxHp: number;
  parts?: AircraftPartHealth;
  onGround: boolean;
  gearDown: boolean;
  gearAmount: number;
  vtolHover: boolean;
  wingSweep: number;
  missiles: number;
  radarMissiles: number;
  bombs: number;
  throttle: number;
  afterburner: boolean;
  airbrake: boolean;
  pitchInput: number;
  rollInput: number;
  yawInput: number;
  trailTimer: number;
}

interface RemoteVehicleEntity {
  id: string;
  team: TeamId;
  unitKind?: 'SPAAG' | 'TANK' | 'APC';
  rig: AaVehicleRig;
  targetPos: THREE.Vector3;
  targetHeading: number;
  targetTurretYaw: number;
  targetTurretPitch: number;
  wheelSpin: number;
  speed: number;
  missiles: number;
  alive: boolean;
}

const DEFAULT_WAR_STATUS: WarStatusSnapshot = {
  blueWarPoints: 0,
  redWarPoints: 0,
  warTargetPoints: 1200,
  warProgress: 0,
  blueRunwayOperational: true,
  redRunwayOperational: true,
  blueCarrierOperational: true,
  redCarrierOperational: true,
  blueRadarActive: true,
  redRadarActive: true,
  blueAwacsActive: false,
  redAwacsActive: false,
  blueFuelDepotActive: true,
  redFuelDepotActive: true,
  blueHangarActive: true,
  redHangarActive: true,
  blueTowerActive: true,
  redTowerActive: true,
  blueCommandAlive: true,
  redCommandAlive: true,
};

// Pre-allocated scratch math objects (zero GC in animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _up = new THREE.Vector3();
const _right = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _qPitch = new THREE.Quaternion();
const _qRoll = new THREE.Quaternion();
const _qYaw = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _dummy = new THREE.Object3D();

export class AerialCombatEngine {
  private container: HTMLElement;
  private onHudUpdate: (hud: HudTelemetry) => void;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private isSoftwareGl = false;
  private maxAniso = 4;
  private textures: FalconTextures | null = null;
  private a10Textures: A10Textures | null = null;
  private world: WorldHandles | null = null;
  private audio = new FlightAudioEngine();
  private net: MultiplayerClient;
  private effects!: CombatEffectsPool;

  private localAirRig: UnifiedAirRig | null = null;
  private localAirRigUnit: UnitType | null = null;
  private localAirRigTeam: TeamId | null = null;
  private cockpitInterior: CockpitInteriorRig | null = null;
  private localAaRig: AaVehicleRig | null = null;
  private localAaRigTeam: TeamId | null = null;
  private showcaseRig: UnifiedAirRig | null = null;
  private remoteJets = new Map<string, RemoteJetEntity>();
  private remoteVehicles = new Map<string, RemoteVehicleEntity>();

  private bombImpactGroup!: THREE.Group;
  private bombImpactOuterRing!: THREE.Mesh;
  private bombImpactInnerRing!: THREE.Mesh;
  private bombImpactCrossA!: THREE.Mesh;
  private bombImpactCrossB!: THREE.Mesh;
  private bombImpactBeacon!: THREE.Mesh;

  private tracerPool!: THREE.InstancedMesh;
  private missilePool!: THREE.InstancedMesh;
  private bombPool!: THREE.InstancedMesh;
  private agmPool!: THREE.InstancedMesh;
  private flarePool!: THREE.InstancedMesh;
  private chaffPool!: THREE.InstancedMesh;

  private frameId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private hitstopTimer = 0;
  private cameraShake = 0;
  private hudEmitTimer = 0;
  private netSyncTimer = 0;
  private localTrailTimer = 0;
  private stallAudioCooldown = 0;
  private bombDropCount = 0;
  private disposed = false;

  // Game & Unit State
  private phase: GamePhase = 'TITLE';
  private cameraMode: CameraMode = 'CHASE';
  private gameMode: GameMode = 'TOTAL_WAR';
  private currentMapId: MapId = 'ISLAND';
  private botAssignmentMode: BotAssignmentMode = 'RANDOM';
  private scoreLimit = 75;
  private unitType: UnitType = 'F16';
  private loadoutId: LoadoutId = 'F16_CAP';
  private runwayIndex = 0;
  private invertPitch = false;
  private aaZoom = false;
  private mapOpen = false;
  private takeoffBlocked = false;
  private pointerLocked = false;
  private connectionStatus: 'connecting' | 'connected' | 'disconnected' = 'disconnected';
  private pingMs = 0;
  private roomId = 'ALPHA-1';
  private callsign = 'FALCON-1';
  private playerId = '';
  private team: TeamId = 'BLUE';

  // Flight State
  private playerPos = new THREE.Vector3(0, 14, 6800);
  private playerQuat = new THREE.Quaternion();
  private playerVel = new THREE.Vector3(0, 0, 0);
  private speed = 0;
  private throttle = 0;
  private afterburner = false;
  private customMod: AircraftModConfig | null = null;
  private onGround = true;
  private manualGearDown = true;
  private gearAmount = 1.0;
  private vtolHover = false;
  private wingSweep = 0;
  private awacsLinked = false;
  private carrierArrested = false;
  private stallWarning = false;
  private isGliding = false;
  private glideRatio = 10;
  private updraftMps = 0;
  private fuel = 3200;
  private maxFuel = 3200;
  private gLoad = 1.0;
  private peakG = 1.0;
  private vsiMps = 0;
  private aoaDeg = 0;
  private bingoAlertCooldown = 0;
  private refueling = false;
  private firingCannonLocal = false;
  private parts: AircraftPartHealth = createFullPartHealth();
  private gStamina = 100;
  private engineTemp = 420;
  private iasSpeed = 0;
  private fuelLeaking = false;
  private fuelJettison = false;
  private ecmActive = false;
  private radarEmitting = true;
  private flapsLevel: 0 | 1 | 2 = 0;
  private airbrake = false;
  private ctrlAirbrakeHoldTime = 0;
  private ctrlAutoAirbrake = false;
  private overGDamageAccum = 0;
  private lastCockpitRadarBlips: CockpitMfdBlip[] = [];
  private lastCockpitHeadingDeg = 0;
  private lastCockpitPitchDeg = 0;
  private lastCockpitRollDeg = 0;
  private lastCockpitTerrainWarning = false;

  // Environment & Squadron State
  private aiDifficulty: AiDifficulty = 'VETERAN';
  private weather: WeatherMode = 'CLEAR';
  private timeOfDay: TimeOfDay = 'DAY';
  private appliedEnvKey = 'CLEAR:DAY';
  private wingmanOrder: WingmanOrder = 'FOLLOW';
  private survivalWave = 0;
  private survivalEnemiesLeft = 0;
  private campaignTheater: CampaignTheaterState | undefined = undefined;

  // AA Armored Vehicle State
  private aaHeading = 0;
  private aaTurretYaw = 0;
  private aaTurretPitch = 0.25;
  private aaWheelSpin = 0;
  private aaRecoil = 0;
  private aaBarrelToggle = false;

  // Shared Combat State
  private alive = true;
  private respawnTimer = 0;
  private killerId: string | null = null;
  private killerCallsign: string | null = null;
  private killerUnitType: UnitType | null = null;
  private killerWeapon: WeaponName | null = null;
  private hp = 102;
  private maxHp = 102;
  private missiles = 4;
  private maxMissiles = 4;
  private radarMissiles = 2;
  private maxRadarMissiles = 2;
  private bombs = 0;
  private maxBombs = 0;
  private flares = 10;
  private maxFlares = 10;
  private chaff = 10;
  private maxChaff = 10;
  private kills = 0;
  private deaths = 0;
  private score = 0;
  private blueScore = 0;
  private redScore = 0;
  private blueBaseHp = MAX_BASE_HP;
  private redBaseHp = MAX_BASE_HP;
  private maxBaseHp = MAX_BASE_HP;
  private runways: RunwayStatusSnapshot[] = [];
  private facilities: FacilitySnapshot[] = [];
  private sectors: SectorSnapshot[] = [];
  private warStatus: WarStatusSnapshot = { ...DEFAULT_WAR_STATUS };
  private matchWinner: TeamId | null = null;
  private matchWinnerCallsign: string | null = null;
  private matchWinReason:
    | 'BASE_DESTROYED'
    | 'AIR_SUPERIORITY'
    | 'WAR_VICTORY'
    | 'CARRIER_SUNK'
    | 'SURVIVAL_VICTORY'
    | 'SURVIVAL_DEFEAT'
    | null = null;

  private cannonHeat = 0;
  private cannonOverheated = false;
  private cannonCooldown = 0;
  private missileFireCooldown = 0;
  private radarMissileCooldown = 0;
  private bombCooldown = 0;
  private flareCooldown = 0;
  private chaffCooldown = 0;
  private hitFlash = 0;
  private missileWarningTimer = 0;
  private rwrWarningKind: RwrWarningKind = 'LAUNCH';
  private incomingSeeker: MissileSeekerKind = 'IR';
  private activeWarningPos: { x: number; y: number; z: number } | null = null;

  private combatBanner: { text: string; subtext: string; tone: 'hit' | 'kill' | 'base'; timer: number } | null = null;

  private lockedTargetId: string | null = null;
  private lockProgress = 0;
  private radarLockedTargetId: string | null = null;
  private radarLockProgress = 0;
  private preferredTargetId: string | null = null;
  private groundTargetId: string | null = null;
  private preferredGroundId: string | null = null;

  private sessionCreditsEarned = 0;
  private radarMode: RadarFcrMode = 'TWS';
  private radarDisplayMode: RadarDisplayMode = 'BSCOPE';
  private readonly radarScaleStepsKm = RADAR_SCALE_STEPS_KM;
  private radarScaleIdx = 1;
  private radarSweepDeg = 0;
  private radarSweepDir = 1;
  private radarJammed = false;
  private radarTrackMemory = new Map<
    string,
    {
      blip: RadarBlip;
      lastSeenAt: number;
    }
  >();

  private serverPlayers: PlayerSnapshot[] = [];
  private serverVehicles: RoomStatePayload['vehicles'] = [];
  private serverProjectiles: RoomStatePayload['projectiles'] = [];
  private serverMissiles: RoomStatePayload['missiles'] = [];
  private serverBombs: RoomStatePayload['bombs'] = [];
  private serverFlares: RoomStatePayload['flares'] = [];
  private serverChaff: RoomStatePayload['chaff'] = [];
  private killFeed: KillFeedItem[] = [];
  private shootdownLog: KillFeedItem[] = [];

  // Inputs — early-version direct decaying delta mouse flight (locked OR unlocked relative delta)
  private heldKeys = new Set<string>();
  private mouseFire = false;
  private lastMouseX: number | null = null;
  private lastMouseY: number | null = null;
  private mousePitchImpulse = 0;
  private mouseRollImpulse = 0;
  private touchMode = false;
  private touchInput: TouchInputState = {
    active: false,
    pitch: 0,
    roll: 0,
    yaw: 0,
    throttleTarget: null,
    afterburner: false,
    firingCannon: false,
    brake: false,
    zoom: false,
  };

  private smoothPitch = 0;
  private smoothRoll = 0;
  private smoothYaw = 0;
  private cameraInitialized = false;

  constructor(container: HTMLElement, onHudUpdate: (hud: HudTelemetry) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    this.net = new MultiplayerClient({
      onWelcome: (playerId, roomId, mode, mapId, team, unitType, loadoutId, state, killFeed, shootdownLog) => {
        this.playerId = playerId;
        this.roomId = roomId;
        this.gameMode = mode;
        this.ensureWorldForMap(mapId);
        this.team = team;
        this.unitType = unitType;
        this.loadoutId = loadoutId;
        this.killFeed = killFeed;
        this.shootdownLog = shootdownLog;
        this.applyServerState(state, true);
        this.rebuildLocalRigs(team);
      },
      onState: (state) => {
        this.applyServerState(state, false);
      },
      onHit: (msg) => {
        if (msg.attackerId === this.playerId) {
          this.audio.playHitMarker();
          this.hitFlash = 1.0;
          const isSam = msg.victimId.startsWith('sam-') || msg.victimId.startsWith('msl-');
          const fac = this.facilities.find((f) => f.id === msg.victimId);
          const isBase = Boolean(fac) || msg.victimId.includes('BASE') || msg.victimId.includes('MAIN');
          const crGain = isSam
            ? 120
            : isBase
              ? Math.max(25, Math.round(msg.damage * 2.5))
              : Math.max(30, Math.round(msg.damage * 4));
          addPilotCredits(crGain);
          this.sessionCreditsEarned += crGain;
          this.combatBanner = {
            text: isSam
              ? 'SAM 요격 성공'
              : fac
                ? `${fac.labelKo} 타격`
                : isBase
                  ? '시설 타격'
                  : msg.damage >= 55
                    ? '치명타'
                    : '명중',
            subtext: `${getWeaponShortKo(msg.weapon)} +${crGain.toLocaleString()} CR`,
            tone: isSam ? 'kill' : isBase ? 'base' : 'hit',
            timer: 1.5,
          };
        }
        if (msg.victimId === this.playerId) {
          this.cameraShake = Math.min(1.5, this.cameraShake + 0.55);
          if (msg.damagedPart && msg.damage >= 16) {
            this.combatBanner = {
              text: `${PART_LABELS_KO[msg.damagedPart]} 피격 손상`,
              subtext: `${getWeaponShortKo(msg.weapon)} (-${Math.round(msg.damage)}%)`,
              tone: 'base',
              timer: 1.4,
            };
          }
        }
        this.effects.spawnBurst(msg.pos.x, msg.pos.y, msg.pos.z, 12, 0xffaa33, 45);
      },
      onExplosion: (msg) => {
        if (msg.scale >= 2.2) {
          this.effects.spawnBombExplosion(msg.pos.x, msg.pos.y, msg.pos.z, msg.scale);
        } else {
          this.effects.spawnBurst(msg.pos.x, msg.pos.y, msg.pos.z, 36, 0xff6b2b, 115 * msg.scale, 1.15);
          this.effects.spawnBurst(msg.pos.x, msg.pos.y, msg.pos.z, 18, 0x3b3f46, 55 * msg.scale, 1.3);
          this.effects.spawnShockwave(msg.pos.x, msg.pos.y, msg.pos.z, msg.scale);
        }
        const dist = this.playerPos.distanceTo(_v1.set(msg.pos.x, msg.pos.y, msg.pos.z));
        if (dist < 3400) {
          this.audio.playExplosion();
          this.cameraShake = Math.min(2.2, this.cameraShake + (1 - dist / 3400) * Math.min(1.8, 0.8 + msg.scale * 0.25));
        }
        if (msg.victimId && msg.victimId !== this.playerId && dist < 950) {
          this.hitstopTimer = 0.04;
        }
      },
      onFlakBurst: (msg) => {
        this.effects.spawnFlakCloud(msg.pos.x, msg.pos.y, msg.pos.z);
      },
      onKill: (event) => {
        this.killFeed = [event, ...this.killFeed].slice(0, 8);
        this.shootdownLog = [event, ...this.shootdownLog].slice(0, 40);
        if (event.victimId === this.playerId) {
          if (event.killerId && event.killerId !== this.playerId) {
            this.killerId = event.killerId;
            this.killerCallsign = event.killerCallsign || null;
            this.killerUnitType = event.killerUnitType || null;
            this.killerWeapon = event.weapon;
            this.cameraInitialized = false;
          } else {
            this.killerId = null;
            this.killerCallsign = null;
            this.killerUnitType = null;
            this.killerWeapon = null;
          }
        }
        if (event.killerId === this.playerId && event.victimId !== this.playerId) {
          const fac = this.facilities.find((f) => f.id === event.victimId);
          let killCr = 2200;
          if (fac) {
            killCr =
              fac.kind === 'CARRIER'
                ? 8000
                : fac.kind === 'COMMAND' || fac.kind === 'AIRBASE'
                  ? 6000
                  : fac.kind === 'RUNWAY' || fac.kind === 'FLEET'
                    ? 4000
                    : 2500;
          } else if (event.victimUnitType === 'AA_VEHICLE') {
            killCr = 1200;
          } else if (event.victimUnitType) {
            const cls = getAircraftFlightSpecs(event.victimUnitType).aircraftClass;
            killCr =
              cls === 'BOMBER' || cls === 'SUPPORT'
                ? 3500
                : cls === 'AIR_SUPERIORITY' || cls === 'INTERCEPTOR'
                  ? 2800
                  : 2200;
          }
          addPilotCredits(killCr);
          this.sessionCreditsEarned += killCr;
          this.combatBanner = {
            text: fac ? '전략 시설 파괴' : '목표 격파',
            subtext: `${event.victimCallsign} [${getWeaponShortKo(event.weapon)}] +${killCr.toLocaleString()} CR`,
            tone: 'kill',
            timer: 2.6,
          };
        }
      },
      onMatchOver: (msg) => {
        if (!this.matchWinner) {
          const bonus = msg.winner === this.team ? 5000 : this.score > 0 || this.kills > 0 ? 1500 : 0;
          if (bonus > 0) {
            addPilotCredits(bonus);
            this.sessionCreditsEarned += bonus;
          }
        }
        this.matchWinner = msg.winner;
        this.matchWinnerCallsign = msg.killerCallsign;
        this.matchWinReason = msg.reason;
        this.unlockMouse();
        this.heldKeys.clear();
        this.mouseFire = false;
        this.audio.updateFlightLoop(false, 0, false, 0, false, false);
        this.emitHud();
      },
      onLockWarning: (msg) => {
        const wKind: RwrWarningKind = msg.warningKind || 'LAUNCH';
        // Never overwrite an active LAUNCH alert with lower-priority SCAN/TRACK
        if (this.missileWarningTimer > 0 && this.rwrWarningKind === 'LAUNCH' && wKind !== 'LAUNCH') {
          return;
        }
        this.rwrWarningKind = wKind;
        this.missileWarningTimer = wKind === 'SCAN' ? 1.15 : wKind === 'TRACK' ? 1.85 : 2.8;
        this.incomingSeeker = msg.seeker;
        this.activeWarningPos = msg.attackerPos;
      },
      onStatusChange: (status, pingMs) => {
        this.connectionStatus = status;
        this.pingMs = pingMs;
      },
    });

    this.initScene();
    this.bindEvents();
  }

  private initScene(): void {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) {
      this.isSoftwareGl = true;
    } else {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      this.isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    }

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(
      this.container.clientWidth || window.innerWidth,
      this.container.clientHeight || window.innerHeight,
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      62,
      (this.container.clientWidth || window.innerWidth) /
        (this.container.clientHeight || window.innerHeight),
      0.4,
      85000,
    );

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const hemi = new THREE.HemisphereLight(0xbbe0ff, 0x3b4d3f, 0.72);
    this.hemiLight = hemi;
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1d6, 2.1);
    sun.position.set(3200, 4800, 2600);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 200;
    sun.shadow.camera.far = 14000;
    const d = 3200;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.sunLight = sun;
    this.scene.add(sun);

    const rimLight = new THREE.DirectionalLight(0x8bc6fc, 0.55);
    rimLight.position.set(-2400, 1200, -2800);
    this.rimLight = rimLight;
    this.scene.add(rimLight);

    this.world = createWorld(this.scene, this.currentMapId, this.isSoftwareGl, this.maxAniso);
    this.applySceneEnvironment(this.weather, this.timeOfDay, true);
    this.effects = new CombatEffectsPool(this.scene);

    this.cockpitInterior = createCockpitInterior();
    this.cockpitInterior.root.visible = false;
    this.scene.add(this.cockpitInterior.root);

    // Pooled instanced projectiles, missiles, bombs, flares, and chaff
    const tracerGeo = new THREE.CylinderGeometry(0.22, 0.22, 13, 6);
    tracerGeo.rotateX(Math.PI / 2);
    const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
    this.tracerPool = new THREE.InstancedMesh(tracerGeo, tracerMat, 240);
    this.tracerPool.frustumCulled = false;
    this.tracerPool.count = 0;
    this.scene.add(this.tracerPool);

    const missileGeo = new THREE.CylinderGeometry(0.2, 0.2, 4.2, 8);
    missileGeo.rotateX(Math.PI / 2);
    const missileMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.4 });
    this.missilePool = new THREE.InstancedMesh(missileGeo, missileMat, 80);
    this.missilePool.frustumCulled = false;
    this.missilePool.count = 0;
    this.scene.add(this.missilePool);

    const bombGeo = buildCompositeBombGeometry();
    const bombMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.48,
      metalness: 0.34,
    });
    this.bombPool = new THREE.InstancedMesh(bombGeo, bombMat, 48);
    this.bombPool.frustumCulled = false;
    this.bombPool.count = 0;
    this.scene.add(this.bombPool);

    const agmGeo = buildCompositeAgmGeometry();
    const agmMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.32,
      metalness: 0.42,
    });
    this.agmPool = new THREE.InstancedMesh(agmGeo, agmMat, 40);
    this.agmPool.frustumCulled = false;
    this.agmPool.count = 0;
    this.scene.add(this.agmPool);

    const flareGeo = new THREE.SphereGeometry(0.88, 8, 8);
    const flareMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
    this.flarePool = new THREE.InstancedMesh(flareGeo, flareMat, 96);
    this.flarePool.frustumCulled = false;
    this.flarePool.count = 0;
    this.scene.add(this.flarePool);

    const chaffGeo = new THREE.BoxGeometry(1.5, 0.45, 1.5);
    const chaffMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.18,
      metalness: 0.92,
      emissive: 0x94a3b8,
      emissiveIntensity: 0.35,
    });
    this.chaffPool = new THREE.InstancedMesh(chaffGeo, chaffMat, 128);
    this.chaffPool.frustumCulled = false;
    this.chaffPool.count = 0;
    this.scene.add(this.chaffPool);

    // 3D Terrain-Projected Bomb Impact Preview Marker
    this.bombImpactGroup = new THREE.Group();
    this.bombImpactGroup.visible = false;

    const outerGeo = new THREE.RingGeometry(52, 62, 40);
    outerGeo.rotateX(-Math.PI / 2);
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.bombImpactOuterRing = new THREE.Mesh(outerGeo, outerMat);

    const innerGeo = new THREE.RingGeometry(12, 16, 28);
    innerGeo.rotateX(-Math.PI / 2);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.bombImpactInnerRing = new THREE.Mesh(innerGeo, innerMat);

    const crossMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.bombImpactCrossA = new THREE.Mesh(new THREE.BoxGeometry(46, 0.8, 3.2), crossMat);
    this.bombImpactCrossB = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.8, 46), crossMat);

    const beaconGeo = new THREE.CylinderGeometry(1.4, 4.2, 150, 12, 1, true);
    beaconGeo.translate(0, 75, 0);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.bombImpactBeacon = new THREE.Mesh(beaconGeo, beaconMat);

    this.bombImpactGroup.add(
      this.bombImpactOuterRing,
      this.bombImpactInnerRing,
      this.bombImpactCrossA,
      this.bombImpactCrossB,
      this.bombImpactBeacon,
    );
    this.scene.add(this.bombImpactGroup);

    // Build initial showcase rig immediately with safe fallback and upgrade once textures load
    this.showcaseRig = createUnifiedAircraftRig(
      'F16',
      'BLUE',
      this.isSoftwareGl,
      this.maxAniso,
      null,
      null,
      false,
      true,
    );
    this.showcaseRig.root.position.set(0, 760, 850);
    this.showcaseRig.root.visible = this.phase === 'TITLE';
    this.scene.add(this.showcaseRig.root);

    void Promise.all([loadFalconTextures(this.maxAniso), loadA10Textures(this.maxAniso)]).then(
      ([f16Textures, a10Textures]) => {
        if (this.disposed) return;
        this.textures = f16Textures;
        this.a10Textures = a10Textures;

        if (this.showcaseRig) {
          this.scene.remove(this.showcaseRig.root);
          this.showcaseRig.dispose();
        }
        this.showcaseRig = createUnifiedAircraftRig(
          'SU35S',
          'BLUE',
          this.isSoftwareGl,
          this.maxAniso,
          f16Textures,
          a10Textures,
          false,
          true,
        );
        this.showcaseRig.root.position.set(0, 760, 850);
        this.showcaseRig.root.visible = this.phase === 'TITLE';
        this.scene.add(this.showcaseRig.root);

        if (this.phase === 'PLAYING') {
          this.rebuildLocalRigs(this.team, true);
        }

        if (!this.isSoftwareGl) {
          this.renderer.compile(this.scene, this.camera);
        }
      },
    );

    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private ensureWorldForMap(mapId: MapId): void {
    if (this.world && this.world.mapId === mapId) return;
    this.currentMapId = mapId;
    if (this.world) {
      this.world.dispose();
      this.world = null;
    }
    this.world = createWorld(this.scene, mapId, this.isSoftwareGl, this.maxAniso);
    this.applySceneEnvironment(this.weather, this.timeOfDay, true);
  }

  private applySceneEnvironment(weather: WeatherMode, timeOfDay: TimeOfDay, force = false): void {
    const key = `${weather}:${timeOfDay}`;
    if (!force && this.appliedEnvKey === key) return;
    this.appliedEnvKey = key;
    if (this.world) {
      this.world.setEnvironment(weather, timeOfDay);
    }
    if (!this.hemiLight || !this.sunLight || !this.rimLight || !this.renderer) return;

    const weatherDim = weather === 'STORM' ? 0.58 : weather === 'OVERCAST' ? 0.78 : 1.0;
    if (timeOfDay === 'NIGHT') {
      this.hemiLight.color.setHex(0x334155);
      this.hemiLight.groundColor.setHex(0x0f172a);
      this.hemiLight.intensity = 0.52 * weatherDim;
      this.sunLight.color.setHex(0x93c5fd);
      this.sunLight.intensity = 0.68 * weatherDim;
      this.sunLight.position.set(-2600, 3200, -2200);
      this.rimLight.color.setHex(0x38bdf8);
      this.rimLight.intensity = 0.35;
      this.renderer.toneMappingExposure = 0.92;
    } else if (timeOfDay === 'DAWN') {
      this.hemiLight.color.setHex(0xfdbba0);
      this.hemiLight.groundColor.setHex(0x3b3338);
      this.hemiLight.intensity = 0.68 * weatherDim;
      this.sunLight.color.setHex(0xffb074);
      this.sunLight.intensity = 1.65 * weatherDim;
      this.sunLight.position.set(4200, 1400, 3000);
      this.rimLight.color.setHex(0x7c93c9);
      this.rimLight.intensity = 0.48;
      this.renderer.toneMappingExposure = 1.04;
    } else {
      this.hemiLight.color.setHex(0xbbe0ff);
      this.hemiLight.groundColor.setHex(0x3b4d3f);
      this.hemiLight.intensity = 0.72 * weatherDim;
      this.sunLight.color.setHex(0xfff1d6);
      this.sunLight.intensity = 2.1 * weatherDim;
      this.sunLight.position.set(3200, 4800, 2600);
      this.rimLight.color.setHex(0x8bc6fc);
      this.rimLight.intensity = 0.55 * weatherDim;
      this.renderer.toneMappingExposure = weather === 'STORM' ? 0.94 : 1.08;
    }
  }

  private rebuildLocalRigs(team: TeamId, force = false): void {
    if (this.unitType === 'AA_VEHICLE') {
      if (this.localAirRig) {
        this.scene.remove(this.localAirRig.root);
        this.localAirRig.dispose();
        this.localAirRig = null;
        this.localAirRigUnit = null;
        this.localAirRigTeam = null;
      }
      if (force || !this.localAaRig || this.localAaRigTeam !== team) {
        if (this.localAaRig) {
          this.scene.remove(this.localAaRig.root);
          this.localAaRig.dispose();
        }
        this.localAaRig = createAaVehicleModel(team, this.isSoftwareGl);
        this.localAaRigTeam = team;
        this.scene.add(this.localAaRig.root);
      }
      this.syncLocalRigVisibility();
      return;
    }

    if (this.localAaRig) {
      this.scene.remove(this.localAaRig.root);
      this.localAaRig.dispose();
      this.localAaRig = null;
      this.localAaRigTeam = null;
    }

    if (
      force ||
      !this.localAirRig ||
      this.localAirRigUnit !== this.unitType ||
      this.localAirRigTeam !== team
    ) {
      if (this.localAirRig) {
        this.scene.remove(this.localAirRig.root);
        this.localAirRig.dispose();
      }
      this.localAirRig = createUnifiedAircraftRig(
        this.unitType,
        team,
        this.isSoftwareGl,
        this.maxAniso,
        this.textures,
        this.a10Textures,
        false,
        true,
      );
      this.localAirRigUnit = this.unitType;
      this.localAirRigTeam = team;
      this.scene.add(this.localAirRig.root);
    }
    this.syncLocalRigVisibility();
  }

  public previewMap(mapId: MapId): void {
    this.ensureWorldForMap(mapId);
  }

  private isCoarsePointer(): boolean {
    if (typeof window === 'undefined') return false;
    return Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  }

  public setTouchMode(enabled: boolean): void {
    this.touchMode = enabled;
    if (enabled) {
      this.unlockMouse();
      this.mouseFire = false;
      this.mousePitchImpulse = 0;
      this.mouseRollImpulse = 0;
    } else {
      this.resetTouchInput(true);
    }
  }

  public setTouchInput(partial: Partial<TouchInputState>): void {
    if (partial.active !== undefined) this.touchInput.active = partial.active;
    if (partial.pitch !== undefined) this.touchInput.pitch = THREE.MathUtils.clamp(partial.pitch, -1, 1);
    if (partial.roll !== undefined) this.touchInput.roll = THREE.MathUtils.clamp(partial.roll, -1, 1);
    if (partial.yaw !== undefined) this.touchInput.yaw = THREE.MathUtils.clamp(partial.yaw, -1, 1);
    if (partial.throttleTarget !== undefined) {
      this.touchInput.throttleTarget =
        partial.throttleTarget === null ? null : THREE.MathUtils.clamp(partial.throttleTarget, 0, 1);
    }
    if (partial.afterburner !== undefined) this.touchInput.afterburner = partial.afterburner;
    if (partial.firingCannon !== undefined) this.touchInput.firingCannon = partial.firingCannon;
    if (partial.brake !== undefined) this.touchInput.brake = partial.brake;
    if (partial.zoom !== undefined) this.touchInput.zoom = partial.zoom;
  }

  public adjustAaTurret(yawDeltaRad: number, pitchDeltaRad: number): void {
    if (this.phase !== 'PLAYING' || this.matchWinner || this.unitType !== 'AA_VEHICLE') return;
    this.aaTurretYaw -= yawDeltaRad;
    this.aaTurretPitch = THREE.MathUtils.clamp(this.aaTurretPitch - pitchDeltaRad, -0.04, 1.44);
  }

  public triggerTouchAction(action: TouchAction): void {
    this.audio.unlock();
    if (action === 'PAUSE') {
      if (this.mapOpen) this.toggleMapView(false);
      else if (this.phase === 'PLAYING' && !this.matchWinner) this.setPhase('PAUSED');
      else if (this.phase === 'PAUSED') this.setPhase('PLAYING');
      return;
    }
    if (action === 'TOGGLE_MUTE') {
      this.toggleMute();
      return;
    }
    if (this.phase !== 'PLAYING' || this.matchWinner) return;
    if (action === 'TOGGLE_MAP') {
      this.toggleMapView();
      return;
    }
    if (this.mapOpen) return;

    switch (action) {
      case 'FIRE_IR':
        if (this.maxMissiles === 0 && this.maxBombs > 0) this.tryFireBomb();
        else this.tryFireIrMissile();
        break;
      case 'FIRE_RADAR':
        if (this.unitType !== 'AA_VEHICLE') {
          if (this.maxRadarMissiles > 0) this.tryFireRadarMissile();
          else if (this.maxMissiles > 0) this.tryFireIrMissile();
        }
        break;
      case 'FIRE_BOMB':
        this.tryFireBomb();
        break;
      case 'FLARE':
        if (this.unitType !== 'AA_VEHICLE') this.tryDeployFlare();
        break;
      case 'CHAFF':
        if (this.unitType !== 'AA_VEHICLE') this.tryDeployChaff();
        break;
      case 'CYCLE_TARGET':
        this.cycleTarget();
        break;
      case 'CYCLE_GROUND':
        this.cycleGroundTarget();
        break;
      case 'TOGGLE_GEAR':
        if (this.unitType !== 'AA_VEHICLE') this.toggleGear();
        break;
      case 'TOGGLE_VTOL':
        if (this.unitType !== 'AA_VEHICLE') this.toggleVtolHover();
        break;
      case 'TOGGLE_ECM':
        if (this.unitType !== 'AA_VEHICLE') this.toggleEcm();
        break;
      case 'TOGGLE_RADAR_EMITTING':
        if (this.unitType !== 'AA_VEHICLE') this.toggleRadarEmitting();
        break;
      case 'CYCLE_FLAPS':
        if (this.unitType !== 'AA_VEHICLE') this.cycleFlaps();
        break;
      case 'TOGGLE_AIRBRAKE':
        if (this.unitType !== 'AA_VEHICLE') this.toggleAirbrake();
        break;
      case 'CYCLE_CAMERA':
        this.cycleCamera();
        break;
      case 'CYCLE_RADAR_MODE':
        this.cycleRadarMode();
        break;
      case 'TOGGLE_RADAR_DISPLAY':
        this.toggleRadarDisplay();
        break;
    }
  }

  private resetTouchInput(clearThrottle: boolean): void {
    this.touchInput.active = false;
    this.touchInput.pitch = 0;
    this.touchInput.roll = 0;
    this.touchInput.yaw = 0;
    this.touchInput.firingCannon = false;
    this.touchInput.brake = false;
    this.touchInput.zoom = false;
    if (clearThrottle) {
      this.touchInput.throttleTarget = null;
      this.touchInput.afterburner = false;
    }
  }

  public lockMouse(): void {
    if (this.phase !== 'PLAYING' || this.matchWinner || this.mapOpen) return;
    if (this.touchMode || this.isCoarsePointer()) return;
    const el = this.renderer.domElement;
    if (document.pointerLockElement === el) return;
    try {
      const maybePromise = el.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {});
      }
    } catch {
      // Safe fallback
    }
  }

  private unlockMouse(): void {
    if (document.pointerLockElement === this.renderer.domElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // Ignore
      }
    }
  }

  public getCustomMod(): AircraftModConfig | null {
    return this.customMod;
  }

  public setCustomMod(mod: AircraftModConfig | null): void {
    this.customMod = mod && mod.unitType === this.unitType ? mod : null;
    if (this.customMod) {
      this.maxFuel = this.customMod.maxFuelKg;
      this.maxHp = this.customMod.maxHp;
      this.hp = Math.min(this.hp, this.maxHp);
      this.fuel = Math.min(this.fuel, this.maxFuel);
      this.missiles = Math.min(this.missiles, this.customMod.maxIrMissiles);
      this.radarMissiles = Math.min(this.radarMissiles, this.customMod.maxRadarMissiles);
      this.bombs = Math.min(this.bombs, this.customMod.maxBombs);
      this.flares = Math.min(this.flares, this.customMod.maxFlares);
      this.chaff = Math.min(this.chaff, this.customMod.maxChaff);
    }
    this.emitHud();
  }

  public getSpecs(): ReturnType<typeof getEffectiveFlightSpecs> {
    return getEffectiveFlightSpecs(this.unitType, this.customMod);
  }

  public getLoadout(): ReturnType<typeof getEffectiveLoadoutPreset> {
    return getEffectiveLoadoutPreset(this.unitType, this.loadoutId, this.customMod);
  }

  public startSortie(options: {
    roomId: string;
    callsign: string;
    mode?: GameMode;
    mapId?: MapId;
    team?: TeamId;
    unitType?: UnitType;
    loadoutId?: LoadoutId;
    runwayIndex?: number;
    invertPitch?: boolean;
    fillBots: boolean;
    botAssignmentMode?: BotAssignmentMode;
    botUnitsBlue?: UnitType[];
    botUnitsRed?: UnitType[];
    customMod?: AircraftModConfig | null;
    aiDifficulty?: AiDifficulty;
    weather?: WeatherMode;
    timeOfDay?: TimeOfDay;
    campaignTheater?: CampaignTheaterState;
  }): void {
    this.audio.unlock();
    this.roomId = options.roomId.trim().toUpperCase() || 'ALPHA-1';
    this.callsign = options.callsign.trim().toUpperCase() || 'FALCON-1';
    this.gameMode = options.mode || 'TOTAL_WAR';
    this.aiDifficulty = options.aiDifficulty || 'VETERAN';
    this.weather = options.weather || 'CLEAR';
    this.timeOfDay = options.timeOfDay || 'DAY';
    this.campaignTheater = options.campaignTheater;
    const nextMap = options.mapId || getGameModeMeta(this.gameMode).defaultMapId;
    this.ensureWorldForMap(nextMap);
    this.applySceneEnvironment(this.weather, this.timeOfDay, true);
    this.botAssignmentMode = options.botAssignmentMode || 'RANDOM';
    this.team = options.team || 'BLUE';
    this.unitType = options.unitType || 'F16';
    if (options.customMod !== undefined) {
      this.customMod = options.customMod && options.customMod.unitType === this.unitType ? options.customMod : null;
    } else if (isModActiveForUnit(this.unitType)) {
      this.customMod = loadSavedMod(this.unitType);
    } else {
      this.customMod = null;
    }
    this.loadoutId = this.getLoadout().id;
    this.runwayIndex = options.runwayIndex ?? 0;
    this.invertPitch = Boolean(options.invertPitch);
    this.mapOpen = false;
    this.takeoffBlocked = false;
    this.vtolHover = false;
    this.wingSweep = 0;
    this.stallWarning = false;
    this.parts = createFullPartHealth();
    this.gStamina = 100;
    this.engineTemp = 420;
    this.iasSpeed = 0;
    this.fuelLeaking = false;
    this.fuelJettison = false;
    this.ecmActive = false;
    this.radarEmitting = true;
    this.flapsLevel = 0;
    this.airbrake = false;
    this.ctrlAirbrakeHoldTime = 0;
    this.ctrlAutoAirbrake = false;
    this.overGDamageAccum = 0;
    this.wingmanOrder = 'FOLLOW';
    this.bombDropCount = 0;
    this.sessionCreditsEarned = 0;
    this.throttle = 0;
    this.afterburner = false;
    this.matchWinner = null;
    this.matchWinnerCallsign = null;
    this.matchWinReason = null;
    this.killerId = null;
    this.killerCallsign = null;
    this.killerUnitType = null;
    this.killerWeapon = null;
    this.phase = 'PLAYING';
    this.cameraInitialized = false;
    this.heldKeys.clear();
    this.lastMouseX = null;
    this.lastMouseY = null;
    this.mousePitchImpulse = 0;
    this.mouseRollImpulse = 0;
    this.radarTrackMemory.clear();
    this.radarJammed = false;
    this.resetTouchInput(true);

    if (this.showcaseRig) this.showcaseRig.root.visible = false;
    this.rebuildLocalRigs(this.team);

    this.net.connect({
      roomId: this.roomId,
      callsign: this.callsign,
      mode: this.gameMode,
      mapId: this.currentMapId,
      team: options.team,
      unitType: this.unitType,
      loadoutId: this.loadoutId,
      runwayIndex: this.runwayIndex,
      fillBots: options.fillBots,
      botAssignmentMode: options.botAssignmentMode,
      botUnitsBlue: options.botUnitsBlue,
      botUnitsRed: options.botUnitsRed,
      customMod: this.customMod || undefined,
      aiDifficulty: this.aiDifficulty,
      weather: this.weather,
      timeOfDay: this.timeOfDay,
      campaignTheater: this.campaignTheater,
    });
    this.lockMouse();
    this.emitHud();
  }

  public updateBotConfig(
    botAssignmentMode: BotAssignmentMode,
    botUnitsBlue?: UnitType[],
    botUnitsRed?: UnitType[],
    fillBots?: boolean,
    aiDifficulty?: AiDifficulty,
  ): void {
    this.botAssignmentMode = botAssignmentMode;
    if (aiDifficulty) this.aiDifficulty = aiDifficulty;
    this.net.sendUpdateBotConfig(botAssignmentMode, botUnitsBlue, botUnitsRed, fillBots, aiDifficulty);
    this.emitHud();
  }

  public switchUnit(
    unitType: UnitType,
    runwayIndex?: number,
    loadoutId?: LoadoutId,
    customMod?: AircraftModConfig | null,
  ): void {
    this.unitType = unitType;
    if (customMod !== undefined) {
      this.customMod = customMod && customMod.unitType === unitType ? customMod : null;
    } else if (isModActiveForUnit(unitType)) {
      this.customMod = loadSavedMod(unitType);
    } else {
      this.customMod = null;
    }
    this.loadoutId = this.getLoadout().id;
    if (runwayIndex !== undefined) this.runwayIndex = runwayIndex;
    this.throttle = 0;
    this.afterburner = false;
    this.killerId = null;
    this.killerCallsign = null;
    this.killerUnitType = null;
    this.killerWeapon = null;
    this.cameraInitialized = false;
    this.heldKeys.clear();
    this.aaZoom = false;
    this.vtolHover = false;
    this.wingSweep = 0;
    this.stallWarning = false;
    this.bombDropCount = 0;
    this.mapOpen = false;
    this.lastMouseX = null;
    this.lastMouseY = null;
    this.mousePitchImpulse = 0;
    this.mouseRollImpulse = 0;
    this.radarTrackMemory.clear();
    this.radarJammed = false;
    this.fuelJettison = false;
    this.resetTouchInput(true);
    this.rebuildLocalRigs(this.team);
    this.net.sendSwitchUnit(unitType, this.runwayIndex, this.loadoutId, this.customMod || undefined);
    this.setPhase('PLAYING');
  }

  public restartMatch(): void {
    this.matchWinner = null;
    this.matchWinnerCallsign = null;
    this.matchWinReason = null;
    this.killerId = null;
    this.killerCallsign = null;
    this.killerUnitType = null;
    this.killerWeapon = null;
    this.cameraInitialized = false;
    this.mapOpen = false;
    this.takeoffBlocked = false;
    this.vtolHover = false;
    this.heldKeys.clear();
    this.mousePitchImpulse = 0;
    this.mouseRollImpulse = 0;
    this.radarTrackMemory.clear();
    this.radarJammed = false;
    this.resetTouchInput(true);
    this.net.sendRestartMatch();
    this.setPhase('PLAYING');
  }

  public toggleInvertPitch(): void {
    this.invertPitch = !this.invertPitch;
    this.emitHud();
  }

  public toggleMapView(force?: boolean): void {
    if (this.phase !== 'PLAYING' || this.matchWinner) return;
    this.mapOpen = force !== undefined ? force : !this.mapOpen;
    if (this.mapOpen) {
      this.unlockMouse();
      this.heldKeys.clear();
      this.mouseFire = false;
      this.resetTouchInput(false);
    } else {
      this.lockMouse();
    }
    this.emitHud();
  }

  private hideAllLocalRigs(): void {
    if (this.localAirRig) this.localAirRig.root.visible = false;
    if (this.localAaRig) this.localAaRig.root.visible = false;
    if (this.cockpitInterior) this.cockpitInterior.root.visible = false;
  }

  private syncLocalRigVisibility(): void {
    const show = this.phase === 'PLAYING' && this.alive && !this.matchWinner;
    if (this.localAirRig) {
      this.localAirRig.root.visible = show && this.unitType !== 'AA_VEHICLE';
    }
    if (this.localAaRig) {
      this.localAaRig.root.visible = show && this.unitType === 'AA_VEHICLE';
    }
    if (this.cockpitInterior) {
      this.cockpitInterior.root.visible =
        show && this.cameraMode === 'COCKPIT' && this.unitType !== 'AA_VEHICLE';
    }
  }

  public setPhase(phase: GamePhase): void {
    this.phase = phase;
    if (phase === 'TITLE') {
      this.mapOpen = false;
      this.unlockMouse();
      this.net.disconnect();
      this.clearRemoteEntities();
      this.matchWinner = null;
      this.matchWinnerCallsign = null;
      this.matchWinReason = null;
      this.killerId = null;
      this.killerCallsign = null;
      this.killerUnitType = null;
      this.killerWeapon = null;
      this.audio.updateFlightLoop(false, 0, false, 0, false, false);
      if (this.showcaseRig) this.showcaseRig.root.visible = true;
      this.hideAllLocalRigs();
    } else if (phase === 'PAUSED') {
      this.mapOpen = false;
      this.unlockMouse();
      this.heldKeys.clear();
      this.mouseFire = false;
      this.aaZoom = false;
      this.resetTouchInput(false);
      this.audio.updateFlightLoop(false, 0, false, 0, false, false);
    } else if (phase === 'PLAYING') {
      this.audio.unlock();
      if (!this.mapOpen) this.lockMouse();
      if (this.showcaseRig) this.showcaseRig.root.visible = false;
      this.syncLocalRigVisibility();
    }
    this.emitHud();
  }

  public cycleCamera(): void {
    const order: CameraMode[] = ['CHASE', 'COCKPIT', 'TACTICAL'];
    const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.cameraMode = next;
    this.syncLocalRigVisibility();
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.emitHud();
  }

  private applyServerState(state: RoomStatePayload, isWelcome: boolean): void {
    this.gameMode = state.mode;
    if (state.mapId && state.mapId !== this.currentMapId) {
      this.ensureWorldForMap(state.mapId);
    }
    this.botAssignmentMode = state.botAssignmentMode || 'RANDOM';
    this.aiDifficulty = state.aiDifficulty || this.aiDifficulty;
    this.weather = state.weather || 'CLEAR';
    this.timeOfDay = state.timeOfDay || 'DAY';
    this.wingmanOrder = state.wingmanOrder || this.wingmanOrder;
    this.survivalWave = state.survivalWave ?? 0;
    this.survivalEnemiesLeft = state.survivalEnemiesLeft ?? 0;
    if (state.campaignTheater) this.campaignTheater = state.campaignTheater;
    this.applySceneEnvironment(this.weather, this.timeOfDay);

    this.scoreLimit = state.scoreLimit;
    this.blueScore = state.blueScore;
    this.redScore = state.redScore;
    this.blueBaseHp = state.blueBaseHp;
    this.redBaseHp = state.redBaseHp;
    this.maxBaseHp = state.maxBaseHp;
    this.runways = state.runways || [];
    this.facilities = state.facilities || [];
    this.sectors = state.sectors || [];
    this.warStatus = state.warStatus || { ...DEFAULT_WAR_STATUS };

    if (state.matchWinner && !this.matchWinner) {
      this.matchWinner = state.matchWinner;
      this.mapOpen = false;
      this.unlockMouse();
      this.heldKeys.clear();
      this.mouseFire = false;
    } else if (!state.matchWinner) {
      this.matchWinner = null;
      this.matchWinnerCallsign = null;
      this.matchWinReason = null;
    }

    if (this.world) {
      this.world.setBaseHealth(
        state.blueBaseHp / Math.max(1, state.maxBaseHp),
        state.redBaseHp / Math.max(1, state.maxBaseHp),
      );
      this.world.setRunwayHealth(this.runways);
      this.world.setFacilities(this.facilities);
      this.world.setSectors(this.sectors);
    }

    this.serverPlayers = state.players;
    this.serverVehicles = state.vehicles;
    this.serverProjectiles = state.projectiles;
    this.serverMissiles = state.missiles;
    this.serverBombs = state.bombs || [];
    this.serverFlares = state.flares;
    this.serverChaff = state.chaff || [];

    const seenPlayerIds = new Set<string>();
    for (const p of state.players) {
      if (p.id === this.playerId) {
        const wasAlive = this.alive;
        const wasRefueling = this.refueling;
        const wasAwacsLinked = this.awacsLinked;
        this.alive = p.alive;
        this.respawnTimer = p.respawnTimer;
        this.hp = p.hp;
        this.maxHp = p.maxHp;
        this.parts = p.parts ? { ...p.parts } : createFullPartHealth();
        if (p.ecmActive !== undefined) this.ecmActive = Boolean(p.ecmActive);
        if (p.radarEmitting !== undefined) this.radarEmitting = Boolean(p.radarEmitting);
        this.maxFuel = p.maxFuel || (this.customMod ? this.customMod.maxFuelKg : getAircraftFlightSpecs(p.unitType).maxFuelKg);
        this.refueling = Boolean(p.refueling);
        this.awacsLinked = Boolean(p.awacsLinked);
        this.carrierArrested = Boolean(p.carrierArrested);
        if (p.refueling) {
          this.fuel = p.fuel;
        }
        if (!wasRefueling && p.refueling) {
          this.audio.playRefuelChime();
          if (!this.onGround) {
            this.combatBanner = {
              text: 'KC-135 공중 급유 연결',
              subtext: '공중 급유 붐 접촉 · 연료 보충 중',
              tone: 'base',
              timer: 2.0,
            };
          }
        }
        if (!wasAwacsLinked && p.awacsLinked && wasAlive && p.alive) {
          this.audio.playRadioChirp();
        }
        this.loadoutId = p.loadoutId || this.loadoutId;
        this.missiles = p.missiles;
        this.maxMissiles = p.maxMissiles;
        this.radarMissiles = p.radarMissiles;
        this.maxRadarMissiles = p.maxRadarMissiles;
        this.bombs = p.bombs;
        this.maxBombs = p.maxBombs;
        this.flares = p.flares;
        this.maxFlares = p.maxFlares;
        this.chaff = p.chaff;
        this.maxChaff = p.maxChaff;
        this.kills = p.kills;
        this.deaths = p.deaths;
        this.score = p.score;

        if (isWelcome || (!wasAlive && p.alive)) {
          this.killerId = null;
          this.killerCallsign = null;
          this.killerUnitType = null;
          this.killerWeapon = null;
          this.unitType = p.unitType;
          this.loadoutId = p.loadoutId || this.loadoutId;
          this.playerPos.set(p.pos.x, p.pos.y, p.pos.z);
          this.playerQuat.set(p.quat.x, p.quat.y, p.quat.z, p.quat.w);
          this.playerVel.set(p.vel.x, p.vel.y, p.vel.z);
          this.speed = p.speed;
          this.throttle = p.throttle;
          this.onGround = p.onGround;
          this.manualGearDown = p.gearDown ?? p.onGround;
          this.gearAmount = this.manualGearDown ? 1.0 : 0.0;
          this.vtolHover = Boolean(p.vtolHover);
          this.wingSweep = p.wingSweep ?? 0;
          this.fuel = p.fuel ?? this.maxFuel;
          this.parts = p.parts ? { ...p.parts } : createFullPartHealth();
          this.gStamina = 100;
          this.engineTemp = 420;
          this.iasSpeed = p.speed;
          this.fuelLeaking = false;
          this.ecmActive = Boolean(p.ecmActive);
          this.radarEmitting = p.radarEmitting ?? true;
          this.flapsLevel = p.flapsLevel ?? 0;
          this.airbrake = Boolean(p.airbrake);
          this.overGDamageAccum = 0;
          this.gLoad = 1.0;
          this.peakG = 1.0;
          this.vsiMps = 0;
          this.aoaDeg = 0;
          this.aaHeading = p.heading;
          this.aaTurretYaw = p.turretYaw;
          this.aaTurretPitch = p.turretPitch;
          this.cannonHeat = 0;
          this.cannonOverheated = false;
          this.cameraInitialized = false;
          this.rebuildLocalRigs(p.team);
        }
        continue;
      }

      seenPlayerIds.add(p.id);
      if (p.unitType !== 'AA_VEHICLE') {
        const oldVeh = this.remoteVehicles.get(p.id);
        if (oldVeh) {
          this.scene.remove(oldVeh.rig.root);
          oldVeh.rig.dispose();
          this.remoteVehicles.delete(p.id);
        }

        let remote = this.remoteJets.get(p.id);
        if (remote && (remote.unitType !== p.unitType || remote.team !== p.team)) {
          this.scene.remove(remote.rig.root);
          remote.rig.dispose();
          this.remoteJets.delete(p.id);
          remote = undefined;
        }

        if (!remote && isAircraftUnit(p.unitType)) {
          const rig = createUnifiedAircraftRig(
            p.unitType,
            p.team,
            this.isSoftwareGl,
            this.maxAniso,
            this.textures,
            this.a10Textures,
            true,
            false,
          );
          rig.root.position.set(p.pos.x, p.pos.y, p.pos.z);
          rig.root.quaternion.set(p.quat.x, p.quat.y, p.quat.z, p.quat.w);
          this.scene.add(rig.root);
          remote = {
            id: p.id,
            team: p.team,
            unitType: p.unitType,
            rig,
            targetPos: new THREE.Vector3(p.pos.x, p.pos.y, p.pos.z),
            targetQuat: new THREE.Quaternion(p.quat.x, p.quat.y, p.quat.z, p.quat.w),
            vel: new THREE.Vector3(p.vel.x, p.vel.y, p.vel.z),
            alive: p.alive,
            hp: p.hp,
            maxHp: p.maxHp,
            parts: p.parts,
            onGround: p.onGround,
            gearDown: Boolean(p.gearDown),
            gearAmount: p.onGround || p.gearDown ? 1 : 0,
            vtolHover: Boolean(p.vtolHover),
            wingSweep: p.wingSweep ?? 0,
            missiles: p.missiles,
            radarMissiles: p.radarMissiles,
            bombs: p.bombs,
            throttle: p.throttle,
            afterburner: p.afterburner,
            airbrake: Boolean(p.airbrake),
            pitchInput: p.pitchInput,
            rollInput: p.rollInput,
            yawInput: p.yawInput,
            trailTimer: Math.random() * 0.08,
          };
          this.remoteJets.set(p.id, remote);
        }
        if (remote) {
          remote.targetPos.set(p.pos.x, p.pos.y, p.pos.z);
          remote.targetQuat.set(p.quat.x, p.quat.y, p.quat.z, p.quat.w);
          remote.vel.set(p.vel.x, p.vel.y, p.vel.z);
          remote.alive = p.alive;
          remote.hp = p.hp;
          remote.maxHp = p.maxHp;
          remote.parts = p.parts;
          remote.onGround = p.onGround;
          remote.gearDown = Boolean(p.gearDown);
          remote.vtolHover = Boolean(p.vtolHover);
          remote.wingSweep = p.wingSweep ?? 0;
          remote.missiles = p.missiles;
          remote.radarMissiles = p.radarMissiles;
          remote.bombs = p.bombs;
          remote.throttle = p.throttle;
          remote.afterburner = p.afterburner;
          remote.airbrake = Boolean(p.airbrake);
          remote.pitchInput = p.pitchInput;
          remote.rollInput = p.rollInput;
          remote.yawInput = p.yawInput;
          remote.rig.root.visible = p.alive;
        }
      } else {
        const oldJet = this.remoteJets.get(p.id);
        if (oldJet) {
          this.scene.remove(oldJet.rig.root);
          oldJet.rig.dispose();
          this.remoteJets.delete(p.id);
        }

        let veh = this.remoteVehicles.get(p.id);
        if (!veh) {
          const rig = createAaVehicleModel(p.team, this.isSoftwareGl);
          rig.root.position.set(p.pos.x, p.pos.y, p.pos.z);
          this.scene.add(rig.root);
          veh = {
            id: p.id,
            team: p.team,
            unitKind: 'SPAAG',
            rig,
            targetPos: new THREE.Vector3(p.pos.x, p.pos.y, p.pos.z),
            targetHeading: p.heading,
            targetTurretYaw: p.turretYaw,
            targetTurretPitch: p.turretPitch,
            wheelSpin: 0,
            speed: p.speed,
            missiles: p.missiles,
            alive: p.alive,
          };
          this.remoteVehicles.set(p.id, veh);
        }
        veh.targetPos.set(p.pos.x, p.pos.y, p.pos.z);
        veh.targetHeading = p.heading;
        veh.targetTurretYaw = p.turretYaw;
        veh.targetTurretPitch = p.turretPitch;
        veh.speed = p.speed;
        veh.missiles = p.missiles;
        veh.alive = p.alive;
        veh.rig.root.visible = p.alive;
      }
    }

    const seenVehicleIds = new Set<string>(seenPlayerIds);
    for (const v of state.vehicles) {
      seenVehicleIds.add(v.id);
      let veh = this.remoteVehicles.get(v.id);
      if (!veh) {
        const rig = createAaVehicleModel(v.team, this.isSoftwareGl);
        rig.root.position.set(v.pos.x, v.pos.y, v.pos.z);
        if (v.unitKind === 'TANK' || v.unitKind === 'APC') {
          rig.radarDish.visible = false;
          for (const pod of rig.samPods) pod.visible = false;
          if (v.unitKind === 'TANK') {
            rig.rightBarrel.visible = false;
            rig.leftBarrel.scale.set(2.1, 1.35, 2.1);
            rig.leftBarrel.position.x = 0;
          } else {
            rig.root.scale.setScalar(0.86);
          }
        }
        this.scene.add(rig.root);
        veh = {
          id: v.id,
          team: v.team,
          unitKind: v.unitKind || 'SPAAG',
          rig,
          targetPos: new THREE.Vector3(v.pos.x, v.pos.y, v.pos.z),
          targetHeading: v.heading,
          targetTurretYaw: v.turretYaw,
          targetTurretPitch: v.turretPitch,
          wheelSpin: 0,
          speed: v.speed,
          missiles: v.missiles,
          alive: v.alive,
        };
        this.remoteVehicles.set(v.id, veh);
      }
      veh.targetPos.set(v.pos.x, v.pos.y, v.pos.z);
      veh.targetHeading = v.heading;
      veh.targetTurretYaw = v.turretYaw;
      veh.targetTurretPitch = v.turretPitch;
      veh.speed = v.speed;
      veh.missiles = v.missiles;
      veh.alive = v.alive;
      veh.rig.root.visible = v.alive;
    }

    for (const [id, remote] of this.remoteJets) {
      if (!seenPlayerIds.has(id)) {
        this.scene.remove(remote.rig.root);
        remote.rig.dispose();
        this.remoteJets.delete(id);
      }
    }

    for (const [id, veh] of this.remoteVehicles) {
      if (!seenVehicleIds.has(id)) {
        this.scene.remove(veh.rig.root);
        veh.rig.dispose();
        this.remoteVehicles.delete(id);
      }
    }
  }

  private clearRemoteEntities(): void {
    for (const remote of this.remoteJets.values()) {
      this.scene.remove(remote.rig.root);
      remote.rig.dispose();
    }
    this.remoteJets.clear();

    for (const veh of this.remoteVehicles.values()) {
      this.scene.remove(veh.rig.root);
      veh.rig.dispose();
    }
    this.remoteVehicles.clear();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    document.addEventListener('pointerlockerror', this.handlePointerLockError);
    this.renderer.domElement.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenu);
  }

  private handlePointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.mousePitchImpulse = 0;
    this.mouseRollImpulse = 0;
    this.lastMouseX = null;
    this.lastMouseY = null;
    this.emitHud();
  };

  private handlePointerLockError = (): void => {
    this.pointerLocked = false;
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.code === 'Escape') {
      if (this.mapOpen) {
        this.toggleMapView(false);
        return;
      }
      if (this.phase === 'PLAYING' && !this.matchWinner) this.setPhase('PAUSED');
      else if (this.phase === 'PAUSED') this.setPhase('PLAYING');
      return;
    }

    if (this.phase !== 'PLAYING' || this.matchWinner) return;

    if (!e.repeat) {
      if (e.code === 'KeyM') {
        this.toggleMapView();
        return;
      }
      if (this.mapOpen) return;
      if (e.code === 'KeyC') this.cycleCamera();
      else if (e.code === 'KeyN') this.toggleMute();
      else if (e.code === 'KeyG' && this.unitType !== 'AA_VEHICLE') this.toggleGear();
      else if (e.code === 'KeyH' && this.unitType !== 'AA_VEHICLE') this.toggleVtolHover();
      else if (e.code === 'KeyT') this.cycleTarget();
      else if (e.code === 'KeyV') this.cycleGroundTarget();
      else if (e.code === 'KeyB') this.tryFireBomb();
      else if (e.code === 'KeyF') {
        if (this.maxMissiles === 0 && this.maxBombs > 0) this.tryFireBomb();
        else this.tryFireIrMissile();
      } else if (e.code === 'KeyR') {
        if (this.unitType !== 'AA_VEHICLE') {
          if (this.maxRadarMissiles > 0) this.tryFireRadarMissile();
          else if (this.maxMissiles > 0) this.tryFireIrMissile();
        }
      } else if (e.code === 'KeyX' && this.unitType !== 'AA_VEHICLE') {
        this.tryDeployFlare();
      } else if (e.code === 'KeyZ' && this.unitType !== 'AA_VEHICLE') {
        this.tryDeployChaff();
      } else if (e.code === 'KeyY') {
        this.cycleRadarMode();
      } else if (e.code === 'KeyU') {
        this.toggleRadarDisplay();
      } else if (e.code === 'BracketLeft') {
        this.adjustRadarRange(-1);
      } else if (e.code === 'BracketRight') {
        this.adjustRadarRange(1);
      } else if (e.code === 'KeyP') {
        this.toggleInvertPitch();
      } else if (e.code === 'KeyJ' && this.unitType !== 'AA_VEHICLE') {
        this.toggleEcm();
      } else if (e.code === 'KeyO' && this.unitType !== 'AA_VEHICLE') {
        this.toggleRadarEmitting();
      } else if (e.code === 'KeyL' && this.unitType !== 'AA_VEHICLE') {
        this.cycleFlaps();
      } else if (e.code === 'KeyK' && this.unitType !== 'AA_VEHICLE') {
        this.toggleAirbrake();
      } else if (e.code === 'KeyI' && this.unitType !== 'AA_VEHICLE') {
        this.toggleFuelJettison();
      } else if (e.code === 'Digit1') {
        this.issueWingmanCommand('FOLLOW');
      } else if (e.code === 'Digit2') {
        this.issueWingmanCommand('ATTACK_TARGET');
      } else if (e.code === 'Digit3') {
        this.issueWingmanCommand('GROUND_STRIKE');
      } else if (e.code === 'Digit4') {
        this.issueWingmanCommand('COVER_ME');
      } else if (e.code === 'Digit5') {
        this.issueWingmanCommand('RTB');
      }
    }

    if (!this.mapOpen) {
      this.heldKeys.add(e.code);
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private handleWindowBlur = (): void => {
    this.heldKeys.clear();
    this.mouseFire = false;
    this.lastMouseX = null;
    this.lastMouseY = null;
    this.mousePitchImpulse = 0;
    this.mouseRollImpulse = 0;
    this.resetTouchInput(false);
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'PLAYING' || this.matchWinner || this.mapOpen) return;
    if (this.touchMode) {
      this.audio.unlock();
      return;
    }
    this.audio.unlock();
    this.lockMouse();
    if (e.button === 0) {
      this.mouseFire = true;
    } else if (e.button === 2) {
      if (this.maxMissiles === 0 && this.maxBombs > 0) this.tryFireBomb();
      else this.tryFireIrMissile();
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseFire = false;
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.phase !== 'PLAYING' || this.matchWinner || this.mapOpen || this.touchMode) {
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      return;
    }

    const locked = document.pointerLockElement === this.renderer.domElement;
    let dx = 0;
    let dy = 0;
    if (locked) {
      dx = e.movementX;
      dy = e.movementY;
    } else if (this.lastMouseX !== null && this.lastMouseY !== null) {
      dx = e.clientX - this.lastMouseX;
      dy = e.clientY - this.lastMouseY;
    }
    dx = THREE.MathUtils.clamp(dx, -100, 100);
    dy = THREE.MathUtils.clamp(dy, -100, 100);

    if (this.unitType === 'AA_VEHICLE') {
      const sens = this.aaZoom ? 0.0014 : 0.0032;
      this.aaTurretYaw -= dx * sens;
      this.aaTurretPitch = THREE.MathUtils.clamp(this.aaTurretPitch - dy * sens, -0.04, 1.44);
    } else {
      const pitchSign = this.invertPitch ? -1 : 1;
      const sens = 0.0068;
      if (!this.onGround) {
        this.mouseRollImpulse = THREE.MathUtils.clamp(this.mouseRollImpulse + dx * sens, -1, 1);
      } else {
        this.mouseRollImpulse = 0;
      }
      this.mousePitchImpulse = THREE.MathUtils.clamp(this.mousePitchImpulse - dy * sens * pitchSign, -1, 1);
    }

    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private toggleGear(): void {
    if (!this.alive || this.unitType === 'AA_VEHICLE') return;
    const partEff = derivePartFlightEffects(this.parts);
    if (partEff.gearJammed) {
      this.combatBanner = {
        text: '랜딩기어 파손 고착',
        subtext: '유압 계통 손상으로 기어 작동 불가',
        tone: 'base',
        timer: 1.8,
      };
      return;
    }
    if (this.onGround) {
      this.manualGearDown = true;
      return;
    }
    this.manualGearDown = !this.manualGearDown;
    this.audio.playGearToggle();
    this.combatBanner = {
      text: this.manualGearDown ? '착륙장치 하강' : '착륙장치 격납',
      subtext: this.manualGearDown ? '아군 활주로·항모 착륙 시 재급유 · 재무장 가능' : '공기저항 감소',
      tone: 'base',
      timer: 1.5,
    };
  }

  public toggleEcm(): void {
    if (!this.alive || this.unitType === 'AA_VEHICLE') return;
    this.ecmActive = !this.ecmActive;
    this.audio.playEwToggle();
    this.net.sendToggleEw(this.ecmActive, undefined);
    this.combatBanner = {
      text: this.ecmActive ? 'ECM 전자전 재밍 가동 [J]' : 'ECM 전자전 재밍 해제',
      subtext: this.ecmActive ? '적 레이더 탐지거리 -32% · SARH/ARH 락온 교란' : '전자전 방출 중지',
      tone: 'base',
      timer: 1.6,
    };
    this.emitHud();
  }

  public toggleRadarEmitting(): void {
    if (!this.alive || this.unitType === 'AA_VEHICLE') return;
    this.radarEmitting = !this.radarEmitting;
    this.audio.playEwToggle();
    this.net.sendToggleEw(undefined, this.radarEmitting);
    this.combatBanner = {
      text: this.radarEmitting ? '레이더 능동 송신 ON [O]' : 'EMCON 레이더 침묵 모드 ON [O]',
      subtext: this.radarEmitting ? 'FCR 능동 탐색 및 BVR 락온 가능' : '적 RWR 피탐지 억제 · AWACS 데이터링크 유지',
      tone: 'base',
      timer: 1.6,
    };
    this.emitHud();
  }

  public cycleFlaps(): void {
    if (!this.alive || this.unitType === 'AA_VEHICLE') return;
    this.flapsLevel = this.flapsLevel === 0 ? 1 : this.flapsLevel === 1 ? 2 : 0;
    this.audio.playFlapToggle();
    const label = this.flapsLevel === 0 ? '격납 (CRUISE)' : this.flapsLevel === 1 ? '전투 (COMBAT)' : '착륙 (LANDING)';
    this.combatBanner = {
      text: `플랩 전환: ${label} [L]`,
      subtext: this.flapsLevel === 0 ? '고속 순항 · 최소 항력' : this.flapsLevel === 1 ? '저속 양력·선회 보강' : '최대 양력 · 저속 착륙 안정화',
      tone: 'base',
      timer: 1.3,
    };
    this.emitHud();
  }

  public toggleAirbrake(): void {
    if (!this.alive || this.unitType === 'AA_VEHICLE') return;
    this.airbrake = !this.airbrake;
    this.ctrlAutoAirbrake = false;
    this.ctrlAirbrakeHoldTime = 0;
    this.audio.playFlapToggle();
    this.combatBanner = {
      text: this.airbrake ? '에어브레이크 전개 [K]' : '에어브레이크 격납 [K]',
      subtext: this.airbrake ? '급감속 · 에너지 관리 모드' : '정상 공기역학 형상 복귀',
      tone: 'base',
      timer: 1.2,
    };
    this.emitHud();
  }

  public toggleFuelJettison(): void {
    if (!this.alive || this.unitType === 'AA_VEHICLE') return;
    this.fuelJettison = !this.fuelJettison;
    this.audio.playFlapToggle();
    this.combatBanner = {
      text: this.fuelJettison ? '비상 연료 공중 배출 (Fuel Jettison) 가동 [I]' : '연료 배출 정지 [I]',
      subtext: this.fuelJettison ? '피탄 연료 누출로 인한 유증기 폭발·화재 위험 긴급 차단 중' : '정상 연료 공급 재개',
      tone: this.fuelJettison ? 'hit' : 'base',
      timer: 1.8,
    };
    this.emitHud();
  }

  public issueWingmanCommand(order: WingmanOrder): void {
    if (this.phase !== 'PLAYING' || !this.alive) return;
    const targetId =
      order === 'ATTACK_TARGET'
        ? this.radarLockedTargetId || this.lockedTargetId || this.preferredTargetId || undefined
        : order === 'GROUND_STRIKE'
          ? this.groundTargetId || this.preferredGroundId || undefined
          : undefined;
    this.wingmanOrder = order;
    this.audio.playRadioChirp();
    this.net.sendWingmanCommand(order, targetId);
    const labelMap: Record<WingmanOrder, string> = {
      FOLLOW: '편대 추종 대형 유지 [1]',
      ATTACK_TARGET: '지정 공중 표적 교전 [2]',
      GROUND_STRIKE: '적 지상·해상 목표 타격 [3]',
      COVER_ME: '내 기체 근접 호위·요격 [4]',
      RTB: '아군 기지 귀환 보급 [5]',
    };
    this.combatBanner = {
      text: `편대 명령 하달: ${labelMap[order]}`,
      subtext: '아군 AI 편대기 교신 수신 확인',
      tone: 'hit',
      timer: 1.7,
    };
    this.emitHud();
  }

  public setEnvironment(weather: WeatherMode, timeOfDay: TimeOfDay): void {
    this.weather = weather;
    this.timeOfDay = timeOfDay;
    this.applySceneEnvironment(weather, timeOfDay, true);
    if (this.phase === 'PLAYING' || this.phase === 'PAUSED') {
      this.net.sendSetEnvironment({ weather, timeOfDay });
    }
    this.emitHud();
  }

  private toggleVtolHover(): void {
    if (!this.alive) return;
    const specs = this.getSpecs();
    if (!specs.vtolCapable) return;
    this.vtolHover = !this.vtolHover;
    this.audio.playGearToggle();
    if (this.vtolHover) {
      this.manualGearDown = true;
      if (this.onGround) {
        this.onGround = false;
        this.playerPos.y += 1.6;
        this.speed = Math.min(this.speed, 35);
      }
    }
    this.combatBanner = {
      text: this.vtolHover ? 'VTOL 수직 이착륙 모드 ON' : '고정익 전진 비행 모드',
      subtext: this.vtolHover ? 'W/S 상승·하강 · Shift 전진추력 · 어디서나 이착륙' : '노즐 후방 전환 · 고속 순항',
      tone: 'base',
      timer: 1.8,
    };
  }

  private cycleTarget(): void {
    if (!this.alive) return;
    const candidates: Array<{ id: string; label: string; d: number }> = [];

    for (const p of this.serverPlayers) {
      if (!p.alive || p.team === this.team) continue;
      const d = Math.hypot(p.pos.x - this.playerPos.x, p.pos.y - this.playerPos.y, p.pos.z - this.playerPos.z);
      if (p.stealthLowAlt && d > 950 && !this.awacsLinked) continue;
      candidates.push({ id: p.id, label: p.callsign, d });
    }

    for (const m of this.serverMissiles) {
      if (m.kind !== 'SAM' || m.team === this.team) continue;
      const d = Math.hypot(m.pos.x - this.playerPos.x, m.pos.y - this.playerPos.y, m.pos.z - this.playerPos.z);
      candidates.push({ id: m.id, label: '지대공 미사일 (SAM)', d });
    }

    candidates.sort((a, b) => a.d - b.d);

    if (candidates.length === 0) {
      this.preferredTargetId = null;
      return;
    }
    const curIdx = candidates.findIndex((c) => c.id === this.preferredTargetId);
    const next = candidates[(curIdx + 1) % candidates.length];
    this.preferredTargetId = next.id;
    this.combatBanner = {
      text: `공중 표적 지정: ${next.label}`,
      subtext: `${Math.round(next.d)}M`,
      tone: 'hit',
      timer: 1.3,
    };
  }

  private cycleGroundTarget(): void {
    if (!this.alive) return;
    const candidates: Array<{ id: string; label: string; d: number }> = [];

    for (const f of this.facilities) {
      if (f.destroyed || f.team === this.team) continue;
      const d = Math.hypot(f.x - this.playerPos.x, f.y - this.playerPos.y, f.z - this.playerPos.z);
      candidates.push({ id: f.id, label: f.labelKo, d });
    }
    for (const v of this.serverVehicles) {
      if (!v.alive || v.team === this.team) continue;
      const d = Math.hypot(v.pos.x - this.playerPos.x, v.pos.y - this.playerPos.y, v.pos.z - this.playerPos.z);
      candidates.push({ id: v.id, label: v.callsign, d });
    }
    candidates.sort((a, b) => a.d - b.d);
    if (candidates.length === 0) {
      this.preferredGroundId = null;
      return;
    }
    const curIdx = candidates.findIndex((c) => c.id === this.preferredGroundId);
    const next = candidates[(curIdx + 1) % candidates.length];
    this.preferredGroundId = next.id;
    this.combatBanner = {
      text: `지상·해상 표적 지정: ${next.label}`,
      subtext: `${Math.round(next.d)}M`,
      tone: 'base',
      timer: 1.4,
    };
  }

  public cycleRadarMode(): void {
    const order: RadarFcrMode[] = ['TWS', 'RWS', 'STT', 'GMT'];
    this.radarMode = order[(order.indexOf(this.radarMode) + 1) % order.length];
    if (this.radarMode === 'STT' && !this.preferredTargetId && !this.radarLockedTargetId) {
      this.cycleTarget();
    }
    this.combatBanner = {
      text: `FCR 레이더 모드: ${this.radarMode}`,
      subtext:
        this.radarMode === 'TWS'
          ? '다표적 추적·주사 (Track-While-Scan)'
          : this.radarMode === 'RWS'
            ? '광역 탐색 (Range-While-Search)'
            : this.radarMode === 'STT'
              ? '단일 표적 집중 락온 (Single-Target Track)'
              : '지상·해상 이동표적 탐지 (GMT / Sea Search)',
      tone: 'base',
      timer: 1.3,
    };
    this.emitHud();
  }

  public toggleRadarDisplay(): void {
    this.radarDisplayMode = this.radarDisplayMode === 'BSCOPE' ? 'PPI' : 'BSCOPE';
    this.emitHud();
  }

  public adjustRadarRange(delta: number): void {
    this.radarScaleIdx = THREE.MathUtils.clamp(
      this.radarScaleIdx + delta,
      0,
      this.radarScaleStepsKm.length - 1,
    );
    this.emitHud();
  }

  public selectRadarTarget(id: string): void {
    if (!this.alive) return;
    const isAir = this.serverPlayers.some((p) => p.id === id && p.team !== this.team) ||
      this.serverMissiles.some((m) => m.id === id && m.team !== this.team);
    if (isAir) {
      this.preferredTargetId = id;
      if (this.radarMode === 'GMT') this.radarMode = 'TWS';
      const p = this.serverPlayers.find((x) => x.id === id);
      if (p) {
        this.combatBanner = {
          text: `FCR 공중 표적 지정: ${p.callsign}`,
          subtext: `${Math.round(Math.hypot(p.pos.x - this.playerPos.x, p.pos.z - this.playerPos.z))}M`,
          tone: 'hit',
          timer: 1.2,
        };
      }
      this.emitHud();
      return;
    }
    const isGround =
      this.facilities.some((f) => f.id === id && f.team !== this.team) ||
      this.serverVehicles.some((v) => v.id === id && v.team !== this.team);
    if (isGround) {
      this.preferredGroundId = id;
      this.groundTargetId = id;
      const f = this.facilities.find((x) => x.id === id);
      const v = this.serverVehicles.find((x) => x.id === id);
      this.combatBanner = {
        text: `FCR 대지·해상 지정: ${f?.labelKo || v?.callsign || 'TARGET'}`,
        subtext: '정밀 유도·CCIP 연동 완료',
        tone: 'base',
        timer: 1.3,
      };
      this.emitHud();
    }
  }

  private isTerrainMasked(targetPos: { x: number; y: number; z: number }): boolean {
    const dx = targetPos.x - this.playerPos.x;
    const dy = targetPos.y - this.playerPos.y;
    const dz = targetPos.z - this.playerPos.z;
    for (const t of [0.22, 0.44, 0.66, 0.85]) {
      const sx = this.playerPos.x + dx * t;
      const sy = this.playerPos.y + dy * t;
      const sz = this.playerPos.z + dz * t;
      const gh = Math.max(WATER_LEVEL, terrainHeightAt(sx, sz, this.currentMapId));
      if (gh + 14 > sy) return true;
    }
    return false;
  }

  private tryFireBomb(): void {
    const preset = this.getLoadout();
    if (!this.alive || !preset.bombKind || this.onGround || this.bombs <= 0 || this.bombCooldown > 0) return;
    const bombKind: BombKind = preset.bombKind;
    const slotIdx = Math.max(0, this.bombs - 1);
    this.bombCooldown = this.unitType === 'B52' || this.unitType === 'SU34' ? 0.18 : 0.36;
    this.bombs -= 1;
    this.bombDropCount += 1;

    const isGuided = isStandoffBomb(bombKind);
    const [ox, oy, oz] = getBombReleaseOffsetLocal(this.unitType, slotIdx, isGuided);
    const side = Math.abs(ox) < 0.25 ? 0 : ox < 0 ? -1 : 1;

    _fwd.set(0, 0, -1).applyQuaternion(this.playerQuat).normalize();
    _up.set(0, 1, 0).applyQuaternion(this.playerQuat).normalize();
    _right.set(1, 0, 0).applyQuaternion(this.playerQuat).normalize();

    _v1
      .copy(this.playerPos)
      .addScaledVector(_right, ox)
      .addScaledVector(_up, oy)
      .addScaledVector(_fwd, -oz);

    if (isGuided) {
      const launchSpd =
        bombKind === 'AGM-86' || bombKind === 'TAURUS'
          ? Math.max(290, this.speed + 120)
          : Math.max(260, this.speed + 95);
      _v2
        .copy(_fwd)
        .multiplyScalar(launchSpd)
        .addScaledVector(_up, -4.5);
      // Standoff motor ignition flash + smoke puff under wing rail
      this.effects.spawnContrail(_v1.x, _v1.y, _v1.z, _fwd.x * -24, _fwd.y * -24, _fwd.z * -24, 1.05, 0xf8fafc, 1.35);
      this.effects.spawnBurst(_v1.x, _v1.y, _v1.z, 5, 0xffaa44, 16, 0.45);
    } else {
      // BRU-46 ejector impulse: crisp downward push relative to aircraft belly + subtle outward wing separation
      _v2
        .copy(this.playerVel)
        .addScaledVector(_up, -9.5)
        .addScaledVector(_right, side * 1.4);
      // Pylon separation vortex / smoke puff
      this.effects.spawnContrail(
        _v1.x,
        _v1.y + 0.35,
        _v1.z,
        this.playerVel.x * 0.22,
        this.playerVel.y * 0.22 - 2.5,
        this.playerVel.z * 0.22,
        0.75,
        0xdbeafe,
        0.85,
      );
    }

    this.net.sendFireBomb(
      bombKind,
      { x: _v1.x, y: _v1.y, z: _v1.z },
      { x: _v2.x, y: _v2.y, z: _v2.z },
      { x: this.playerQuat.x, y: this.playerQuat.y, z: this.playerQuat.z, w: this.playerQuat.w },
      isGuided ? this.groundTargetId : null,
    );
    if (isGuided) this.audio.playMissileLaunch();
    else this.audio.playBombRelease();
    this.cameraShake = Math.min(0.9, this.cameraShake + 0.16);
  }

  private tryFireIrMissile(): void {
    if (!this.alive || this.missiles <= 0 || this.missileFireCooldown > 0) return;
    if (this.unitType !== 'AA_VEHICLE' && this.onGround) return;

    this.missileFireCooldown = 1.05;
    this.missiles -= 1;

    if (this.unitType === 'AA_VEHICLE') {
      const worldYaw = this.aaHeading + this.aaTurretYaw;
      _fwd.set(
        -Math.sin(worldYaw) * Math.cos(this.aaTurretPitch),
        Math.sin(this.aaTurretPitch),
        -Math.cos(worldYaw) * Math.cos(this.aaTurretPitch),
      ).normalize();
      _q1.setFromUnitVectors(_v1.set(0, 0, -1), _fwd);
      _v2.copy(this.playerPos).add(_v1.set(0, 3.8, 0)).addScaledVector(_fwd, 2.2);

      this.net.sendFireMissile(
        'SAM',
        'RADAR',
        { x: _v2.x, y: _v2.y, z: _v2.z },
        { x: _q1.x, y: _q1.y, z: _q1.z, w: _q1.w },
        { x: _fwd.x * 320, y: _fwd.y * 320, z: _fwd.z * 320 },
        this.radarLockProgress >= 0.7 ? this.radarLockedTargetId : null,
      );
      this.audio.playMissileLaunch();
      this.cameraShake = Math.min(1.0, this.cameraShake + 0.25);
      return;
    }

    _fwd.set(0, 0, -1).applyQuaternion(this.playerQuat).normalize();
    _up.set(0, 1, 0).applyQuaternion(this.playerQuat).normalize();
    _v1.copy(this.playerPos).addScaledVector(_fwd, 7).addScaledVector(_up, -1.2);

    const preset = this.getLoadout();
    const irKind = preset.irMissileKind;

    this.net.sendFireMissile(
      irKind,
      'IR',
      { x: _v1.x, y: _v1.y, z: _v1.z },
      { x: this.playerQuat.x, y: this.playerQuat.y, z: this.playerQuat.z, w: this.playerQuat.w },
      { x: this.playerVel.x, y: this.playerVel.y, z: this.playerVel.z },
      this.lockProgress >= 0.85 ? this.lockedTargetId : null,
    );
    this.audio.playMissileLaunch();
    this.cameraShake = Math.min(1.0, this.cameraShake + 0.25);
  }

  private tryFireRadarMissile(): void {
    const preset = this.getLoadout();
    if (!this.alive || !preset.radarMissileKind || this.unitType === 'AA_VEHICLE' || this.onGround) return;
    if (this.radarMissiles <= 0 || this.radarMissileCooldown > 0) return;

    this.radarMissileCooldown = 1.25;
    this.radarMissiles -= 1;

    _fwd.set(0, 0, -1).applyQuaternion(this.playerQuat).normalize();
    _up.set(0, 1, 0).applyQuaternion(this.playerQuat).normalize();
    _v1.copy(this.playerPos).addScaledVector(_fwd, 8).addScaledVector(_up, -1.3);

    this.net.sendFireMissile(
      preset.radarMissileKind,
      'RADAR',
      { x: _v1.x, y: _v1.y, z: _v1.z },
      { x: this.playerQuat.x, y: this.playerQuat.y, z: this.playerQuat.z, w: this.playerQuat.w },
      { x: this.playerVel.x, y: this.playerVel.y, z: this.playerVel.z },
      this.radarLockProgress >= 0.8 ? this.radarLockedTargetId : null,
    );
    this.audio.playMissileLaunch();
    this.cameraShake = Math.min(1.1, this.cameraShake + 0.28);
  }

  private tryDeployFlare(): void {
    if (!this.alive || this.flares <= 0 || this.flareCooldown > 0 || this.onGround) return;
    this.flareCooldown = 0.85;
    this.flares -= 1;

    _fwd.set(0, 0, 1).applyQuaternion(this.playerQuat).normalize();
    for (let i = -1; i <= 1; i += 2) {
      _right.set(1, 0, 0).applyQuaternion(this.playerQuat).normalize();
      _v1.copy(this.playerVel).multiplyScalar(0.5).addScaledVector(_right, i * 26).addScaledVector(_fwd, 25);
      this.net.sendDeployFlare(
        { x: this.playerPos.x, y: this.playerPos.y - 1.5, z: this.playerPos.z },
        { x: _v1.x, y: _v1.y, z: _v1.z },
      );
    }
    this.audio.playFlarePop();
  }

  private tryDeployChaff(): void {
    if (!this.alive || this.chaff <= 0 || this.chaffCooldown > 0 || this.onGround) return;
    this.chaffCooldown = 0.9;
    this.chaff -= 1;

    _fwd.set(0, 0, 1).applyQuaternion(this.playerQuat).normalize();
    for (let i = -1; i <= 1; i += 2) {
      _right.set(1, 0, 0).applyQuaternion(this.playerQuat).normalize();
      _v1.copy(this.playerVel).multiplyScalar(0.35).addScaledVector(_right, i * 34).addScaledVector(_fwd, 32);
      this.net.sendDeployChaff(
        { x: this.playerPos.x, y: this.playerPos.y - 0.8, z: this.playerPos.z },
        { x: _v1.x, y: _v1.y, z: _v1.z },
      );
    }
    this.audio.playChaffPop();
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsed += dt;

    if (this.combatBanner) {
      this.combatBanner.timer -= dt;
      if (this.combatBanner.timer <= 0) this.combatBanner = null;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.renderer.render(this.scene, this.camera);
      this.scheduleNextFrame();
      return;
    }

    if (this.phase === 'TITLE') {
      this.updateTitleShowcase(dt);
    } else if (this.phase === 'PLAYING') {
      if (this.unitType === 'AA_VEHICLE') {
        this.updateAaVehicleControl(dt);
        this.updateAaCamera(dt);
      } else {
        this.updateFlight(dt);
        this.updateGameplayCamera(dt);
      }
      this.updateRemoteEntities(dt);
      this.updateLockOn(dt);
      const scanHalf = getRadarScanHalfAngleDeg(this.radarMode);
      const sweepSpeed = this.radarMode === 'RWS' ? 128 : this.radarMode === 'TWS' ? 98 : 88;
      if (this.radarMode === 'STT') {
        const sttId = this.radarLockedTargetId || this.lockedTargetId || this.preferredTargetId;
        const sttPlayer = sttId ? this.serverPlayers.find((p) => p.id === sttId && p.alive) : undefined;
        if (sttPlayer) {
          _euler.setFromQuaternion(this.playerQuat, 'YXZ');
          const cosY = Math.cos(_euler.y);
          const sinY = Math.sin(_euler.y);
          const rx = sttPlayer.pos.x - this.playerPos.x;
          const rz = sttPlayer.pos.z - this.playerPos.z;
          const lx = rx * cosY - rz * sinY;
          const lz = rx * sinY + rz * cosY;
          const targetAz = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(Math.atan2(lx, -lz)), -scanHalf, scanHalf);
          this.radarSweepDeg = THREE.MathUtils.lerp(this.radarSweepDeg, targetAz, 1 - Math.exp(-16 * dt));
        } else {
          this.radarSweepDeg += this.radarSweepDir * sweepSpeed * dt;
          if (this.radarSweepDeg >= scanHalf) {
            this.radarSweepDeg = scanHalf;
            this.radarSweepDir = -1;
          } else if (this.radarSweepDeg <= -scanHalf) {
            this.radarSweepDeg = -scanHalf;
            this.radarSweepDir = 1;
          }
        }
      } else {
        this.radarSweepDeg += this.radarSweepDir * sweepSpeed * dt;
        if (this.radarSweepDeg >= scanHalf) {
          this.radarSweepDeg = scanHalf;
          this.radarSweepDir = -1;
        } else if (this.radarSweepDeg <= -scanHalf) {
          this.radarSweepDeg = -scanHalf;
          this.radarSweepDir = 1;
        }
      }
    }

    this.updateInstancedPools(dt);
    this.effects.update(dt);
    if (this.world) {
      this.world.update(this.elapsed, this.phase === 'TITLE' ? _v1.set(0, 760, 850) : this.playerPos);
    }

    this.renderer.render(this.scene, this.camera);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.04) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    this.scheduleNextFrame();
  }

  private updateTitleShowcase(dt: number): void {
    if (this.showcaseRig) {
      const bank = Math.sin(this.elapsed * 0.45) * 0.28;
      const pitch = Math.sin(this.elapsed * 0.35) * 0.08;
      this.showcaseRig.root.position.set(
        Math.sin(this.elapsed * 0.22) * 140,
        760 + Math.sin(this.elapsed * 0.5) * 18,
        850 - Math.cos(this.elapsed * 0.22) * 140,
      );
      this.showcaseRig.root.rotation.set(pitch, -this.elapsed * 0.22 + Math.PI * 0.5, bank, 'YXZ');
      this.showcaseRig.update({
        throttle: 0.85,
        afterburner: true,
        pitchInput: pitch,
        rollInput: bank,
        yawInput: 0,
        missilesRemaining: 6,
        bombsRemaining: 0,
        firingCannon: false,
        time: this.elapsed,
        isCockpitView: false,
        gearAmount: 0,
        vtolHover: false,
        wingSweep: 0.35,
        airbrake: false,
      });

      const angle = this.elapsed * 0.24 + 0.9;
      _camTargetPos.set(
        this.showcaseRig.root.position.x + Math.cos(angle) * 23,
        this.showcaseRig.root.position.y + 6.0 + Math.sin(this.elapsed * 0.3) * 1.6,
        this.showcaseRig.root.position.z + Math.sin(angle) * 23,
      );
      const damp = 1 - Math.exp(-5 * dt);
      if (!this.cameraInitialized) {
        this.camera.position.copy(_camTargetPos);
        this.cameraInitialized = true;
      } else {
        this.camera.position.lerp(_camTargetPos, damp);
      }
      _camLookAt.copy(this.showcaseRig.root.position).add(_v1.set(0, 0.5, 0));
      this.camera.lookAt(_camLookAt);
    }
  }

  private emitAircraftTrails(
    rig: UnifiedAirRig,
    pos: THREE.Vector3,
    quat: THREE.Quaternion,
    vel: THREE.Vector3,
    speed: number,
    hpRatio: number,
    gLoad: number,
    onGround: boolean,
    parts?: AircraftPartHealth,
  ): void {
    if (onGround) return;

    const engineDamaged = parts ? parts.engine < 55 || parts.fuelTank < 50 : false;
    // Damaged smoke plume & fuel vapor leak
    if (hpRatio < 0.48 || engineDamaged) {
      _v1.copy(rig.exhaustLocal).applyQuaternion(quat).add(pos);
      this.effects.spawnSmokeTrail(
        _v1.x,
        _v1.y,
        _v1.z,
        vel.x,
        vel.y,
        vel.z,
        hpRatio < 0.24 || (parts?.engine ?? 100) < 35 ? 2.1 : 1.4,
        true,
      );
      if ((hpRatio < 0.24 || (parts?.fuelTank ?? 100) < 40) && Math.random() < 0.45) {
        this.effects.spawnSmokeTrail(_v1.x, _v1.y, _v1.z, vel.x, vel.y, vel.z, 1.1, false);
      }
    }

    // Wingtip vortices & high-altitude contrails
    const highG = Math.abs(gLoad) >= 3.2 && speed > 130;
    const highAlt = pos.y >= 1050 && speed > 165;
    if (highG || highAlt) {
      _v1.copy(rig.leftWingtipLocal).applyQuaternion(quat).add(pos);
      _v2.copy(rig.rightWingtipLocal).applyQuaternion(quat).add(pos);
      const size = highAlt ? 1.15 : 0.65;
      const life = highAlt ? 1.55 : 0.7;
      this.effects.spawnContrail(_v1.x, _v1.y, _v1.z, 0, 0, 0, size, 0xf8fafc, life);
      this.effects.spawnContrail(_v2.x, _v2.y, _v2.z, 0, 0, 0, size, 0xf8fafc, life);
    }
  }

  private updateFlight(dt: number): void {
    this.missileFireCooldown = Math.max(0, this.missileFireCooldown - dt);
    this.radarMissileCooldown = Math.max(0, this.radarMissileCooldown - dt);
    this.bombCooldown = Math.max(0, this.bombCooldown - dt);
    this.flareCooldown = Math.max(0, this.flareCooldown - dt);
    this.chaffCooldown = Math.max(0, this.chaffCooldown - dt);
    this.cannonCooldown = Math.max(0, this.cannonCooldown - dt);
    this.bingoAlertCooldown = Math.max(0, this.bingoAlertCooldown - dt);
    this.stallAudioCooldown = Math.max(0, this.stallAudioCooldown - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt * 3.5);
    this.missileWarningTimer = Math.max(0, this.missileWarningTimer - dt);
    if (this.missileWarningTimer <= 0) this.activeWarningPos = null;
    this.cameraShake = Math.max(0, this.cameraShake - dt * 2.8);

    const specs = this.getSpecs();
    this.maxFuel = specs.maxFuelKg;

    if (!this.alive || this.matchWinner) {
      this.hideAllLocalRigs();
      this.bombImpactGroup.visible = false;
      this.audio.updateFlightLoop(false, 0, false, 0, false, false, 'IR');
      return;
    }
    this.syncLocalRigVisibility();

    const prevY = this.playerPos.y;
    const pitchSign = this.invertPitch ? -1 : 1;
    let kbPitch = 0;
    let kbRoll = 0;
    let yawCmd = 0;

    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) kbPitch += 1 * pitchSign;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) kbPitch -= 1 * pitchSign;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) kbRoll -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) kbRoll += 1;
    if (this.heldKeys.has('KeyQ')) yawCmd -= 1;
    if (this.heldKeys.has('KeyE')) yawCmd += 1;

    const impulseDecay = Math.exp(-6.2 * dt);
    this.mousePitchImpulse *= impulseDecay;
    this.mouseRollImpulse *= impulseDecay;
    if (Math.abs(this.mousePitchImpulse) < 0.008) this.mousePitchImpulse = 0;
    if (Math.abs(this.mouseRollImpulse) < 0.008) this.mouseRollImpulse = 0;

    if (this.onGround) {
      this.mouseRollImpulse = 0;
    }

    const pitchCmd = THREE.MathUtils.clamp(
      kbPitch + this.mousePitchImpulse + this.touchInput.pitch * pitchSign,
      -1,
      1,
    );
    const rollCmd = THREE.MathUtils.clamp(
      kbRoll + (this.onGround ? 0 : this.mouseRollImpulse) + this.touchInput.roll,
      -1,
      1,
    );
    const yawTotal = THREE.MathUtils.clamp(yawCmd + this.touchInput.yaw, -1, 1);
    const burnerKey = this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight');
    const brakeKey = this.heldKeys.has('ControlLeft') || this.heldKeys.has('ControlRight');

    const inputDamp = 1 - Math.exp(-18 * dt);
    this.smoothPitch = THREE.MathUtils.lerp(this.smoothPitch, pitchCmd, inputDamp);
    this.smoothRoll = THREE.MathUtils.lerp(this.smoothRoll, rollCmd, inputDamp);
    this.smoothYaw = THREE.MathUtils.lerp(this.smoothYaw, yawTotal, inputDamp);

    const engineFlameout = this.fuel <= 0;
    const canBurner = isAfterburnerCapableUnit(this.unitType) && !engineFlameout && this.fuel > specs.maxFuelKg * 0.03;

    // Persistent Throttle + Continuous Ctrl-down Auto-Airbrake Management
    if (engineFlameout) {
      this.afterburner = false;
      this.throttle = 0;
      this.ctrlAirbrakeHoldTime = 0;
      this.touchInput.throttleTarget = null;
      this.touchInput.afterburner = false;
    } else {
      if (burnerKey) {
        this.ctrlAirbrakeHoldTime = 0;
        this.touchInput.throttleTarget = null;
        this.touchInput.afterburner = false;
        this.throttle = Math.min(1.0, this.throttle + 0.85 * dt);
        if (this.ctrlAutoAirbrake && this.throttle > 0.12) {
          this.airbrake = false;
          this.ctrlAutoAirbrake = false;
        }
        if (this.throttle >= 0.999 && canBurner) {
          this.afterburner = true;
        }
      } else if (brakeKey) {
        this.touchInput.throttleTarget = null;
        this.touchInput.afterburner = false;
        if (this.afterburner) {
          this.afterburner = false;
          this.ctrlAirbrakeHoldTime = 0;
        } else if (this.throttle > 0.001) {
          this.throttle = Math.max(0.0, this.throttle - 0.85 * dt);
          this.ctrlAirbrakeHoldTime = 0;
        } else {
          this.throttle = 0;
          this.ctrlAirbrakeHoldTime += dt;
          if (!this.airbrake && this.ctrlAirbrakeHoldTime >= 0.08) {
            this.airbrake = true;
            this.ctrlAutoAirbrake = true;
            this.audio.playFlapToggle();
            this.combatBanner = {
              text: '에어브레이크 전개 [CTRL]',
              subtext: '쓰로틀 0% 유지 감속 중 · [Shift] 가속 시 해제',
              tone: 'base',
              timer: 1.4,
            };
          }
        }
      } else {
        this.ctrlAirbrakeHoldTime = 0;
        if (this.touchInput.throttleTarget !== null) {
          const target = THREE.MathUtils.clamp(this.touchInput.throttleTarget, 0, 1);
          this.throttle = THREE.MathUtils.lerp(this.throttle, target, 1 - Math.exp(-10 * dt));
          if (Math.abs(this.throttle - target) < 0.004) this.throttle = target;
          if (this.ctrlAutoAirbrake && target > 0.12) {
            this.airbrake = false;
            this.ctrlAutoAirbrake = false;
          }
          this.afterburner = canBurner && this.touchInput.afterburner && target >= 0.98;
        }
      }
      if (!canBurner) {
        this.afterburner = false;
      }
    }

    const opRunways = new Set<string>();
    for (const rw of this.runways) {
      if (rw.hp > 0) opRunways.add(rw.id);
    }
    const runwayInfo = isOverRunway(
      this.playerPos.x,
      this.playerPos.z,
      this.currentMapId,
      opRunways.size > 0 ? opRunways : undefined,
    );
    const rwStatus = runwayInfo.runwayId ? this.runways.find((r) => r.id === runwayInfo.runwayId) : undefined;
    const rwIntact = rwStatus ? rwStatus.hp > 0 : true;
    const anyFriendlyIntact =
      this.runways.length === 0 || this.runways.some((r) => r.team === this.team && r.hp > 0);
    const terrainH = terrainHeightAt(this.playerPos.x, this.playerPos.z, this.currentMapId);

    // G-stamina: retains responsive control authority even under high maneuver loads
    const glocFactor = this.gStamina < 8 ? 0.85 : 1.0;
    const wasOnGround = this.onGround;
    const prevFuel = this.fuel;
    const takeoffBlocked =
      this.onGround &&
      !specs.vtolCapable &&
      ((runwayInfo.onRunway && !rwIntact) || (!runwayInfo.onRunway && !anyFriendlyIntact));
    const surfaceElev = runwayInfo.onRunway ? runwayInfo.elevation : Math.max(WATER_LEVEL, terrainH);

    const physState: FlightPhysicsState = {
      pos: { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z },
      quat: { x: this.playerQuat.x, y: this.playerQuat.y, z: this.playerQuat.z, w: this.playerQuat.w },
      vel: { x: this.playerVel.x, y: this.playerVel.y, z: this.playerVel.z },
      speed: this.speed,
      iasSpeed: this.iasSpeed,
      mach: this.speed / 340.3,
      aoaDeg: this.aoaDeg,
      airDensityRatio: computeAirDensityRatio(this.playerPos.y),
      gLoad: this.gLoad,
      gStamina: this.gStamina,
      engineTemp: this.engineTemp,
      fuel: this.fuel,
      onGround: this.onGround,
      vtolHover: this.vtolHover,
      gearDown: this.manualGearDown,
      flapsLevel: this.flapsLevel,
      airbrake: this.airbrake,
      wingSweep: this.wingSweep,
      carrierArrested: this.carrierArrested,
      stalled: this.stallWarning,
      stallIntensity: 0,
      overGEventDamage: 0,
      hardLandingGearDamage: 0,
      crashed: false,
    };

    const physInput: AerodynamicInput = {
      pitchCmd: this.smoothPitch * glocFactor,
      rollCmd: this.smoothRoll * glocFactor,
      yawCmd: this.smoothYaw * glocFactor,
      throttle: takeoffBlocked ? 0 : this.throttle,
      afterburner: !takeoffBlocked && this.afterburner,
      gearDown: this.manualGearDown,
      flapsLevel: this.flapsLevel,
      airbrake: this.airbrake,
      vtolHover: this.vtolHover,
      wheelBrake:
        brakeKey ||
        this.touchInput.brake ||
        (this.touchInput.throttleTarget !== null && this.touchInput.throttleTarget <= 0.02),
      fuelJettison: this.fuelJettison,
    };

    const nextS = stepFixedWingFlight(
      physState,
      physInput,
      specs,
      this.parts,
      {
        groundHeightM: surfaceElev,
        onRunway: runwayInfo.onRunway && rwIntact && !runwayInfo.isCarrier,
        onCarrierDeck: runwayInfo.onRunway && rwIntact && runwayInfo.isCarrier,
        weather: this.weather,
        timeSec: this.elapsed,
        arenaRadius: ARENA_RADIUS,
      },
      dt,
    );

    this.playerPos.set(nextS.pos.x, nextS.pos.y, nextS.pos.z);
    this.playerQuat.set(nextS.quat.x, nextS.quat.y, nextS.quat.z, nextS.quat.w);
    this.playerVel.set(nextS.vel.x, nextS.vel.y, nextS.vel.z);
    this.speed = nextS.speed;
    this.iasSpeed = nextS.iasSpeed;
    this.onGround = nextS.onGround;
    this.manualGearDown = nextS.gearDown;
    this.gearAmount = THREE.MathUtils.lerp(this.gearAmount, this.manualGearDown ? 1 : 0, 1 - Math.exp(-5 * dt));
    this.vtolHover = nextS.vtolHover;
    this.wingSweep = nextS.wingSweep;
    this.carrierArrested = nextS.carrierArrested;
    this.fuel = nextS.fuel;
    this.gLoad = nextS.gLoad;
    this.peakG = this.onGround ? 1.0 : Math.max(this.peakG, Math.abs(nextS.gLoad));
    this.aoaDeg = nextS.aoaDeg;
    this.gStamina = nextS.gStamina;
    this.engineTemp = nextS.engineTemp;
    this.stallWarning = nextS.stalled;
    this.isGliding = Boolean(nextS.isGliding);
    this.glideRatio = nextS.glideRatio ?? 10;
    this.updraftMps = nextS.updraftMps ?? 0;
    this.takeoffBlocked = takeoffBlocked;
    this.fuelLeaking = this.parts.fuelTank < 65;

    // Enforce operational theater boundary gently
    const radialDist = Math.hypot(this.playerPos.x, this.playerPos.z);
    if (radialDist > ARENA_RADIUS * 0.98) {
      const invR = (ARENA_RADIUS * 0.98) / radialDist;
      this.playerPos.x *= invR;
      this.playerPos.z *= invR;
    }

    if (nextS.crashed) {
      this.playerPos.y = Math.max(WATER_LEVEL, terrainH, runwayInfo.onRunway ? runwayInfo.elevation : WATER_LEVEL) + 4;
      this.net.sendTerrainCrash();
      this.effects.spawnBurst(this.playerPos.x, this.playerPos.y, this.playerPos.z, 34, 0xff6b2b, 95);
      this.effects.spawnShockwave(this.playerPos.x, this.playerPos.y, this.playerPos.z, 1.2);
      this.audio.playExplosion();
      this.alive = false;
      return;
    }

    const landedOnRunway = !wasOnGround && nextS.onGround && runwayInfo.onRunway && runwayInfo.team === this.team;
    if (landedOnRunway) {
      this.combatBanner = {
        text: runwayInfo.isCarrier ? '항공모함 어레스팅 착함 성공' : '활주로 착륙 성공',
        subtext:
          nextS.hardLandingGearDamage > 0
            ? '경착륙 충격으로 랜딩기어 손상 · 정지 시 수리/재무장'
            : 'Ctrl 감속 정지 시 재급유 · 재무장 · 부품 수리 자동 진행',
        tone: 'base',
        timer: 2.3,
      };
    }

    if (nextS.hardLandingGearDamage > 0) {
      this.cameraShake = Math.min(1.8, this.cameraShake + 0.7);
      this.net.sendStructuralDamage('gear', Math.round(nextS.hardLandingGearDamage), 'HARD_LANDING');
    }

    if (nextS.overGEventDamage > 0) {
      this.overGDamageAccum += nextS.overGEventDamage;
      if (this.overGDamageAccum >= 4) {
        this.net.sendStructuralDamage('wing', Math.round(this.overGDamageAccum), 'OVER_G');
        this.overGDamageAccum = 0;
      }
    }

    if (this.stallWarning && !this.onGround && this.stallAudioCooldown <= 0) {
      this.stallAudioCooldown = 1.65;
      this.audio.playStallWarning();
    }

    const bingoFuelWarning =
      !this.onGround &&
      nextS.fuel > 0 &&
      nextS.fuel <= specs.maxFuelKg * 0.22 &&
      prevFuel > specs.maxFuelKg * 0.22;
    if (bingoFuelWarning && this.bingoAlertCooldown <= 0) {
      this.bingoAlertCooldown = 14;
      this.audio.playBingoFuelWarning();
    }

    _fwd.set(0, 0, -1).applyQuaternion(this.playerQuat).normalize();

    const rawVsi = (this.playerPos.y - prevY) / Math.max(0.001, dt);
    this.vsiMps = THREE.MathUtils.lerp(this.vsiMps, rawVsi, 1 - Math.exp(-8 * dt));

    // Internal Cannon (blocked on ground)
    const firingCannon =
      !this.onGround && (this.heldKeys.has('Space') || this.mouseFire || this.touchInput.firingCannon);
    this.firingCannonLocal = firingCannon && !this.cannonOverheated;
    if (this.cannonOverheated) {
      this.cannonHeat = Math.max(0, this.cannonHeat - dt * 0.38);
      if (this.cannonHeat <= 0.15) this.cannonOverheated = false;
    } else if (firingCannon) {
      const isA10 = this.unitType === 'A10';
      const isHarrier = this.unitType === 'AV8B';
      this.cannonHeat = Math.min(1, this.cannonHeat + dt * (isA10 ? 0.22 : 0.28));
      if (this.cannonHeat >= 1) this.cannonOverheated = true;
      if (this.cannonCooldown <= 0) {
        this.cannonCooldown = isA10 ? 0.055 : 0.075;
        if (this.localAirRig) {
          _v1.copy(this.localAirRig.muzzleLocal).applyQuaternion(this.playerQuat).add(this.playerPos);
        } else {
          _v1.copy(this.playerPos).addScaledVector(_fwd, 7.5);
        }
        const cannonKind: ProjectileKind = getCannonKindForUnit(this.unitType);
        this.net.sendFireCannon(
          { x: _v1.x, y: _v1.y, z: _v1.z },
          { x: _fwd.x, y: _fwd.y, z: _fwd.z },
          cannonKind,
        );
        if (isA10 || isHarrier) this.audio.playGau8Shot();
        else this.audio.playCannonShot();
      }
    } else {
      this.cannonHeat = Math.max(0, this.cannonHeat - dt * 0.34);
    }

    const totalVisualMissiles = this.missiles + this.radarMissiles;
    const isCockpit = this.cameraMode === 'COCKPIT';

    if (this.localAirRig) {
      this.localAirRig.root.position.copy(this.playerPos);
      this.localAirRig.root.quaternion.copy(this.playerQuat);
      this.localAirRig.update({
        throttle: this.throttle,
        afterburner: this.afterburner,
        pitchInput: this.smoothPitch,
        rollInput: this.smoothRoll,
        yawInput: this.smoothYaw,
        missilesRemaining: totalVisualMissiles,
        bombsRemaining: this.bombs,
        firingCannon: this.firingCannonLocal,
        time: this.elapsed,
        isCockpitView: isCockpit,
        gearAmount: this.gearAmount,
        vtolHover: this.vtolHover,
        wingSweep: this.wingSweep,
        airbrake: this.airbrake,
      });

      this.localTrailTimer += dt;
      if (this.localTrailTimer >= 0.045) {
        this.localTrailTimer = 0;
        this.emitAircraftTrails(
          this.localAirRig,
          this.playerPos,
          this.playerQuat,
          this.playerVel,
          this.speed,
          this.hp / Math.max(1, this.maxHp),
          this.gLoad,
          this.onGround,
          this.parts,
        );
      }
    }

    if (this.cockpitInterior && isCockpit) {
      const eye = this.localAirRig?.cockpitEyeLocal ?? _v2.set(0, 1.08, -3.5);
      this.cockpitInterior.root.position
        .set(eye.x, eye.y, eye.z)
        .applyQuaternion(this.playerQuat)
        .add(this.playerPos);
      this.cockpitInterior.root.quaternion.copy(this.playerQuat);
      updateCockpitInterior(this.cockpitInterior, {
        pitchInput: this.smoothPitch,
        rollInput: this.smoothRoll,
        throttle: this.throttle,
        afterburner: this.afterburner,
        airbrake: this.airbrake,
        gearDown: this.manualGearDown || this.gearAmount > 0.25,
        flapsLevel: this.flapsLevel,
        ecmActive: this.ecmActive,
        radarEmitting: this.radarEmitting,
        stallWarning: this.stallWarning,
        hasWarning:
          (this.missileWarningTimer > 0 && this.rwrWarningKind !== 'SCAN') ||
          this.takeoffBlocked ||
          this.stallWarning ||
          this.lastCockpitTerrainWarning ||
          this.fuel <= this.maxFuel * 0.25,
        speedKnots: this.iasSpeed * 1.94384,
        altitudeMeters: this.playerPos.y,
        vsiMps: Math.round(this.playerVel.y),
        pitchDeg: this.lastCockpitPitchDeg,
        rollDeg: this.lastCockpitRollDeg,
        headingDeg: this.lastCockpitHeadingDeg,
        fuelPct: (this.fuel / Math.max(1, this.maxFuel)) * 100,
        hpPct: (this.hp / Math.max(1, this.maxHp)) * 100,
        parts: this.parts,
        missiles: this.missiles,
        radarMissiles: this.radarMissiles,
        bombs: this.bombs,
        flares: this.flares,
        chaff: this.chaff,
        radarMode: this.radarMode,
        radarRangeMeters: this.radarScaleStepsKm[this.radarScaleIdx] * 1000,
        radarSweepDeg: this.radarSweepDeg,
        ownTeam: this.team,
        radarBlips: this.lastCockpitRadarBlips,
        time: this.elapsed,
      });
    }

    this.audio.updateFlightLoop(
      true,
      this.throttle,
      this.afterburner,
      Math.max(this.lockProgress, this.radarLockProgress),
      this.lockProgress >= 0.85 || this.radarLockProgress >= 0.8,
      this.missileWarningTimer > 0,
      this.incomingSeeker,
      this.rwrWarningKind,
    );

    this.netSyncTimer += dt;
    if (this.netSyncTimer >= 0.05) {
      this.netSyncTimer = 0;
      this.net.sendFlightUpdate({
        pos: { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z },
        quat: { x: this.playerQuat.x, y: this.playerQuat.y, z: this.playerQuat.z, w: this.playerQuat.w },
        vel: { x: this.playerVel.x, y: this.playerVel.y, z: this.playerVel.z },
        speed: this.speed,
        throttle: this.throttle,
        afterburner: this.afterburner,
        onGround: this.onGround,
        gearDown: this.manualGearDown,
        vtolHover: this.vtolHover,
        wingSweep: this.wingSweep,
        fuel: this.fuel,
        gLoad: this.gLoad,
        pitchInput: this.smoothPitch,
        rollInput: this.smoothRoll,
        yawInput: this.smoothYaw,
        flapsLevel: this.flapsLevel,
        airbrake: this.airbrake,
        ecmActive: this.ecmActive,
        radarEmitting: this.radarEmitting,
        gStamina: this.gStamina,
        engineTemp: this.engineTemp,
      });
    }
  }

  private updateAaVehicleControl(dt: number): void {
    this.missileFireCooldown = Math.max(0, this.missileFireCooldown - dt);
    this.cannonCooldown = Math.max(0, this.cannonCooldown - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt * 3.5);
    this.aaRecoil = Math.max(0, this.aaRecoil - dt * 4.5);
    this.cameraShake = Math.max(0, this.cameraShake - dt * 2.8);

    if (!this.alive || this.matchWinner) {
      this.hideAllLocalRigs();
      this.audio.updateFlightLoop(false, 0, false, 0, false, false);
      return;
    }
    this.syncLocalRigVisibility();

    let driveCmd = 0;
    let steerCmd = 0;
    if (this.heldKeys.has('KeyW')) driveCmd += 1;
    if (this.heldKeys.has('KeyS')) driveCmd -= 1;
    if (this.heldKeys.has('KeyA')) steerCmd -= 1;
    if (this.heldKeys.has('KeyD')) steerCmd += 1;
    driveCmd = THREE.MathUtils.clamp(driveCmd + this.touchInput.pitch, -1, 1);
    steerCmd = THREE.MathUtils.clamp(steerCmd + this.touchInput.roll, -1, 1);

    if (this.heldKeys.has('ArrowLeft')) this.aaTurretYaw += 1.45 * dt;
    if (this.heldKeys.has('ArrowRight')) this.aaTurretYaw -= 1.45 * dt;
    if (this.heldKeys.has('ArrowUp')) this.aaTurretPitch = Math.min(1.44, this.aaTurretPitch + 1.1 * dt);
    if (this.heldKeys.has('ArrowDown')) this.aaTurretPitch = Math.max(-0.04, this.aaTurretPitch - 1.1 * dt);

    this.aaZoom = this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight') || this.touchInput.zoom;

    const targetSpeed = driveCmd > 0 ? 28 : driveCmd < 0 ? -16 : 0;
    this.speed = THREE.MathUtils.lerp(this.speed, targetSpeed, 1 - Math.exp(-5 * dt));
    this.aaHeading -= steerCmd * 1.15 * dt;

    const moveX = -Math.sin(this.aaHeading) * this.speed * dt;
    const moveZ = -Math.cos(this.aaHeading) * this.speed * dt;
    const nextX = THREE.MathUtils.clamp(this.playerPos.x + moveX, -ARENA_RADIUS * 0.9, ARENA_RADIUS * 0.9);
    const nextZ = THREE.MathUtils.clamp(this.playerPos.z + moveZ, -ARENA_RADIUS * 0.9, ARENA_RADIUS * 0.9);
    const nextH = terrainHeightAt(nextX, nextZ, this.currentMapId);

    if (nextH >= WATER_LEVEL + 0.5) {
      this.playerPos.x = nextX;
      this.playerPos.z = nextZ;
      this.playerPos.y = nextH;
    } else {
      this.speed = 0;
      this.playerPos.y = Math.max(WATER_LEVEL + 0.5, terrainHeightAt(this.playerPos.x, this.playerPos.z, this.currentMapId));
    }

    this.aaWheelSpin += this.speed * dt * 0.9;
    this.playerVel.set(-Math.sin(this.aaHeading) * this.speed, 0, -Math.cos(this.aaHeading) * this.speed);

    const fwdX = -Math.sin(this.aaHeading);
    const fwdZ = -Math.cos(this.aaHeading);
    const rightX = Math.cos(this.aaHeading);
    const rightZ = -Math.sin(this.aaHeading);
    const hF = terrainHeightAt(this.playerPos.x + fwdX * 2.5, this.playerPos.z + fwdZ * 2.5, this.currentMapId);
    const hB = terrainHeightAt(this.playerPos.x - fwdX * 2.5, this.playerPos.z - fwdZ * 2.5, this.currentMapId);
    const hR = terrainHeightAt(this.playerPos.x + rightX * 1.8, this.playerPos.z + rightZ * 1.8, this.currentMapId);
    const hL = terrainHeightAt(this.playerPos.x - rightX * 1.8, this.playerPos.z - rightZ * 1.8, this.currentMapId);

    const slopePitch = Math.atan2(hF - hB, 5.0);
    const slopeRoll = Math.atan2(hL - hR, 3.6);

    if (this.localAaRig) {
      this.localAaRig.root.position.copy(this.playerPos);
      this.localAaRig.root.rotation.set(slopePitch, this.aaHeading, slopeRoll, 'YXZ');
      updateAaVehicleRig(
        this.localAaRig,
        this.aaTurretYaw,
        this.aaTurretPitch,
        this.aaWheelSpin,
        this.aaRecoil,
        this.elapsed,
        this.missiles,
      );
    }

    const firingFlak = this.heldKeys.has('Space') || this.mouseFire || this.touchInput.firingCannon;
    if (this.cannonOverheated) {
      this.cannonHeat = Math.max(0, this.cannonHeat - dt * 0.34);
      if (this.cannonHeat <= 0.15) this.cannonOverheated = false;
    } else if (firingFlak) {
      this.cannonHeat = Math.min(1, this.cannonHeat + dt * 0.24);
      if (this.cannonHeat >= 1) this.cannonOverheated = true;
      if (this.cannonCooldown <= 0) {
        this.cannonCooldown = 0.125;
        this.aaRecoil = 1.0;
        this.aaBarrelToggle = !this.aaBarrelToggle;

        const worldYaw = this.aaHeading + this.aaTurretYaw;
        _fwd.set(
          -Math.sin(worldYaw) * Math.cos(this.aaTurretPitch),
          Math.sin(this.aaTurretPitch),
          -Math.cos(worldYaw) * Math.cos(this.aaTurretPitch),
        ).normalize();

        if (this.localAaRig) {
          this.localAaRig.root.updateMatrixWorld(true);
          const localMuzzle = this.aaBarrelToggle
            ? this.localAaRig.muzzleLeftLocal
            : this.localAaRig.muzzleRightLocal;
          _v1.copy(localMuzzle);
          this.localAaRig.gunElevationGroup.localToWorld(_v1);
        } else {
          _v1.copy(this.playerPos).add(_v2.set(0, 3.3, 0));
        }

        this.net.sendFireFlak(
          { x: _v1.x, y: _v1.y, z: _v1.z },
          { x: _fwd.x, y: _fwd.y, z: _fwd.z },
        );
        this.audio.playFlakShot();
        this.cameraShake = Math.min(0.6, this.cameraShake + 0.12);
      }
    } else {
      this.cannonHeat = Math.max(0, this.cannonHeat - dt * 0.35);
    }

    this.audio.updateFlightLoop(
      true,
      0.18 + Math.abs(this.speed) / 45,
      false,
      this.radarLockProgress,
      this.radarLockProgress >= 0.7,
      false,
    );

    this.netSyncTimer += dt;
    if (this.netSyncTimer >= 0.05) {
      this.netSyncTimer = 0;
      this.net.sendAaUpdate({
        pos: { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z },
        heading: this.aaHeading,
        turretYaw: this.aaTurretYaw,
        turretPitch: this.aaTurretPitch,
        speed: this.speed,
      });
    }
  }

  private updateAaCamera(dt: number): void {
    if (!this.alive && this.killerId && !this.matchWinner && this.updateKillCam(dt)) {
      return;
    }
    const worldYaw = this.aaHeading + this.aaTurretYaw;
    _fwd.set(
      -Math.sin(worldYaw) * Math.cos(this.aaTurretPitch),
      Math.sin(this.aaTurretPitch),
      -Math.cos(worldYaw) * Math.cos(this.aaTurretPitch),
    ).normalize();

    if (this.cameraMode === 'COCKPIT') {
      _v1.set(this.playerPos.x, this.playerPos.y + 4.15, this.playerPos.z);
      this.camera.position.copy(_v1);
      _camLookAt.copy(_v1).addScaledVector(_fwd, 250);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(_camLookAt);
    } else {
      const dist = this.cameraMode === 'TACTICAL' ? 19 : 12.5;
      const height = this.cameraMode === 'TACTICAL' ? 7.5 : 5.2;
      _camTargetPos.set(
        this.playerPos.x - _fwd.x * dist,
        Math.max(
          terrainHeightAt(this.playerPos.x - _fwd.x * dist, this.playerPos.z - _fwd.z * dist, this.currentMapId) + 2.5,
          this.playerPos.y + height - _fwd.y * 4,
        ),
        this.playerPos.z - _fwd.z * dist,
      );
      if (!this.cameraInitialized) {
        this.camera.position.copy(_camTargetPos);
        this.cameraInitialized = true;
      } else {
        this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-12 * dt));
      }
      _camLookAt.set(
        this.playerPos.x + _fwd.x * 160,
        this.playerPos.y + 3.2 + _fwd.y * 160,
        this.playerPos.z + _fwd.z * 160,
      );
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(_camLookAt);
    }

    if (this.cameraShake > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake * 0.4;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.4;
    }

    const targetFov = this.aaZoom ? 24 : 58;
    if (Math.abs(this.camera.fov - targetFov) > 0.2) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-10 * dt));
      this.camera.updateProjectionMatrix();
    }
  }

  private updateRemoteEntities(dt: number): void {
    const posDamp = 1 - Math.exp(-14 * dt);
    const rotDamp = 1 - Math.exp(-14 * dt);

    for (const remote of this.remoteJets.values()) {
      if (!remote.alive) continue;
      remote.targetPos.addScaledVector(remote.vel, dt * 0.5);
      remote.rig.root.position.lerp(remote.targetPos, posDamp);
      remote.rig.root.quaternion.slerp(remote.targetQuat, rotDamp);
      const totalMsl = remote.missiles + remote.radarMissiles;
      const targetGear = remote.onGround || remote.gearDown ? 1 : 0;
      remote.gearAmount = THREE.MathUtils.lerp(remote.gearAmount, targetGear, 1 - Math.exp(-3.8 * dt));
      remote.rig.update({
        throttle: remote.throttle,
        afterburner: remote.afterburner,
        pitchInput: remote.pitchInput,
        rollInput: remote.rollInput,
        yawInput: remote.yawInput,
        missilesRemaining: totalMsl,
        bombsRemaining: remote.bombs,
        firingCannon: false,
        time: this.elapsed,
        isCockpitView: false,
        gearAmount: remote.gearAmount,
        vtolHover: remote.vtolHover,
        wingSweep: remote.wingSweep,
        airbrake: remote.airbrake,
      });

      remote.trailTimer += dt;
      if (remote.trailTimer >= 0.09) {
        remote.trailTimer = 0;
        const dist = remote.rig.root.position.distanceTo(this.playerPos);
        if (dist < 4200) {
          this.emitAircraftTrails(
            remote.rig,
            remote.rig.root.position,
            remote.rig.root.quaternion,
            remote.vel,
            remote.vel.length(),
            remote.hp / Math.max(1, remote.maxHp),
            1.5,
            remote.onGround,
            remote.parts,
          );
        }
      }
    }

    for (const veh of this.remoteVehicles.values()) {
      if (!veh.alive) continue;
      veh.rig.root.position.lerp(veh.targetPos, posDamp);
      veh.rig.root.rotation.y = veh.targetHeading;
      veh.wheelSpin += veh.speed * dt * 0.9;
      updateAaVehicleRig(
        veh.rig,
        veh.targetTurretYaw,
        veh.targetTurretPitch,
        veh.wheelSpin,
        0,
        this.elapsed,
        veh.missiles,
      );
    }
  }

  private updateLockOn(dt: number): void {
    if (!this.alive) {
      this.lockedTargetId = null;
      this.lockProgress = 0;
      this.radarLockedTargetId = null;
      this.radarLockProgress = 0;
      this.groundTargetId = null;
      return;
    }

    if (this.unitType === 'AA_VEHICLE') {
      const worldYaw = this.aaHeading + this.aaTurretYaw;
      _fwd.set(
        -Math.sin(worldYaw) * Math.cos(this.aaTurretPitch),
        Math.sin(this.aaTurretPitch),
        -Math.cos(worldYaw) * Math.cos(this.aaTurretPitch),
      ).normalize();
    } else {
      _fwd.set(0, 0, -1).applyQuaternion(this.playerQuat).normalize();
    }

    let bestIrId: string | null = null;
    let bestIrScore = -Infinity;
    let bestRadarId: string | null = null;
    let bestRadarScore = -Infinity;
    let bestGroundId: string | null = null;
    let bestGroundScore = -Infinity;

    const specs = this.getSpecs();
    const activeRadarMult = this.radarEmitting ? 1.0 : 0.18;
    const weatherIrMult = this.weather === 'STORM' ? 0.85 : this.weather === 'OVERCAST' ? 0.94 : 1.0;
    const maxRadarRange = specs.radarRange * (this.awacsLinked ? 1.25 : 1.0) * activeRadarMult;
    const activePreset = this.getLoadout();

    for (const p of this.serverPlayers) {
      if (!p.alive || p.id === this.playerId || p.team === this.team) continue;
      _v1.set(p.pos.x, p.pos.y, p.pos.z).sub(this.playerPos);
      const dist = _v1.length();
      if (dist < 40) continue;
      _v1.divideScalar(dist);
      const dot = _fwd.dot(_v1);
      const prefBonus = p.id === this.preferredTargetId ? 105 : 0;

      if (this.unitType !== 'AA_VEHICLE' && dist <= 2700 * weatherIrMult && dot > 0.89) {
        const score = dot * 1000 - dist * 0.12 + prefBonus;
        if (score > bestIrScore) {
          bestIrScore = score;
          bestIrId = p.id;
        }
      }

      const targetSpecs = getEffectiveFlightSpecs(p.unitType, p.customMod);
      const ecmTargetMult = p.ecmActive ? 0.68 : 1.0;
      const effectiveRadarRange =
        (this.awacsLinked && !this.radarEmitting ? specs.radarRange * 0.95 : maxRadarRange) *
        Math.min(1.4, Math.max(0.75, targetSpecs.rcs)) *
        ecmTargetMult;
      if (this.radarEmitting && (!p.stealthLowAlt || this.awacsLinked) && dist <= effectiveRadarRange && dot > 0.85) {
        const score = dot * 1000 - dist * 0.08 + prefBonus;
        if (score > bestRadarScore) {
          bestRadarScore = score;
          bestRadarId = p.id;
        }
      }
    }

    // Surface-to-Air Missile (SAM) Lock-On
    for (const m of this.serverMissiles) {
      if (m.kind !== 'SAM' || m.team === this.team) continue;
      _v1.set(m.pos.x, m.pos.y, m.pos.z).sub(this.playerPos);
      const dist = _v1.length();
      if (dist < 35 || dist > maxRadarRange) continue;
      _v1.divideScalar(dist);
      const dot = _fwd.dot(_v1);
      const prefBonus = m.id === this.preferredTargetId ? 120 : 0;

      if (this.unitType !== 'AA_VEHICLE' && dist <= 2600 && dot > 0.88) {
        const score = dot * 1000 - dist * 0.1 + prefBonus;
        if (score > bestIrScore) {
          bestIrScore = score;
          bestIrId = m.id;
        }
      }
      if (dot > 0.85) {
        const score = dot * 1000 - dist * 0.07 + prefBonus;
        if (score > bestRadarScore) {
          bestRadarScore = score;
          bestRadarId = m.id;
        }
      }
    }

    // Ground & Naval targets (AA vehicles + enemy strategic facilities/carriers/ships)
    if (this.unitType !== 'AA_VEHICLE') {
      const agRange =
        activePreset.bombKind === 'TAURUS' || activePreset.bombKind === 'AGM-86'
          ? 9500
          : activePreset.bombKind === 'HARM' || activePreset.bombKind === 'KH-31' || activePreset.bombKind === 'EXOCET'
            ? 7200
            : 4600;

      for (const v of this.serverVehicles) {
        if (!v.alive || v.team === this.team) continue;
        _v1.set(v.pos.x, v.pos.y + 1.8, v.pos.z).sub(this.playerPos);
        const dist = _v1.length();
        if (dist > agRange || dist < 40) continue;
        _v1.divideScalar(dist);
        const dot = _fwd.dot(_v1);
        const prefBonus = v.id === this.preferredGroundId ? 110 : 0;
        if (dist <= 2600 && dot > 0.89) {
          const score = dot * 1000 - dist * 0.12 + prefBonus;
          if (score > bestIrScore) {
            bestIrScore = score;
            bestIrId = v.id;
          }
        }
        if (dot > 0.86) {
          const gScore = dot * 1000 - dist * 0.07 + prefBonus;
          if (gScore > bestGroundScore) {
            bestGroundScore = gScore;
            bestGroundId = v.id;
          }
        }
      }

      for (const f of this.facilities) {
        if (f.destroyed || f.team === this.team) continue;
        _v1.set(f.x, f.y + 8, f.z).sub(this.playerPos);
        const dist = _v1.length();
        if (dist > agRange || dist < 50) continue;
        _v1.divideScalar(dist);
        const dot = _fwd.dot(_v1);
        if (dot <= 0.85) continue;
        let weaponBonus = f.id === this.preferredGroundId ? 140 : 0;
        if (activePreset.bombKind === 'HARM' && (f.kind === 'RADAR' || f.kind === 'AA_SITE')) {
          weaponBonus += 80;
        } else if (
          (activePreset.bombKind === 'EXOCET' || activePreset.bombKind === 'KH-31') &&
          (f.kind === 'CARRIER' || f.kind === 'FLEET')
        ) {
          weaponBonus += 80;
        }
        const gScore = dot * 1000 - dist * 0.05 + weaponBonus;
        if (gScore > bestGroundScore) {
          bestGroundScore = gScore;
          bestGroundId = f.id;
        }
      }
    }
    this.groundTargetId = bestGroundId;

    if (bestIrId && bestIrId === this.lockedTargetId) {
      this.lockProgress = Math.min(1, this.lockProgress + dt * 1.0);
    } else if (bestIrId) {
      this.lockedTargetId = bestIrId;
      this.lockProgress = 0.15;
    } else {
      this.lockedTargetId = null;
      this.lockProgress = Math.max(0, this.lockProgress - dt * 1.8);
    }

    if (bestRadarId && bestRadarId === this.radarLockedTargetId) {
      this.radarLockProgress = Math.min(1, this.radarLockProgress + dt * 0.88);
    } else if (bestRadarId) {
      this.radarLockedTargetId = bestRadarId;
      this.radarLockProgress = 0.12;
    } else {
      this.radarLockedTargetId = null;
      this.radarLockProgress = Math.max(0, this.radarLockProgress - dt * 1.8);
    }
  }

  private updateKillCam(dt: number): boolean {
    if (!this.killerId) return false;
    let found = false;
    let backDist = 28;
    let upDist = 7.5;
    let targetWorldUp = false;

    const remoteJet = this.remoteJets.get(this.killerId);
    if (remoteJet && remoteJet.alive) {
      _v2.copy(remoteJet.rig.root.position);
      _fwd.set(0, 0, -1).applyQuaternion(remoteJet.rig.root.quaternion).normalize();
      _up.set(0, 1, 0).applyQuaternion(remoteJet.rig.root.quaternion).normalize();
      backDist = (remoteJet.rig.chaseDistance || 24) * 1.25;
      upDist = (remoteJet.rig.chaseHeight || 6) * 1.3;
      found = true;
    } else {
      const remoteVeh = this.remoteVehicles.get(this.killerId);
      if (remoteVeh && remoteVeh.alive) {
        _v2.copy(remoteVeh.rig.root.position).add(_v1.set(0, 3, 0));
        _fwd.set(-Math.sin(remoteVeh.targetHeading), 0, -Math.cos(remoteVeh.targetHeading)).normalize();
        _up.set(0, 1, 0);
        backDist = 19;
        upDist = 8.5;
        targetWorldUp = true;
        found = true;
      } else {
        const sp = this.serverPlayers.find((p) => p.id === this.killerId && p.alive);
        if (sp) {
          _v2.set(sp.pos.x, sp.pos.y, sp.pos.z);
          _q1.set(sp.quat.x, sp.quat.y, sp.quat.z, sp.quat.w);
          _fwd.set(0, 0, -1).applyQuaternion(_q1).normalize();
          _up.set(0, 1, 0).applyQuaternion(_q1).normalize();
          backDist = 28;
          upDist = 8;
          found = true;
        } else {
          const fac = this.facilities.find((f) => f.id === this.killerId && !f.destroyed);
          if (fac) {
            _v2.set(fac.x, fac.y + 14, fac.z);
            const ang = this.elapsed * 0.4;
            _fwd.set(Math.sin(ang), 0, Math.cos(ang)).normalize();
            _up.set(0, 1, 0);
            backDist = fac.kind === 'CARRIER' ? 260 : 85;
            upDist = fac.kind === 'CARRIER' ? 70 : 34;
            targetWorldUp = true;
            found = true;
          }
        }
      }
    }

    if (!found) return false;

    if (this.camera.near !== 0.4) {
      this.camera.near = 0.4;
      this.camera.updateProjectionMatrix();
    }

    _right.crossVectors(_fwd, _up).normalize();
    const orbitSide = Math.sin(this.elapsed * 0.65) * (backDist * 0.32);

    _camTargetPos
      .copy(_v2)
      .addScaledVector(_fwd, -backDist)
      .addScaledVector(_right, orbitSide)
      .addScaledVector(targetWorldUp ? _up : _v1.set(0, 1, 0), upDist);

    const floorAtCam = Math.max(
      WATER_LEVEL,
      terrainHeightAt(_camTargetPos.x, _camTargetPos.z, this.currentMapId),
    );
    if (_camTargetPos.y < floorAtCam + 5.0) {
      _camTargetPos.y = floorAtCam + 5.0;
    }

    if (!this.cameraInitialized) {
      this.camera.position.copy(_camTargetPos);
      this.cameraInitialized = true;
    } else {
      this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-8.0 * dt));
    }

    _camLookAt.copy(_v2).addScaledVector(_fwd, 12);
    this.camera.up.lerp(_v1.set(0, 1, 0), 1 - Math.exp(-6 * dt)).normalize();
    this.camera.lookAt(_camLookAt);
    if (Math.abs(this.camera.fov - 56) > 0.2) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 56, 1 - Math.exp(-6 * dt));
      this.camera.updateProjectionMatrix();
    }
    return true;
  }

  private updateGameplayCamera(dt: number): void {
    if (!this.alive && this.killerId && !this.matchWinner && this.updateKillCam(dt)) {
      return;
    }
    _fwd.set(0, 0, -1).applyQuaternion(this.playerQuat).normalize();
    _up.set(0, 1, 0).applyQuaternion(this.playerQuat).normalize();

    if (this.cameraMode === 'COCKPIT') {
      const eye = this.localAirRig?.cockpitEyeLocal ?? _v2.set(0, 1.08, -3.5);
      const headDrop = THREE.MathUtils.clamp((this.gLoad - 1) * 0.009, -0.025, 0.048);
      const headLateral = THREE.MathUtils.clamp(this.smoothRoll * 0.026, -0.032, 0.032);
      const headSurge = this.airbrake ? -0.035 : this.afterburner ? 0.025 : 0;
      const buffetAmp =
        (this.stallWarning ? 0.012 : 0) +
        (this.airbrake && this.speed > 75 ? 0.005 : 0) +
        (this.firingCannonLocal ? 0.004 : 0) +
        this.cameraShake * 0.015;
      const jitX = buffetAmp > 0 ? Math.sin(this.elapsed * 58) * buffetAmp : 0;
      const jitY = buffetAmp > 0 ? Math.cos(this.elapsed * 73) * buffetAmp : 0;
      _v1
        .set(eye.x + headLateral + jitX, eye.y - headDrop + jitY, eye.z + headSurge)
        .applyQuaternion(this.playerQuat)
        .add(this.playerPos);
      this.camera.position.copy(_v1);
      // Subtle pilot head look-lead into turns for immersive cockpit awareness
      _right.set(1, 0, 0).applyQuaternion(this.playerQuat).normalize();
      _camLookAt
        .copy(this.playerPos)
        .addScaledVector(_fwd, 140)
        .addScaledVector(_right, this.smoothRoll * 4.5 + this.smoothYaw * 6.0)
        .addScaledVector(_up, this.smoothPitch * 3.5);
      this.camera.up.copy(_up);
      this.camera.lookAt(_camLookAt);
      this.camera.near = 0.14;
      const targetCockpitFov = this.afterburner ? 72 : this.airbrake ? 59 : 64;
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetCockpitFov, 1 - Math.exp(-5.5 * dt));
      this.camera.updateProjectionMatrix();
      return;
    }

    if (this.camera.near !== 0.4) {
      this.camera.near = 0.4;
      this.camera.updateProjectionMatrix();
    }

    const baseBack = this.localAirRig?.chaseDistance ?? 22;
    const baseUp = this.localAirRig?.chaseHeight ?? 5.5;
    const backDist = this.cameraMode === 'TACTICAL' ? baseBack * 1.48 : baseBack;
    const upDist = this.cameraMode === 'TACTICAL' ? baseUp * 0.62 : baseUp * 0.44;
    const lookForward = this.cameraMode === 'TACTICAL' ? 12 : 8;

    _camTargetPos
      .copy(this.playerPos)
      .addScaledVector(_fwd, -backDist)
      .addScaledVector(_up, upDist);

    const floorAtCam = Math.max(WATER_LEVEL, terrainHeightAt(_camTargetPos.x, _camTargetPos.z, this.currentMapId));
    if (_camTargetPos.y < floorAtCam + 3.5) {
      _camTargetPos.y = floorAtCam + 3.5;
    }

    // Lock 3rd-person camera directly in the aircraft frame so the jet stays fixed in screen center
    // and 360° loops/rolls rotate smoothly without lagging or sudden 180° horizon snaps.
    this.camera.position.copy(_camTargetPos);
    this.cameraInitialized = true;

    if (this.cameraShake > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake * 1.1;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 1.1;
    }

    _camLookAt.copy(this.playerPos).addScaledVector(_fwd, lookForward);
    this.camera.up.copy(_up);
    this.camera.lookAt(_camLookAt);

    const soundSpeed = Math.max(295, 340.3 - (this.playerPos.y / 11000) * 45);
    const physMach = this.speed / soundSpeed;
    // Dynamic supersonic FOV expansion gives thrilling sense of real speed
    const speedFovBonus = THREE.MathUtils.clamp((physMach - 0.75) * 12, 0, 16);
    const targetFov =
      (this.afterburner ? 66 : 60) +
      speedFovBonus +
      (this.unitType === 'MIG31' || this.unitType === 'SR71' ? 4 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-5 * dt));
      this.camera.updateProjectionMatrix();
    }
  }

  private updateInstancedPools(dt: number): void {
    let tCount = 0;
    for (let i = 0; i < this.serverProjectiles.length && tCount < 240; i++) {
      const prj = this.serverProjectiles[i];
      prj.pos.x += prj.vel.x * dt * 0.5;
      prj.pos.y += prj.vel.y * dt * 0.5;
      prj.pos.z += prj.vel.z * dt * 0.5;
      _dummy.position.set(prj.pos.x, prj.pos.y, prj.pos.z);
      _v1.set(prj.vel.x, prj.vel.y, prj.vel.z).normalize();
      _dummy.quaternion.setFromUnitVectors(_v2.set(0, 0, -1), _v1);
      const isHeavyTracer =
        prj.kind === 'FLAK' || prj.kind.startsWith('FLAK_') || prj.kind === 'M102';
      _dummy.scale.setScalar(
        prj.kind === 'FLAK_88MM' || prj.kind === 'M102' ? 2.1 : isHeavyTracer ? 1.45 : 1.0,
      );
      _dummy.updateMatrix();
      this.tracerPool.setMatrixAt(tCount++, _dummy.matrix);
    }
    this.tracerPool.count = tCount;
    this.tracerPool.instanceMatrix.needsUpdate = true;

    let mCount = 0;
    for (let i = 0; i < this.serverMissiles.length && mCount < 80; i++) {
      const m = this.serverMissiles[i];
      m.pos.x += m.vel.x * dt * 0.5;
      m.pos.y += m.vel.y * dt * 0.5;
      m.pos.z += m.vel.z * dt * 0.5;
      _dummy.position.set(m.pos.x, m.pos.y, m.pos.z);
      _dummy.quaternion.set(m.quat.x, m.quat.y, m.quat.z, m.quat.w);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      this.missilePool.setMatrixAt(mCount++, _dummy.matrix);
      if (Math.random() < 0.6) {
        this.effects.spawnContrail(m.pos.x, m.pos.y, m.pos.z, 0, 0, 0, 0.72, 0xe2e8f0, 0.75);
      }
    }
    this.missilePool.count = mCount;
    this.missilePool.instanceMatrix.needsUpdate = true;

    let bCount = 0;
    let agmCount = 0;
    for (let i = 0; i < this.serverBombs.length; i++) {
      const b = this.serverBombs[i];
      const standoff = isStandoffBomb(b.kind);
      if (!standoff) {
        b.vel.y -= BOMB_GRAVITY * dt * 0.5;
      }
      b.pos.x += b.vel.x * dt * 0.5;
      b.pos.y += b.vel.y * dt * 0.5;
      b.pos.z += b.vel.z * dt * 0.5;

      _dummy.position.set(b.pos.x, b.pos.y, b.pos.z);
      _v1.set(b.vel.x, b.vel.y, b.vel.z);
      if (_v1.lengthSq() > 4) {
        _v1.normalize();
        _dummy.quaternion.setFromUnitVectors(_v2.set(0, 0, -1), _v1);
      } else {
        _dummy.quaternion.set(b.quat.x, b.quat.y, b.quat.z, b.quat.w);
      }

      if (standoff) {
        if (agmCount < 40) {
          _dummy.scale.setScalar(1.35);
          _dummy.updateMatrix();
          this.agmPool.setMatrixAt(agmCount++, _dummy.matrix);
          if (Math.random() < 0.65 && _v1.lengthSq() > 0.5) {
            this.effects.spawnContrail(
              b.pos.x - _v1.x * 1.9,
              b.pos.y - _v1.y * 1.9,
              b.pos.z - _v1.z * 1.9,
              0,
              0,
              0,
              0.78,
              0xe2e8f0,
              0.9,
            );
          }
        }
      } else if (bCount < 48) {
        _dummy.scale.setScalar(1.45);
        _dummy.updateMatrix();
        this.bombPool.setMatrixAt(bCount++, _dummy.matrix);
      }
    }
    this.bombPool.count = bCount;
    this.bombPool.instanceMatrix.needsUpdate = true;
    this.agmPool.count = agmCount;
    this.agmPool.instanceMatrix.needsUpdate = true;

    let fCount = 0;
    for (let i = 0; i < this.serverFlares.length && fCount < 96; i++) {
      const f = this.serverFlares[i];
      f.pos.x += f.vel.x * dt * 0.5;
      f.pos.y += f.vel.y * dt * 0.5;
      f.pos.z += f.vel.z * dt * 0.5;
      _dummy.position.set(f.pos.x, f.pos.y, f.pos.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1.1 + Math.sin(this.elapsed * 30 + i) * 0.25);
      _dummy.updateMatrix();
      this.flarePool.setMatrixAt(fCount++, _dummy.matrix);
    }
    this.flarePool.count = fCount;
    this.flarePool.instanceMatrix.needsUpdate = true;

    let cCount = 0;
    for (let i = 0; i < this.serverChaff.length && cCount < 128; i++) {
      const c = this.serverChaff[i];
      c.pos.x += c.vel.x * dt * 0.5;
      c.pos.y += c.vel.y * dt * 0.5;
      c.pos.z += c.vel.z * dt * 0.5;
      _dummy.position.set(c.pos.x, c.pos.y, c.pos.z);
      _dummy.rotation.set(this.elapsed * 7 + i, this.elapsed * 5 + i, 0);
      _dummy.scale.setScalar(1.3 + Math.sin(this.elapsed * 18 + i) * 0.3);
      _dummy.updateMatrix();
      this.chaffPool.setMatrixAt(cCount++, _dummy.matrix);
    }
    this.chaffPool.count = cCount;
    this.chaffPool.instanceMatrix.needsUpdate = true;
  }

  private emitHud(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    let headingDeg = 0;
    let pitchDeg = 0;
    let rollDeg = 0;
    let refYawRad = 0;

    if (this.unitType === 'AA_VEHICLE') {
      refYawRad = this.aaHeading + this.aaTurretYaw;
      headingDeg = ((THREE.MathUtils.radToDeg(-refYawRad) % 360) + 360) % 360;
      pitchDeg = THREE.MathUtils.radToDeg(this.aaTurretPitch);
      rollDeg = 0;
    } else {
      _euler.setFromQuaternion(this.playerQuat, 'YXZ');
      refYawRad = _euler.y;
      headingDeg = ((THREE.MathUtils.radToDeg(-_euler.y) % 360) + 360) % 360;
      pitchDeg = THREE.MathUtils.radToDeg(_euler.x);
      rollDeg = THREE.MathUtils.radToDeg(_euler.z);
    }

    const specs = this.getSpecs();
    const activePreset = this.getLoadout();
    const mapRunways = getMapRunways(this.currentMapId);
    const floorH = Math.max(WATER_LEVEL, terrainHeightAt(this.playerPos.x, this.playerPos.z, this.currentMapId));
    const aglMeters = Math.max(0, Math.round(this.playerPos.y - floorH));
    const stealthLowAlt =
      this.unitType !== 'AA_VEHICLE' && this.alive && !this.onGround && aglMeters <= LOW_ALT_STEALTH_AGL;

    const targets: TargetIndicator[] = [];
    const radarBlips: RadarBlip[] = [];
    const cosH = Math.cos(refYawRad);
    const sinH = Math.sin(refYawRad);
    const radarRange = specs.radarRange;
    const scopeRange = this.radarScaleStepsKm[this.radarScaleIdx] * 1000;
    const nowSec = this.elapsed;
    const activeSeenIds = new Set<string>();
    let anyRadarJammed = false;
    let lockedCallsign: string | null = null;

    for (const rw of mapRunways) {
      const rx = rw.x - this.playerPos.x;
      const rz = rw.z - this.playerPos.z;
      const localX = rx * cosH - rz * sinH;
      const localZ = rx * sinH + rz * cosH;
      const rawDist = Math.hypot(localX, localZ);
      // Only show runways/carriers within or near the active radar range to avoid edge clutter
      if (rawDist > scopeRange * 1.15) continue;
      const clampedDist = Math.min(1, rawDist / scopeRange);
      const angle = Math.atan2(localX, -localZ);
      radarBlips.push({
        id: rw.id,
        team: rw.team,
        kind: rw.isCarrier ? 'CARRIER' : 'RUNWAY',
        dx: Math.sin(angle) * clampedDist,
        dz: -Math.cos(angle) * clampedDist,
        isLocked: false,
        callsign: rw.labelKo,
        relAzimuthDeg: Math.round(THREE.MathUtils.radToDeg(angle)),
        rangeMeters: Math.round(rawDist),
        altMeters: Math.round(rw.y),
        altDiffM: Math.round(rw.y - this.playerPos.y),
        speedMps: 0,
        closureKts: 0,
        headingRelDeg: 0,
        staleAlpha: 1,
        trackState: 'SEARCH',
      });
    }

    const pushTarget = (
      id: string,
      callsign: string,
      team: TeamId,
      kind: 'JET' | 'AA' | 'SAM' | 'FACILITY',
      unitType: UnitType,
      pos: { x: number; y: number; z: number },
      vel: { x: number; y: number; z: number },
      hp: number,
      targetStealthLowAlt: boolean,
      targetEcmActive = false,
    ) => {
      _v1.set(pos.x, pos.y, pos.z);
      const dist = _v1.distanceTo(this.playerPos);

      const rx = pos.x - this.playerPos.x;
      const rz = pos.z - this.playerPos.z;
      const localX = rx * cosH - rz * sinH;
      const localZ = rx * sinH + rz * cosH;
      const angle = Math.atan2(localX, -localZ);
      const relAzDeg = THREE.MathUtils.radToDeg(angle);
      const losX = rx / Math.max(1, dist);
      const losZ = rz / Math.max(1, dist);
      const vcMps = -((vel.x - this.playerVel.x) * losX + (vel.z - this.playerVel.z) * losZ);
      const targetSpeed = Math.hypot(vel.x, vel.y, vel.z);

      const targetSpecs = getAircraftFlightSpecs(unitType);
      const masked = team !== this.team && kind === 'JET' && dist > 1000 && this.isTerrainMasked(pos);
      const isFocused =
        id === this.lockedTargetId ||
        id === this.radarLockedTargetId ||
        id === this.preferredTargetId ||
        id === this.groundTargetId;

      const det = computeRadarDetection({
        radarRangeM: radarRange,
        radarEmitting: this.radarEmitting,
        awacsLinked: this.awacsLinked,
        radarMode: this.radarMode,
        targetKind: kind,
        targetRcs: targetSpecs.rcs,
        targetEcmActive,
        targetStealthLowAlt,
        terrainMasked: masked,
        distM: dist,
        relAzDeg,
        closureMps: vcMps,
        targetSpeedMps: targetSpeed,
        targetAltM: pos.y,
        ownAltM: this.playerPos.y,
        isPreferredOrLocked: isFocused,
      });

      const hiddenFromRadar = team !== this.team && !det.detected;
      if (team !== this.team && det.jammed) {
        anyRadarJammed = true;
      }

      const showOnFcr =
        (team === this.team && kind === 'JET') ||
        (det.detected && (kind !== 'FACILITY' || this.radarMode === 'GMT' || id === this.groundTargetId));

      if (showOnFcr) {
        const clampedDist = Math.min(1, dist / scopeRange);
        const vLocalX = vel.x * cosH - vel.z * sinH;
        const vLocalZ = vel.x * sinH + vel.z * cosH;
        const hdgRelDeg =
          Math.hypot(vLocalX, vLocalZ) > 5
            ? THREE.MathUtils.radToDeg(Math.atan2(vLocalX, -vLocalZ))
            : 0;

        const trackState: 'SEARCH' | 'TRACK' | 'LOCK' =
          id === this.radarLockedTargetId || id === this.lockedTargetId
            ? 'LOCK'
            : this.radarMode === 'TWS' || this.radarMode === 'STT' || isFocused
              ? 'TRACK'
              : 'SEARCH';

        const blip: RadarBlip = {
          id,
          team,
          kind,
          dx: Math.sin(angle) * clampedDist,
          dz: -Math.cos(angle) * clampedDist,
          isLocked: isFocused,
          callsign,
          unitType,
          relAzimuthDeg: Math.round(relAzDeg),
          rangeMeters: Math.round(dist),
          altMeters: Math.round(pos.y),
          altDiffM: Math.round(pos.y - this.playerPos.y),
          speedMps: Math.round(targetSpeed),
          closureKts: Math.round(vcMps * 1.94384),
          headingRelDeg: Math.round(hdgRelDeg),
          viaAwacs: team !== this.team && det.viaAwacs,
          beyondRadar: team === this.team && kind === 'JET' && dist > Math.max(radarRange, scopeRange),
          staleAlpha: 1,
          notched: team !== this.team && det.notched,
          jammed: team !== this.team && det.jammed,
          trackState,
        };
        radarBlips.push(blip);
        activeSeenIds.add(id);
        this.radarTrackMemory.set(id, { blip, lastSeenAt: nowSec });
      }

      if (team === this.team) {
        if (kind !== 'JET') return;
        const beyondRadar = dist > radarRange;
        _proj.copy(_v1).project(this.camera);
        const fInFront = _proj.z < 1;
        const fsx = (_proj.x * 0.5 + 0.5) * w;
        const fsy = (-_proj.y * 0.5 + 0.5) * h;
        const fOnScreen = fInFront && fsx >= 44 && fsx <= w - 44 && fsy >= 60 && fsy <= h - 108;
        const ftx = THREE.MathUtils.clamp(fInFront ? fsx : w - fsx, 44, w - 44);
        let fty = THREE.MathUtils.clamp(fInFront ? fsy : h - 108, 64, h - 108);
        if (ftx < 290 && fty > h - 165) {
          fty = h - 168;
        }
        targets.push({
          id,
          callsign,
          team,
          kind,
          unitType,
          x: ftx,
          y: fty,
          onScreen: fOnScreen,
          distance: Math.round(dist),
          hp,
          stealthLowAlt: false,
          isLocked: false,
          lockProgress: 0,
          radarLockProgress: 0,
          leadX: ftx,
          leadY: fty,
          leadVisible: false,
          beyondRadar,
          detectSource: dist <= 1800 ? 'VISUAL' : beyondRadar ? 'DATALINK' : 'RADAR',
        });
        return;
      }

      if (hiddenFromRadar && dist > 950) return;
      if (kind === 'FACILITY' && dist > 8800 && id !== this.groundTargetId) return;

      if (id === this.lockedTargetId || id === this.radarLockedTargetId) lockedCallsign = callsign;

      _proj.copy(_v1).project(this.camera);
      const inFront = _proj.z < 1;
      const sx = (_proj.x * 0.5 + 0.5) * w;
      const sy = (-_proj.y * 0.5 + 0.5) * h;
      const onScreen = inFront && sx >= 30 && sx <= w - 30 && sy >= 56 && sy <= h - 106;
      if (kind === 'FACILITY' && !onScreen && id !== this.groundTargetId) return;

      let leadX = sx;
      let leadY = sy;
      let leadVisible = false;
      const projSpeed = this.unitType === 'AA_VEHICLE' ? 710 : this.unitType === 'A10' ? 840 : 780;
      if (dist < (kind === 'SAM' ? 2200 : 1750) && (kind === 'JET' || kind === 'SAM')) {
        const tof = dist / projSpeed;
        _v2.set(pos.x + vel.x * tof, pos.y + vel.y * tof, pos.z + vel.z * tof);
        _v2.project(this.camera);
        if (_v2.z < 1) {
          leadX = (_v2.x * 0.5 + 0.5) * w;
          leadY = (-_v2.y * 0.5 + 0.5) * h;
          leadVisible = true;
        }
      }

      const tx = THREE.MathUtils.clamp(inFront ? sx : w - sx, 44, w - 44);
      let ty = THREE.MathUtils.clamp(inFront ? sy : h - 108, 64, h - 108);
      if (tx < 290 && ty > h - 165) {
        ty = h - 168;
      }

      targets.push({
        id,
        callsign,
        team,
        kind,
        unitType,
        x: tx,
        y: ty,
        onScreen,
        distance: Math.round(dist),
        hp,
        stealthLowAlt: targetStealthLowAlt,
        isLocked: id === this.lockedTargetId || id === this.radarLockedTargetId || id === this.groundTargetId,
        lockProgress: id === this.lockedTargetId ? this.lockProgress : 0,
        radarLockProgress: id === this.radarLockedTargetId ? this.radarLockProgress : id === this.groundTargetId ? 1 : 0,
        leadX,
        leadY,
        leadVisible,
        beyondRadar: dist > radarRange,
        detectSource: dist <= 1400 ? 'VISUAL' : det.viaAwacs ? 'DATALINK' : 'RADAR',
      });
    };

    for (const p of this.serverPlayers) {
      if (!p.alive || p.id === this.playerId) continue;
      pushTarget(
        p.id,
        p.callsign,
        p.team,
        p.unitType === 'AA_VEHICLE' ? 'AA' : 'JET',
        p.unitType,
        p.pos,
        p.vel,
        p.hp,
        p.stealthLowAlt,
        Boolean(p.ecmActive),
      );
    }

    for (const v of this.serverVehicles) {
      if (!v.alive) continue;
      pushTarget(
        v.id,
        v.callsign,
        v.team,
        'AA',
        'AA_VEHICLE',
        { x: v.pos.x, y: v.pos.y + 1.8, z: v.pos.z },
        { x: 0, y: 0, z: 0 },
        v.hp,
        false,
      );
    }

    for (const m of this.serverMissiles) {
      if (m.kind !== 'SAM' || m.team === this.team) continue;
      pushTarget(
        m.id,
        '지대공 미사일 (SAM)',
        m.team,
        'SAM',
        'AA_VEHICLE',
        m.pos,
        m.vel,
        100,
        false,
      );
    }

    for (const f of this.facilities) {
      if (f.destroyed || f.team === this.team) continue;
      if (
        f.kind === 'CARRIER' ||
        f.kind === 'FLEET' ||
        f.kind === 'COMMAND' ||
        f.kind === 'AA_SITE' ||
        f.kind === 'RADAR' ||
        f.kind === 'FUEL_DEPOT' ||
        f.id === this.groundTargetId
      ) {
        pushTarget(
          f.id,
          f.labelKo,
          f.team,
          'FACILITY',
          'AA_VEHICLE',
          { x: f.x, y: f.y + 10, z: f.z },
          { x: 0, y: 0, z: 0 },
          Math.round((f.hp / Math.max(1, f.maxHp)) * 100),
          false,
        );
      }
    }

    // Retain recently lost radar contacts smoothly (memory fade instead of instant blink-off)
    this.radarJammed = anyRadarJammed;
    for (const [memId, mem] of this.radarTrackMemory.entries()) {
      const age = nowSec - mem.lastSeenAt;
      if (age > RADAR_TRACK_MEMORY_SEC) {
        this.radarTrackMemory.delete(memId);
        continue;
      }
      if (!activeSeenIds.has(memId) && mem.blip.team !== this.team) {
        const staleAlpha = Math.max(0.18, 1 - age / RADAR_TRACK_MEMORY_SEC);
        radarBlips.push({ ...mem.blip, staleAlpha, isLocked: false });
      }
    }

    // Real RWR (Radar Warning Receiver) — detects incoming missiles + enemy air/SAM/AA emitters
    const rwrEmitters: RwrEmitterInput[] = [];
    for (const p of this.serverPlayers) {
      if (!p.alive || p.id === this.playerId || p.team === this.team) continue;
      if (p.unitType === 'AA_VEHICLE') continue;
      const pSpecs = getAircraftFlightSpecs(p.unitType);
      _q1.set(p.quat.x, p.quat.y, p.quat.z, p.quat.w);
      _v2.set(0, 0, -1).applyQuaternion(_q1);
      rwrEmitters.push({
        id: p.id,
        team: p.team,
        pos: p.pos,
        forward: { x: _v2.x, z: _v2.z },
        kind: 'AIR',
        emitting: p.radarEmitting !== false,
        radarRangeM: pSpecs.radarRange,
        trackingPlayer:
          this.missileWarningTimer > 0 &&
          this.rwrWarningKind === 'TRACK' &&
          Boolean(
            this.activeWarningPos &&
              Math.hypot(p.pos.x - this.activeWarningPos.x, p.pos.z - this.activeWarningPos.z) < 250,
          ),
      });
    }
    for (const f of this.facilities) {
      if (f.destroyed || f.team === this.team) continue;
      if (f.kind === 'RADAR' || f.kind === 'AA_SITE' || f.kind === 'CARRIER') {
        rwrEmitters.push({
          id: f.id,
          team: f.team,
          pos: { x: f.x, y: f.y, z: f.z },
          kind: 'SAM_SITE',
          emitting: true,
          radarRangeM: f.kind === 'RADAR' ? 11500 : f.kind === 'CARRIER' ? 9200 : 7200,
          trackingPlayer: false,
        });
      }
    }
    for (const v of this.serverVehicles) {
      if (!v.alive || v.team === this.team) continue;
      rwrEmitters.push({
        id: v.id,
        team: v.team,
        pos: v.pos,
        kind: 'AA_VEHICLE',
        emitting: true,
        radarRangeM: 4200,
        trackingPlayer: false,
      });
    }

    const rwrAnalysis = analyzeRwrEnvironment(
      this.playerId,
      this.team,
      this.playerPos,
      cosH,
      sinH,
      this.serverMissiles.map((m) => ({
        id: m.id,
        team: m.team,
        pos: m.pos,
        targetId: m.targetId,
        seeker: m.seeker,
      })),
      rwrEmitters,
      {
        active: this.missileWarningTimer > 0,
        kind: this.rwrWarningKind,
        seeker: this.incomingSeeker,
        pos: this.activeWarningPos,
      },
    );
    const rwrThreats: RwrThreat[] = rwrAnalysis.threats.map((t) => ({
      id: t.id,
      relAngleDeg: t.relAngleDeg,
      seeker: t.seeker,
      incoming: t.incoming,
      warningKind: t.warningKind,
      emitterLabel: t.emitterLabel,
    }));
    const effectiveRwrKind: RwrWarningKind = rwrAnalysis.warningKind;
    const effectiveIncomingSeeker: MissileSeekerKind = rwrAnalysis.incomingSeeker;
    const effectiveMissileWarning = this.missileWarningTimer > 0 && this.rwrWarningKind === 'LAUNCH'
      ? true
      : rwrAnalysis.hasActiveLaunch;

    // Primary Enemy Objective Marker (Command / Carrier / Airbase)
    const primaryEnemyFac =
      this.facilities.find((f) => f.team !== this.team && !f.destroyed && f.kind === 'COMMAND') ||
      this.facilities.find((f) => f.team !== this.team && !f.destroyed && f.kind === 'CARRIER') ||
      this.facilities.find((f) => f.team !== this.team && !f.destroyed && f.kind === 'RUNWAY');
    const fallbackEnemyRw = mapRunways.find((r) => r.team !== this.team) || mapRunways[0];
    const enemyBasePos = primaryEnemyFac
      ? { x: primaryEnemyFac.x, y: primaryEnemyFac.y, z: primaryEnemyFac.z }
      : { x: fallbackEnemyRw.x, y: fallbackEnemyRw.y, z: fallbackEnemyRw.z };
    const enemyBaseHp = primaryEnemyFac
      ? primaryEnemyFac.hp
      : this.team === 'BLUE'
        ? this.redBaseHp
        : this.blueBaseHp;
    const enemyBaseMaxHp = primaryEnemyFac ? primaryEnemyFac.maxHp : this.maxBaseHp;

    const bRx = enemyBasePos.x - this.playerPos.x;
    const bRz = enemyBasePos.z - this.playerPos.z;
    const bLocalX = bRx * cosH - bRz * sinH;
    const bLocalZ = bRx * sinH + bRz * cosH;
    const bClamped = Math.min(1, Math.hypot(bLocalX, bLocalZ) / scopeRange);
    const bAngle = Math.atan2(bLocalX, -bLocalZ);
    _v1.set(enemyBasePos.x, enemyBasePos.y + 16, enemyBasePos.z);
    const bDist = Math.round(_v1.distanceTo(this.playerPos));
    _proj.copy(_v1).project(this.camera);
    const bInFront = _proj.z < 1;
    const bSx = (_proj.x * 0.5 + 0.5) * w;
    const bSy = (-_proj.y * 0.5 + 0.5) * h;

    const baseClampedX = THREE.MathUtils.clamp(bInFront ? bSx : w - bSx, 54, w - 54);
    let baseClampedY = THREE.MathUtils.clamp(bInFront ? bSy : h - 108, 66, h - 108);
    if (baseClampedX < 290 && baseClampedY > h - 165) baseClampedY = h - 168;

    const enemyBase: EnemyBaseMarker | null =
      this.phase === 'PLAYING' && this.gameMode !== 'TEAM_DEATHMATCH'
        ? {
            x: baseClampedX,
            y: baseClampedY,
            onScreen: bInFront && bSx >= 24 && bSx <= w - 24 && bSy >= 54 && bSy <= h - 106,
            distance: bDist,
            hp: enemyBaseHp,
            maxHp: enemyBaseMaxHp,
            radarDx: Math.sin(bAngle) * bClamped,
            radarDz: -Math.cos(bAngle) * bClamped,
          }
        : null;

    // Flight Path Vector (HUD prograde circle)
    let flightPath: FlightPathMarker | null = null;
    if (this.phase === 'PLAYING' && this.unitType !== 'AA_VEHICLE' && this.alive && this.speed > 20) {
      _v1.copy(this.playerPos).addScaledVector(this.playerVel, 1.5);
      _proj.copy(_v1).project(this.camera);
      if (_proj.z < 1) {
        const fx = (_proj.x * 0.5 + 0.5) * w;
        const fy = (-_proj.y * 0.5 + 0.5) * h;
        flightPath = {
          x: THREE.MathUtils.clamp(fx, 40, w - 40),
          y: THREE.MathUtils.clamp(fy, 40, h - 40),
          visible: fx >= 10 && fx <= w - 10 && fy >= 10 && fy <= h - 10,
        };
      }
    }

    // Bomb / Standoff Impact Point Preview (3D Terrain Beacon + 2D HUD CCIP & Bomb Fall Line)
    let ccip: CcipMarker | null = null;
    let bombFallLine: BombFallLine | null = null;
    this.bombImpactGroup.visible = false;

    if (this.phase === 'PLAYING' && this.maxBombs > 0 && this.alive && !this.onGround && this.bombs > 0) {
      let cx = this.playerPos.x;
      let cy = this.playerPos.y - 1.6;
      let cz = this.playerPos.z;
      let hitPointFound = false;
      let tof = 0;
      const isGuided = isStandoffBomb(activePreset.bombKind);

      if (isGuided) {
        const lockedFac = this.groundTargetId
          ? this.facilities.find((f) => f.id === this.groundTargetId && !f.destroyed && f.team !== this.team)
          : undefined;
        const lockedVeh = this.groundTargetId
          ? this.serverVehicles.find((v) => v.id === this.groundTargetId && v.alive && v.team !== this.team)
          : undefined;
        if (lockedFac) {
          cx = lockedFac.x;
          cy = lockedFac.y + 4;
          cz = lockedFac.z;
          tof = Math.hypot(cx - this.playerPos.x, cy - this.playerPos.y, cz - this.playerPos.z) / 340;
          hitPointFound = true;
        } else if (lockedVeh) {
          cx = lockedVeh.pos.x;
          cy = lockedVeh.pos.y + 1.5;
          cz = lockedVeh.pos.z;
          tof = Math.hypot(cx - this.playerPos.x, cy - this.playerPos.y, cz - this.playerPos.z) / 330;
          hitPointFound = true;
        } else {
          _fwd.set(0, 0, -1).applyQuaternion(this.playerQuat).normalize();
          const cruiseSpd =
            activePreset.bombKind === 'AGM-86' || activePreset.bombKind === 'TAURUS' ? 360 : 330;
          const step = 0.12;
          for (let s = 0; s < 160; s++) {
            tof += step;
            cx += _fwd.x * cruiseSpd * step;
            cy += _fwd.y * cruiseSpd * step;
            cz += _fwd.z * cruiseSpd * step;
            const gY = Math.max(WATER_LEVEL, terrainHeightAt(cx, cz, this.currentMapId));
            if (cy <= gY + 1.6) {
              cy = gY + 1;
              hitPointFound = true;
              break;
            }
          }
          if (!hitPointFound) {
            const gY = Math.max(WATER_LEVEL, terrainHeightAt(cx, cz, this.currentMapId));
            cy = gY + 1;
            hitPointFound = true;
          }
        }
      } else {
        _up.set(0, 1, 0).applyQuaternion(this.playerQuat).normalize();
        cx += _up.x * -1.4;
        cy += _up.y * -1.4;
        cz += _up.z * -1.4;
        let vx = this.playerVel.x + _up.x * -9.5;
        let vy = this.playerVel.y + _up.y * -9.5;
        let vz = this.playerVel.z + _up.z * -9.5;
        const step = 0.08;
        for (let s = 0; s < 320; s++) {
          tof += step;
          const spd = Math.hypot(vx, vy, vz);
          const dragFactor = Math.max(0.75, 1 - BOMB_DRAG * (spd / 140) * step);
          vx *= dragFactor;
          vz *= dragFactor;
          vy = vy * dragFactor - BOMB_GRAVITY * step;
          cx += vx * step;
          cy += vy * step;
          cz += vz * step;
          const gY = Math.max(WATER_LEVEL, terrainHeightAt(cx, cz, this.currentMapId));
          if (cy <= gY + 1.6) {
            cy = gY + 1;
            hitPointFound = true;
            break;
          }
        }
      }

      if (hitPointFound) {
        const safe = isGuided || tof >= 0.42;
        const hitsEnemyFac = this.facilities.some(
          (f) => !f.destroyed && f.team !== this.team && Math.hypot(f.x - cx, f.z - cz) <= f.radius + 70,
        );
        const hitsEnemyRw = mapRunways.some(
          (rw) =>
            rw.team !== this.team &&
            Math.abs(cx - rw.x) <= rw.halfWidth + 80 &&
            Math.abs(cz - rw.z) <= rw.halfLen + 80,
        );
        const hitsEnemyVeh = this.serverVehicles.some(
          (v) => v.alive && v.team !== this.team && Math.hypot(v.pos.x - cx, v.pos.y - cy, v.pos.z - cz) <= 85,
        );
        const onTarget = hitsEnemyFac || hitsEnemyRw || hitsEnemyVeh;
        const impactGroundY = Math.max(WATER_LEVEL, terrainHeightAt(cx, cz, this.currentMapId));
        const impactDist = Math.round(Math.hypot(cx - this.playerPos.x, cy - this.playerPos.y, cz - this.playerPos.z));

        const colorHex = onTarget ? 0x39ff88 : safe ? 0xfbbf24 : 0xf43f5e;
        this.bombImpactGroup.visible = true;
        this.bombImpactGroup.position.set(cx, impactGroundY + 0.85, cz);
        this.bombImpactOuterRing.rotation.z = this.elapsed * 0.9;
        const pulse = 1 + Math.sin(this.elapsed * 6) * 0.08;
        this.bombImpactInnerRing.scale.setScalar(pulse);
        (this.bombImpactOuterRing.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
        (this.bombImpactInnerRing.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
        (this.bombImpactCrossA.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
        (this.bombImpactBeacon.material as THREE.MeshBasicMaterial).color.setHex(colorHex);

        _proj.set(cx, cy, cz).project(this.camera);
        const inFront = _proj.z < 1;
        const rawPx = (_proj.x * 0.5 + 0.5) * w;
        const rawPy = (-_proj.y * 0.5 + 0.5) * h;
        const clamped = !inFront || rawPx < 24 || rawPx > w - 24 || rawPy < 24 || rawPy > h - 24;
        const px = THREE.MathUtils.clamp(inFront ? rawPx : w - rawPx, 34, w - 34);
        const py = THREE.MathUtils.clamp(inFront ? rawPy : h - rawPy, 34, h - 34);

        ccip = {
          x: px,
          y: py,
          visible: true,
          safe,
          onTarget,
          etaSec: Number(tof.toFixed(1)),
          distance: impactDist,
          clamped,
        };
        bombFallLine = {
          x1: flightPath?.x ?? w * 0.5,
          y1: flightPath?.y ?? h * 0.5,
          x2: px,
          y2: py,
          safe,
          onTarget,
        };
      }
    }

    // Dynamic Launch Zone (DLZ)
    const dlzTargetId = this.radarLockedTargetId || this.lockedTargetId || this.preferredTargetId;
    let dlz: DlzInfo | null = null;
    if (this.phase === 'PLAYING' && this.unitType !== 'AA_VEHICLE' && dlzTargetId) {
      const tPlayer = this.serverPlayers.find((p) => p.id === dlzTargetId && p.alive && p.team !== this.team);
      if (
        tPlayer &&
        !(
          tPlayer.stealthLowAlt &&
          !this.awacsLinked &&
          Math.hypot(
            tPlayer.pos.x - this.playerPos.x,
            tPlayer.pos.y - this.playerPos.y,
            tPlayer.pos.z - this.playerPos.z,
          ) > 950
        )
      ) {
        const usingRadar = Boolean(this.radarLockedTargetId === tPlayer.id && activePreset.radarMissileKind);
        const rk = activePreset.radarMissileKind;
        const longRange = rk === 'R-37M' || rk === 'AIM-54' || rk === 'R-33' || rk === 'METEOR';
        dlz = computeDlzMetrics(
          this.playerPos,
          this.playerVel,
          tPlayer.pos,
          tPlayer.vel,
          usingRadar,
          longRange,
        );
      }
    }

    // Friendly Runway / Carrier ILS Approach Cue
    let friendlyRunway: FriendlyRunwayMarker | null = null;
    const fuelPct = Math.round((this.fuel / Math.max(1, this.maxFuel)) * 100);
    if (
      this.phase === 'PLAYING' &&
      this.unitType !== 'AA_VEHICLE' &&
      this.alive &&
      !this.onGround &&
      (this.manualGearDown || fuelPct <= 30 || this.hp <= this.maxHp * 0.45)
    ) {
      let bestRw = mapRunways.find((r) => r.team === this.team && r.isMain) || mapRunways[0];
      let bestRwDist = Infinity;
      for (const rw of mapRunways) {
        if (rw.team !== this.team) continue;
        const status = this.runways.find((s) => s.id === rw.id);
        if (status && status.hp <= 0) continue;
        const d = Math.hypot(rw.x - this.playerPos.x, rw.z - this.playerPos.z);
        if (d < bestRwDist) {
          bestRwDist = d;
          bestRw = rw;
        }
      }
      _v1.set(bestRw.x, bestRw.y + 4, bestRw.z);
      _proj.copy(_v1).project(this.camera);
      const inFront = _proj.z < 1;
      const rx = (_proj.x * 0.5 + 0.5) * w;
      const ry = (-_proj.y * 0.5 + 0.5) * h;
      const rwX = THREE.MathUtils.clamp(inFront ? rx : w - rx, 60, w - 60);
      let rwY = THREE.MathUtils.clamp(inFront ? ry : h - 108, 66, h - 108);
      if (rwX < 290 && rwY > h - 165) rwY = h - 168;
      friendlyRunway = {
        x: rwX,
        y: rwY,
        onScreen: inFront && rx >= 24 && rx <= w - 24 && ry >= 54 && ry <= h - 106,
        distance: Math.round(bestRwDist),
        labelKo: bestRw.labelKo,
      };
    }

    const masterMode: HudMasterMode =
      this.unitType === 'AA_VEHICLE'
        ? 'AA'
        : this.onGround
          ? 'NAV'
          : this.bombs > 0 &&
              this.maxBombs > 0 &&
              (specs.role === 'ATTACKER' ||
                specs.role === 'BOMBER' ||
                Boolean(this.groundTargetId) ||
                (pitchDeg < -4 && !this.lockedTargetId && !this.radarLockedTargetId))
            ? 'AG'
            : 'AA';

    const wingmanCount = this.serverPlayers.filter(
      (p) => p.alive && p.team === this.team && p.isWingman,
    ).length;

    this.lastCockpitHeadingDeg = headingDeg;
    this.lastCockpitPitchDeg = pitchDeg;
    this.lastCockpitRollDeg = rollDeg;
    this.lastCockpitTerrainWarning =
      this.unitType !== 'AA_VEHICLE' && this.alive && !this.onGround && !this.vtolHover && aglMeters < 70;
    this.lastCockpitRadarBlips = radarBlips.slice(0, 28).map((b) => ({
      dx: b.dx,
      dz: b.dz,
      team: b.team,
      kind: b.kind,
      isLocked: b.isLocked,
    }));

    this.onHudUpdate({
      phase: this.phase,
      cameraMode: this.cameraMode,
      gameMode: this.gameMode,
      mapId: this.currentMapId,
      botAssignmentMode: this.botAssignmentMode,
      scoreLimit: this.scoreLimit,
      masterMode,
      unitType: this.unitType,
      loadoutId: activePreset.id,
      cannonWeapon: activePreset.cannonWeapon,
      irMissileKind: activePreset.irMissileKind,
      radarMissileKind: activePreset.radarMissileKind,
      bombKind: activePreset.bombKind,
      onGround: this.onGround,
      gearDown: this.manualGearDown || this.gearAmount > 0.25,
      vtolCapable: specs.vtolCapable,
      vtolHover: this.vtolHover,
      wingSweep: Number(this.wingSweep.toFixed(2)),
      awacsLinked: this.awacsLinked,
      carrierArrested: this.carrierArrested,
      stallWarning: this.stallWarning,
      takeoffBlocked: this.takeoffBlocked,
      mapOpen: this.mapOpen,
      stealthLowAlt,
      invertPitch: this.invertPitch,
      aaZoom: this.aaZoom,
      pointerLocked: this.pointerLocked,
      connectionStatus: this.connectionStatus,
      pingMs: this.pingMs,
      roomId: this.roomId,
      playerId: this.playerId,
      callsign: this.callsign,
      team: this.team,
      alive: this.alive,
      respawnTimer: this.respawnTimer,
      killCamActive: !this.alive && Boolean(this.killerId) && !this.matchWinner,
      killerCallsign: this.killerCallsign,
      killerUnitType: this.killerUnitType,
      killerWeapon: this.killerWeapon,
      hp: this.hp,
      maxHp: this.maxHp,
      speedKnots: Math.round(this.speed * 1.94384),
      speedKmh: Math.round(this.speed * 3.6),
      speedMph: Math.round(Math.abs(this.speed) * 2.23694),
      mach: Number((this.speed / Math.max(295, 340.3 - (this.playerPos.y / 11000) * 45)).toFixed(2)),
      altitudeMeters: Math.round(this.playerPos.y),
      aglMeters,
      vsiMps: Math.round(this.vsiMps),
      aoaDeg: Number(this.aoaDeg.toFixed(1)),
      headingDeg: Math.round(headingDeg),
      pitchDeg: Math.round(pitchDeg),
      rollDeg: Math.round(rollDeg),
      turretAzimuthDeg: Math.round(headingDeg),
      turretElevationDeg: Math.round(THREE.MathUtils.radToDeg(this.aaTurretPitch)),
      gLoad: Number(this.gLoad.toFixed(1)),
      peakG: Number(this.peakG.toFixed(1)),
      maxPosG: specs.maxPosG,
      maxNegG: specs.maxNegG,
      fuelPct,
      fuelKg: Math.round(this.fuel),
      maxFuelKg: Math.round(this.maxFuel),
      bingoFuel: this.unitType !== 'AA_VEHICLE' && fuelPct <= 25,
      engineFlameout: this.unitType !== 'AA_VEHICLE' && this.fuel <= 0,
      refueling: this.refueling,
      throttle: this.throttle,
      afterburner: this.afterburner,
      cannonHeat: this.cannonHeat,
      cannonOverheated: this.cannonOverheated,
      missiles: this.missiles,
      maxMissiles: this.maxMissiles,
      radarMissiles: this.radarMissiles,
      maxRadarMissiles: this.maxRadarMissiles,
      bombs: this.bombs,
      maxBombs: this.maxBombs,
      flares: this.flares,
      maxFlares: this.maxFlares,
      chaff: this.chaff,
      maxChaff: this.maxChaff,
      kills: this.kills,
      deaths: this.deaths,
      score: this.score,
      blueScore: this.blueScore,
      redScore: this.redScore,
      blueBaseHp: this.blueBaseHp,
      redBaseHp: this.redBaseHp,
      maxBaseHp: this.maxBaseHp,
      runways: this.runways,
      facilities: this.facilities,
      sectors: this.sectors,
      warStatus: this.warStatus,
      matchWinner: this.matchWinner,
      matchWinnerCallsign: this.matchWinnerCallsign,
      matchWinReason: this.matchWinReason,
      lockedTargetId: this.lockedTargetId,
      lockedTargetCallsign: lockedCallsign,
      lockProgress: this.lockProgress,
      radarLockedTargetId: this.radarLockedTargetId,
      radarLockProgress: this.radarLockProgress,
      selectedTargetId: this.preferredTargetId,
      groundTargetId: this.groundTargetId,
      dlz,
      missileWarning: effectiveMissileWarning,
      rwrWarningKind: effectiveRwrKind,
      incomingSeeker: effectiveIncomingSeeker,
      terrainWarning:
        this.unitType !== 'AA_VEHICLE' &&
        this.alive &&
        !this.onGround &&
        !this.vtolHover &&
        aglMeters < 70,
      hitFlash: this.hitFlash,
      combatBanner: this.combatBanner
        ? {
            text: this.combatBanner.text,
            subtext: this.combatBanner.subtext,
            tone: this.combatBanner.tone,
            alpha: Math.min(1, this.combatBanner.timer),
          }
        : null,
      flightPath,
      enemyBase,
      friendlyRunway,
      ccip,
      bombFallLine,
      targets,
      radarBlips,
      radarMode: this.radarMode,
      radarDisplayMode: this.radarDisplayMode,
      radarRangeMeters: scopeRange,
      radarSweepDeg: Math.round(this.radarSweepDeg),
      radarJammed: this.radarJammed,
      radarScanHalfDeg: getRadarScanHalfAngleDeg(this.radarMode),
      mouseAimX: 0,
      mouseAimY: 0,
      mouseAimActive: false,
      pilotCredits: getPilotCredits(),
      sessionCreditsEarned: this.sessionCreditsEarned,
      rwrThreats,
      tacticalRoleKo: specs.tacticalRoleKo || getTacticalRoleLabelKo(specs.tacticalRole ?? 'LIGHT_FIGHTER'),
      parts: { ...this.parts },
      gStamina: Math.round(this.gStamina),
      engineTemp: Math.round(this.engineTemp),
      iasSpeedKnots: Math.round(this.iasSpeed * 1.94384),
      iasSpeedKmh: Math.round(this.iasSpeed * 3.6),
      stalled: this.stallWarning,
      isGliding: this.isGliding,
      glideRatio: Math.round(this.glideRatio * 10) / 10,
      updraftMps: Math.round(this.updraftMps * 10) / 10,
      fuelLeaking: this.fuelLeaking,
      fuelJettison: this.fuelJettison,
      ecmActive: this.ecmActive,
      radarEmitting: this.radarEmitting,
      flapsLevel: this.flapsLevel,
      airbrake: this.airbrake,
      wingmanOrder: this.wingmanOrder,
      wingmanCount,
      aiDifficulty: this.aiDifficulty,
      weather: this.weather,
      timeOfDay: this.timeOfDay,
      survivalWave: this.survivalWave,
      survivalEnemiesLeft: this.survivalEnemiesLeft,
      campaignTheater: this.campaignTheater,
      playerPos: { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z },
      players: this.serverPlayers,
      vehicles: this.serverVehicles,
      missilesList: this.serverMissiles,
      killFeed: this.killFeed,
      shootdownLog: this.shootdownLog,
      muted: this.audio.isMuted(),
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.unlockMouse();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    document.removeEventListener('pointerlockerror', this.handlePointerLockError);
    this.renderer.domElement.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);

    this.net.disconnect();
    this.audio.dispose();
    this.clearRemoteEntities();
    if (this.localAirRig) this.localAirRig.dispose();
    if (this.cockpitInterior) this.cockpitInterior.dispose();
    if (this.localAaRig) this.localAaRig.dispose();
    if (this.showcaseRig) this.showcaseRig.dispose();
    if (this.effects) this.effects.dispose();
    if (this.world) this.world.dispose();

    this.bombImpactOuterRing.geometry.dispose();
    (this.bombImpactOuterRing.material as THREE.Material).dispose();
    this.bombImpactInnerRing.geometry.dispose();
    (this.bombImpactInnerRing.material as THREE.Material).dispose();
    this.bombImpactCrossA.geometry.dispose();
    this.bombImpactCrossB.geometry.dispose();
    (this.bombImpactCrossA.material as THREE.Material).dispose();
    this.bombImpactBeacon.geometry.dispose();
    (this.bombImpactBeacon.material as THREE.Material).dispose();

    this.tracerPool.geometry.dispose();
    (this.tracerPool.material as THREE.Material).dispose();
    this.missilePool.geometry.dispose();
    (this.missilePool.material as THREE.Material).dispose();
    this.bombPool.geometry.dispose();
    (this.bombPool.material as THREE.Material).dispose();
    this.agmPool.geometry.dispose();
    (this.agmPool.material as THREE.Material).dispose();
    this.flarePool.geometry.dispose();
    (this.flarePool.material as THREE.Material).dispose();
    this.chaffPool.geometry.dispose();
    (this.chaffPool.material as THREE.Material).dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
