import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ARENA_RADIUS,
  BLUE_BASE_POS,
  BOMB_DRAG,
  BOMB_GRAVITY,
  LOW_ALT_STEALTH_AGL,
  MAX_ALTITUDE,
  MAX_BASE_HP,
  RED_BASE_POS,
  RUNWAYS,
  WATER_LEVEL,
  getAircraftFlightSpecs,
  getLoadoutPreset,
  getWeaponShortKo,
  isAircraftUnit,
  isOverRunway,
  terrainHeightAt,
  type BombKind,
  type BotAssignmentMode,
  type GameMode,
  type HudMasterMode,
  type KillFeedItem,
  type LoadoutId,
  type MissileKind,
  type MissileSeekerKind,
  type MissileSnapshot,
  type PlayerSnapshot,
  type ProjectileKind,
  type RoomStatePayload,
  type RunwayStatusSnapshot,
  type TeamId,
  type UnitType,
  type Vec3,
  type VehicleSnapshot,
} from '../shared/protocol';
import {
  createFalconModel,
  loadFalconTextures,
  updateFalconRigAnimation,
  type FalconRig,
  type FalconTextures,
} from './falconModel';
import {
  createA10Model,
  loadA10Textures,
  updateA10RigAnimation,
  type A10Rig,
  type A10Textures,
} from './a10Model';
import {
  createSu27Model,
  updateSu27RigAnimation,
  type Su27Rig,
} from './su27Model';
import {
  createMig31Model,
  updateMig31RigAnimation,
  type Mig31Rig,
} from './mig31Model';
import {
  createB52Model,
  updateB52RigAnimation,
  type B52Rig,
} from './b52Model';
import {
  createFa18Model,
  updateFa18RigAnimation,
  type Fa18Rig,
} from './fa18Model';
import {
  createF15cModel,
  updateF15cRigAnimation,
  type F15cRig,
} from './f15cModel';
import {
  createRafaleModel,
  updateRafaleRigAnimation,
  type RafaleRig,
} from './rafaleModel';
import {
  createTyphoonModel,
  updateTyphoonRigAnimation,
  type TyphoonRig,
} from './typhoonModel';
import {
  createKf21Model,
  updateKf21RigAnimation,
  type Kf21Rig,
} from './kf21Model';
import {
  createCockpitInterior,
  updateCockpitInterior,
  type CockpitInteriorRig,
} from './cockpitInterior';
import {
  createAaVehicleModel,
  updateAaVehicleRig,
  type AaVehicleRig,
} from './aaVehicleModel';
import { createWorld } from './world';
import { FlightAudioEngine } from './audio';
import { MultiplayerClient } from '../net/multiplayerClient';

export type CameraMode = 'CHASE' | 'COCKPIT' | 'TACTICAL';
export type GamePhase = 'TITLE' | 'PLAYING' | 'PAUSED';

export interface TargetIndicator {
  id: string;
  callsign: string;
  team: TeamId;
  kind: 'JET' | 'AA' | 'SAM';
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
}

export interface RadarBlip {
  id: string;
  team: TeamId;
  kind: 'JET' | 'AA' | 'SAM' | 'RUNWAY';
  dx: number;
  dz: number;
  isLocked: boolean;
}

export interface RwrThreat {
  id: string;
  relAngleDeg: number;
  seeker: MissileSeekerKind;
  incoming: boolean;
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
  botAssignmentMode: BotAssignmentMode;
  scoreLimit: number;
  masterMode: HudMasterMode;
  unitType: UnitType;
  loadoutId: LoadoutId;
  irMissileKind: MissileKind;
  radarMissileKind: MissileKind | null;
  bombKind: BombKind | null;
  onGround: boolean;
  gearDown: boolean;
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
  matchWinner: TeamId | null;
  matchWinnerCallsign: string | null;
  matchWinReason: 'BASE_DESTROYED' | 'AIR_SUPERIORITY' | null;
  lockedTargetId: string | null;
  lockedTargetCallsign: string | null;
  lockProgress: number;
  radarLockedTargetId: string | null;
  radarLockProgress: number;
  selectedTargetId: string | null;
  groundTargetId: string | null;
  dlz: DlzInfo | null;
  missileWarning: boolean;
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
  rwrThreats: RwrThreat[];
  playerPos: Vec3;
  players: PlayerSnapshot[];
  vehicles: VehicleSnapshot[];
  missilesList: MissileSnapshot[];
  killFeed: KillFeedItem[];
  shootdownLog: KillFeedItem[];
  muted: boolean;
}

type AirRig =
  | FalconRig
  | A10Rig
  | Su27Rig
  | Mig31Rig
  | B52Rig
  | Fa18Rig
  | F15cRig
  | RafaleRig
  | TyphoonRig
  | Kf21Rig;

interface RemoteJetEntity {
  id: string;
  team: TeamId;
  unitType: Exclude<UnitType, 'AA_VEHICLE'>;
  rig: AirRig;
  targetPos: THREE.Vector3;
  targetQuat: THREE.Quaternion;
  vel: THREE.Vector3;
  alive: boolean;
  onGround: boolean;
  gearDown: boolean;
  gearAmount: number;
  missiles: number;
  radarMissiles: number;
  bombs: number;
  throttle: number;
  afterburner: boolean;
  pitchInput: number;
  rollInput: number;
  yawInput: number;
}

interface RemoteVehicleEntity {
  id: string;
  team: TeamId;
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

interface ExplosionParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
}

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
  private isSoftwareGl = false;
  private maxAniso = 4;
  private textures: FalconTextures | null = null;
  private a10Textures: A10Textures | null = null;
  private world: ReturnType<typeof createWorld> | null = null;
  private audio = new FlightAudioEngine();
  private net: MultiplayerClient;

  private localRig: FalconRig | null = null;
  private localA10Rig: A10Rig | null = null;
  private localSu27Rig: Su27Rig | null = null;
  private localMig31Rig: Mig31Rig | null = null;
  private localB52Rig: B52Rig | null = null;
  private localFa18Rig: Fa18Rig | null = null;
  private localF15cRig: F15cRig | null = null;
  private localRafaleRig: RafaleRig | null = null;
  private localTyphoonRig: TyphoonRig | null = null;
  private localKf21Rig: Kf21Rig | null = null;
  private cockpitInterior: CockpitInteriorRig | null = null;
  private localAaRig: AaVehicleRig | null = null;
  private showcaseRig: FalconRig | null = null;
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
  private flarePool!: THREE.InstancedMesh;
  private chaffPool!: THREE.InstancedMesh;
  private particlePool!: THREE.InstancedMesh;
  private particles: ExplosionParticle[] = [];

  private frameId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private hitstopTimer = 0;
  private cameraShake = 0;
  private hudEmitTimer = 0;
  private netSyncTimer = 0;
  private disposed = false;

  // Game & Unit State
  private phase: GamePhase = 'TITLE';
  private cameraMode: CameraMode = 'CHASE';
  private gameMode: GameMode = 'FULL_WARFARE';
  private botAssignmentMode: BotAssignmentMode = 'RANDOM';
  private scoreLimit = 30;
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
  private playerPos = new THREE.Vector3(0, 13.56, 6800);
  private playerQuat = new THREE.Quaternion();
  private playerVel = new THREE.Vector3(0, 0, 0);
  private speed = 0;
  private throttle = 0;
  private afterburner = false;
  private onGround = true;
  private manualGearDown = true;
  private gearAmount = 1.0;
  private fuel = 3200;
  private maxFuel = 3200;
  private gLoad = 1.0;
  private peakG = 1.0;
  private vsiMps = 0;
  private aoaDeg = 0;
  private bingoAlertCooldown = 0;
  private refueling = false;
  private isFiringGau8 = false;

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
  private hp = 100;
  private maxHp = 100;
  private missiles = 4;
  private maxMissiles = 4;
  private radarMissiles = 2;
  private maxRadarMissiles = 2;
  private bombs = 0;
  private maxBombs = 0;
  private flares = 6;
  private maxFlares = 6;
  private chaff = 6;
  private maxChaff = 6;
  private kills = 0;
  private deaths = 0;
  private score = 0;
  private blueScore = 0;
  private redScore = 0;
  private blueBaseHp = MAX_BASE_HP;
  private redBaseHp = MAX_BASE_HP;
  private maxBaseHp = MAX_BASE_HP;
  private runways: RunwayStatusSnapshot[] = [];
  private matchWinner: TeamId | null = null;
  private matchWinnerCallsign: string | null = null;
  private matchWinReason: 'BASE_DESTROYED' | 'AIR_SUPERIORITY' | null = null;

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
  private incomingSeeker: MissileSeekerKind = 'IR';
  private activeWarningPos: { x: number; y: number; z: number } | null = null;

  private combatBanner: { text: string; subtext: string; tone: 'hit' | 'kill' | 'base'; timer: number } | null = null;

  private lockedTargetId: string | null = null;
  private lockProgress = 0;
  private radarLockedTargetId: string | null = null;
  private radarLockProgress = 0;
  private preferredTargetId: string | null = null;
  private groundTargetId: string | null = null;

  private serverPlayers: PlayerSnapshot[] = [];
  private serverVehicles: RoomStatePayload['vehicles'] = [];
  private serverProjectiles: RoomStatePayload['projectiles'] = [];
  private serverMissiles: RoomStatePayload['missiles'] = [];
  private serverBombs: RoomStatePayload['bombs'] = [];
  private serverFlares: RoomStatePayload['flares'] = [];
  private serverChaff: RoomStatePayload['chaff'] = [];
  private killFeed: KillFeedItem[] = [];
  private shootdownLog: KillFeedItem[] = [];

  // Inputs
  private heldKeys = new Set<string>();
  private mouseFire = false;
  private lastMouseX: number | null = null;
  private lastMouseY: number | null = null;
  private mousePitchImpulse = 0;
  private mouseRollImpulse = 0;

  private smoothPitch = 0;
  private smoothRoll = 0;
  private smoothYaw = 0;
  private cameraInitialized = false;

  constructor(container: HTMLElement, onHudUpdate: (hud: HudTelemetry) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    this.net = new MultiplayerClient({
      onWelcome: (playerId, roomId, mode, team, unitType, loadoutId, state, killFeed, shootdownLog) => {
        this.playerId = playerId;
        this.roomId = roomId;
        this.gameMode = mode;
        this.team = team;
        this.unitType = unitType;
        this.loadoutId = loadoutId;
        this.killFeed = killFeed;
        this.shootdownLog = shootdownLog;
        this.applyServerState(state, true);
        if (this.textures) {
          this.rebuildLocalRigs(team);
        }
      },
      onState: (state) => {
        this.applyServerState(state, false);
      },
      onHit: (msg) => {
        if (msg.attackerId === this.playerId) {
          this.audio.playHitMarker();
          this.hitFlash = 1.0;
          const isSam = msg.victimId.startsWith('sam-') || msg.victimId.startsWith('msl-');
          const isBase = msg.victimId.includes('BASE') || msg.victimId.includes('MAIN') || msg.victimId.includes('FWD');
          this.combatBanner = {
            text: isSam ? 'SAM 요격 성공' : isBase ? '활주로 타격' : msg.damage >= 55 ? '치명타' : '명중',
            subtext: isSam
              ? `${getWeaponShortKo(msg.weapon)} +80`
              : `${getWeaponShortKo(msg.weapon)} +${Math.round(msg.damage * 0.6)}`,
            tone: isSam ? 'kill' : isBase ? 'base' : 'hit',
            timer: 1.5,
          };
        }
        if (msg.victimId === this.playerId) {
          this.cameraShake = Math.min(1.5, this.cameraShake + 0.55);
        }
        this.spawnBurst(msg.pos.x, msg.pos.y, msg.pos.z, 10, 0xffaa33, 45);
      },
      onExplosion: (msg) => {
        this.spawnBurst(msg.pos.x, msg.pos.y, msg.pos.z, 38, 0xff6b2b, 110 * msg.scale);
        this.spawnBurst(msg.pos.x, msg.pos.y, msg.pos.z, 18, 0x3b3f46, 55 * msg.scale);
        const dist = this.playerPos.distanceTo(_v1.set(msg.pos.x, msg.pos.y, msg.pos.z));
        if (dist < 2200) {
          this.audio.playExplosion();
          this.cameraShake = Math.min(2.0, this.cameraShake + (1 - dist / 2200) * 1.1);
        }
        if (msg.victimId && msg.victimId !== this.playerId && dist < 950) {
          this.hitstopTimer = 0.04;
        }
      },
      onFlakBurst: (msg) => {
        this.spawnBurst(msg.pos.x, msg.pos.y, msg.pos.z, 14, 0x26292e, 32);
        this.spawnBurst(msg.pos.x, msg.pos.y, msg.pos.z, 8, 0xff9f43, 24);
      },
      onKill: (event) => {
        this.killFeed = [event, ...this.killFeed].slice(0, 8);
        this.shootdownLog = [event, ...this.shootdownLog].slice(0, 40);
        if (event.killerId === this.playerId && event.victimId !== this.playerId) {
          this.combatBanner = {
            text: '적기 격추',
            subtext: `${event.victimCallsign} [${getWeaponShortKo(event.weapon)}] +150`,
            tone: 'kill',
            timer: 2.6,
          };
        }
      },
      onMatchOver: (msg) => {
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
        this.missileWarningTimer = 2.8;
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
      56000,
    );

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const hemi = new THREE.HemisphereLight(0xbbe0ff, 0x3b4d3f, 0.72);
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
    this.scene.add(sun);

    const rimLight = new THREE.DirectionalLight(0x8bc6fc, 0.55);
    rimLight.position.set(-2400, 1200, -2800);
    this.scene.add(rimLight);

    this.world = createWorld(this.scene, this.isSoftwareGl, this.maxAniso);

    this.cockpitInterior = createCockpitInterior();
    this.cockpitInterior.root.visible = false;
    this.scene.add(this.cockpitInterior.root);

    // Pooled instanced projectiles, missiles, bombs, flares, chaff, and particles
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
    this.missilePool = new THREE.InstancedMesh(missileGeo, missileMat, 64);
    this.missilePool.frustumCulled = false;
    this.missilePool.count = 0;
    this.scene.add(this.missilePool);

    const bombGeo = new THREE.CylinderGeometry(0.24, 0.28, 2.2, 8);
    bombGeo.rotateX(Math.PI / 2);
    const bombMat = new THREE.MeshStandardMaterial({ color: 0x3b4d36, roughness: 0.55, metalness: 0.3 });
    this.bombPool = new THREE.InstancedMesh(bombGeo, bombMat, 32);
    this.bombPool.frustumCulled = false;
    this.bombPool.count = 0;
    this.scene.add(this.bombPool);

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

    const particleGeo = new THREE.IcosahedronGeometry(1, 0);
    const particleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particlePool = new THREE.InstancedMesh(particleGeo, particleMat, 280);
    this.particlePool.frustumCulled = false;
    this.particlePool.count = 0;
    this.scene.add(this.particlePool);

    for (let i = 0; i < 280; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        size: 1,
        color: new THREE.Color(0xffffff),
      });
    }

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

    void Promise.all([loadFalconTextures(this.maxAniso), loadA10Textures(this.maxAniso)]).then(
      ([f16Textures, a10Textures]) => {
        if (this.disposed) return;
        this.textures = f16Textures;
        this.a10Textures = a10Textures;
        this.showcaseRig = createFalconModel(f16Textures, 'BLUE', this.isSoftwareGl, true);
        this.showcaseRig.root.position.set(0, 720, 850);
        this.scene.add(this.showcaseRig.root);
        this.rebuildLocalRigs(this.team);

        if (!this.isSoftwareGl) {
          this.renderer.compile(this.scene, this.camera);
        }
      },
    );

    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private rebuildLocalRigs(team: TeamId): void {
    if (this.textures) {
      if (this.localRig) {
        this.scene.remove(this.localRig.root);
        this.localRig.dispose();
      }
      this.localRig = createFalconModel(this.textures, team, this.isSoftwareGl, true);
      this.localRig.root.visible = this.phase !== 'TITLE' && this.unitType === 'F16';
      this.scene.add(this.localRig.root);
    }

    if (this.a10Textures) {
      if (this.localA10Rig) {
        this.scene.remove(this.localA10Rig.root);
        this.localA10Rig.dispose();
      }
      this.localA10Rig = createA10Model(this.a10Textures, team, this.isSoftwareGl);
      this.localA10Rig.root.visible = this.phase !== 'TITLE' && this.unitType === 'A10';
      this.scene.add(this.localA10Rig.root);
    }

    if (this.localSu27Rig) {
      this.scene.remove(this.localSu27Rig.root);
      this.localSu27Rig.dispose();
    }
    this.localSu27Rig = createSu27Model(team, this.isSoftwareGl, this.maxAniso);
    this.localSu27Rig.root.visible = this.phase !== 'TITLE' && this.unitType === 'SU27';
    this.scene.add(this.localSu27Rig.root);

    if (this.localMig31Rig) {
      this.scene.remove(this.localMig31Rig.root);
      this.localMig31Rig.dispose();
    }
    this.localMig31Rig = createMig31Model(team, this.isSoftwareGl, this.maxAniso);
    this.localMig31Rig.root.visible = this.phase !== 'TITLE' && this.unitType === 'MIG31';
    this.scene.add(this.localMig31Rig.root);

    if (this.localB52Rig) {
      this.scene.remove(this.localB52Rig.root);
      this.localB52Rig.dispose();
    }
    this.localB52Rig = createB52Model(team, this.isSoftwareGl, this.maxAniso);
    this.localB52Rig.root.visible = this.phase !== 'TITLE' && this.unitType === 'B52';
    this.scene.add(this.localB52Rig.root);

    if (this.localFa18Rig) {
      this.scene.remove(this.localFa18Rig.root);
      this.localFa18Rig.dispose();
    }
    this.localFa18Rig = createFa18Model(team, this.isSoftwareGl, this.maxAniso);
    this.localFa18Rig.root.visible = this.phase !== 'TITLE' && this.unitType === 'FA18';
    this.scene.add(this.localFa18Rig.root);

    if (this.localF15cRig) {
      this.scene.remove(this.localF15cRig.root);
      this.localF15cRig.dispose();
    }
    this.localF15cRig = createF15cModel(team, this.isSoftwareGl, this.maxAniso);
    this.localF15cRig.root.visible = this.phase !== 'TITLE' && this.unitType === 'F15C';
    this.scene.add(this.localF15cRig.root);

    if (this.localRafaleRig) {
      this.scene.remove(this.localRafaleRig.root);
      this.localRafaleRig.dispose();
    }
    this.localRafaleRig = createRafaleModel(team, this.isSoftwareGl, this.maxAniso);
    this.localRafaleRig.root.visible = this.phase !== 'TITLE' && this.unitType === 'RAFALE';
    this.scene.add(this.localRafaleRig.root);

    if (this.localTyphoonRig) {
      this.scene.remove(this.localTyphoonRig.root);
      this.localTyphoonRig.dispose();
    }
    this.localTyphoonRig = createTyphoonModel(team, this.isSoftwareGl, this.maxAniso);
    this.localTyphoonRig.root.visible = this.phase !== 'TITLE' && this.unitType === 'TYPHOON';
    this.scene.add(this.localTyphoonRig.root);

    if (this.localKf21Rig) {
      this.scene.remove(this.localKf21Rig.root);
      this.localKf21Rig.dispose();
    }
    this.localKf21Rig = createKf21Model(team, this.isSoftwareGl, this.maxAniso);
    this.localKf21Rig.root.visible = this.phase !== 'TITLE' && this.unitType === 'KF21';
    this.scene.add(this.localKf21Rig.root);

    if (this.localAaRig) {
      this.scene.remove(this.localAaRig.root);
      this.localAaRig.dispose();
    }
    this.localAaRig = createAaVehicleModel(team, this.isSoftwareGl);
    this.localAaRig.root.visible = this.phase !== 'TITLE' && this.unitType === 'AA_VEHICLE';
    this.scene.add(this.localAaRig.root);
  }

  public lockMouse(): void {
    if (this.phase !== 'PLAYING' || this.matchWinner || this.mapOpen) return;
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

  public startSortie(options: {
    roomId: string;
    callsign: string;
    mode?: GameMode;
    team?: TeamId;
    unitType?: UnitType;
    loadoutId?: LoadoutId;
    runwayIndex?: number;
    invertPitch?: boolean;
    fillBots: boolean;
    botAssignmentMode?: BotAssignmentMode;
    botUnitsBlue?: UnitType[];
    botUnitsRed?: UnitType[];
  }): void {
    this.audio.unlock();
    this.roomId = options.roomId.trim().toUpperCase() || 'ALPHA-1';
    this.callsign = options.callsign.trim().toUpperCase() || 'FALCON-1';
    this.gameMode = options.mode || 'FULL_WARFARE';
    this.botAssignmentMode = options.botAssignmentMode || 'RANDOM';
    this.team = options.team || 'BLUE';
    this.unitType = options.unitType || 'F16';
    this.loadoutId = getLoadoutPreset(this.unitType, options.loadoutId).id;
    this.runwayIndex = options.runwayIndex ?? 0;
    this.invertPitch = Boolean(options.invertPitch);
    this.mapOpen = false;
    this.takeoffBlocked = false;
    this.matchWinner = null;
    this.matchWinnerCallsign = null;
    this.matchWinReason = null;
    this.phase = 'PLAYING';
    this.cameraInitialized = false;
    this.heldKeys.clear();
    this.lastMouseX = null;
    this.lastMouseY = null;
    this.mousePitchImpulse = 0;
    this.mouseRollImpulse = 0;

    if (this.showcaseRig) this.showcaseRig.root.visible = false;

    this.net.connect({
      roomId: this.roomId,
      callsign: this.callsign,
      mode: this.gameMode,
      team: options.team,
      unitType: this.unitType,
      loadoutId: this.loadoutId,
      runwayIndex: this.runwayIndex,
      fillBots: options.fillBots,
      botAssignmentMode: options.botAssignmentMode,
      botUnitsBlue: options.botUnitsBlue,
      botUnitsRed: options.botUnitsRed,
    });
    this.lockMouse();
    this.emitHud();
  }

  public updateBotConfig(
    botAssignmentMode: BotAssignmentMode,
    botUnitsBlue?: UnitType[],
    botUnitsRed?: UnitType[],
    fillBots?: boolean,
  ): void {
    this.botAssignmentMode = botAssignmentMode;
    this.net.sendUpdateBotConfig(botAssignmentMode, botUnitsBlue, botUnitsRed, fillBots);
    this.emitHud();
  }

  public switchUnit(unitType: UnitType, runwayIndex?: number, loadoutId?: LoadoutId): void {
    this.unitType = unitType;
    this.loadoutId = getLoadoutPreset(unitType, loadoutId).id;
    if (runwayIndex !== undefined) this.runwayIndex = runwayIndex;
    this.cameraInitialized = false;
    this.heldKeys.clear();
    this.aaZoom = false;
    this.mapOpen = false;
    this.lastMouseX = null;
    this.lastMouseY = null;
    this.mousePitchImpulse = 0;
    this.mouseRollImpulse = 0;
    this.net.sendSwitchUnit(unitType, this.runwayIndex, this.loadoutId);
    this.setPhase('PLAYING');
  }

  public restartMatch(): void {
    this.matchWinner = null;
    this.matchWinnerCallsign = null;
    this.matchWinReason = null;
    this.cameraInitialized = false;
    this.mapOpen = false;
    this.takeoffBlocked = false;
    this.heldKeys.clear();
    this.mousePitchImpulse = 0;
    this.mouseRollImpulse = 0;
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
    } else {
      this.lockMouse();
    }
    this.emitHud();
  }

  private hideAllLocalRigs(): void {
    if (this.localRig) this.localRig.root.visible = false;
    if (this.localA10Rig) this.localA10Rig.root.visible = false;
    if (this.localSu27Rig) this.localSu27Rig.root.visible = false;
    if (this.localMig31Rig) this.localMig31Rig.root.visible = false;
    if (this.localB52Rig) this.localB52Rig.root.visible = false;
    if (this.localFa18Rig) this.localFa18Rig.root.visible = false;
    if (this.localF15cRig) this.localF15cRig.root.visible = false;
    if (this.localRafaleRig) this.localRafaleRig.root.visible = false;
    if (this.localTyphoonRig) this.localTyphoonRig.root.visible = false;
    if (this.localKf21Rig) this.localKf21Rig.root.visible = false;
    if (this.localAaRig) this.localAaRig.root.visible = false;
    if (this.cockpitInterior) this.cockpitInterior.root.visible = false;
  }

  private syncLocalRigVisibility(): void {
    const show = this.phase === 'PLAYING' && this.alive && !this.matchWinner;
    if (this.localRig) this.localRig.root.visible = show && this.unitType === 'F16';
    if (this.localA10Rig) this.localA10Rig.root.visible = show && this.unitType === 'A10';
    if (this.localSu27Rig) this.localSu27Rig.root.visible = show && this.unitType === 'SU27';
    if (this.localMig31Rig) this.localMig31Rig.root.visible = show && this.unitType === 'MIG31';
    if (this.localB52Rig) this.localB52Rig.root.visible = show && this.unitType === 'B52';
    if (this.localFa18Rig) this.localFa18Rig.root.visible = show && this.unitType === 'FA18';
    if (this.localF15cRig) this.localF15cRig.root.visible = show && this.unitType === 'F15C';
    if (this.localRafaleRig) this.localRafaleRig.root.visible = show && this.unitType === 'RAFALE';
    if (this.localTyphoonRig) this.localTyphoonRig.root.visible = show && this.unitType === 'TYPHOON';
    if (this.localKf21Rig) this.localKf21Rig.root.visible = show && this.unitType === 'KF21';
    if (this.localAaRig) this.localAaRig.root.visible = show && this.unitType === 'AA_VEHICLE';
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
      this.audio.updateFlightLoop(false, 0, false, 0, false, false);
      if (this.showcaseRig) this.showcaseRig.root.visible = true;
      this.hideAllLocalRigs();
    } else if (phase === 'PAUSED') {
      this.mapOpen = false;
      this.unlockMouse();
      this.heldKeys.clear();
      this.mouseFire = false;
      this.aaZoom = false;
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
    this.botAssignmentMode = state.botAssignmentMode || 'RANDOM';
    this.scoreLimit = state.scoreLimit;
    this.blueScore = state.blueScore;
    this.redScore = state.redScore;
    this.blueBaseHp = state.blueBaseHp;
    this.redBaseHp = state.redBaseHp;
    this.maxBaseHp = state.maxBaseHp;
    this.runways = state.runways || [];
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
    this.world?.setBaseHealth(
      state.blueBaseHp / Math.max(1, state.maxBaseHp),
      state.redBaseHp / Math.max(1, state.maxBaseHp),
    );
    this.world?.setRunwayHealth(this.runways);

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
        this.alive = p.alive;
        this.respawnTimer = p.respawnTimer;
        this.hp = p.hp;
        this.maxHp = p.maxHp;
        this.maxFuel = p.maxFuel || getAircraftFlightSpecs(p.unitType).maxFuelKg;
        this.refueling = Boolean(p.refueling);
        if (p.refueling) {
          this.fuel = p.fuel;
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
          this.fuel = p.fuel ?? this.maxFuel;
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
          this.syncLocalRigVisibility();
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
        if (remote && remote.unitType !== p.unitType) {
          this.scene.remove(remote.rig.root);
          remote.rig.dispose();
          this.remoteJets.delete(p.id);
          remote = undefined;
        }

        if (!remote) {
          let rig: AirRig | null = null;
          if (p.unitType === 'A10' && this.a10Textures) {
            rig = createA10Model(this.a10Textures, p.team, this.isSoftwareGl);
          } else if (p.unitType === 'SU27') {
            rig = createSu27Model(p.team, this.isSoftwareGl, this.maxAniso);
          } else if (p.unitType === 'MIG31') {
            rig = createMig31Model(p.team, this.isSoftwareGl, this.maxAniso);
          } else if (p.unitType === 'B52') {
            rig = createB52Model(p.team, this.isSoftwareGl, this.maxAniso);
          } else if (p.unitType === 'FA18') {
            rig = createFa18Model(p.team, this.isSoftwareGl, this.maxAniso);
          } else if (p.unitType === 'F15C') {
            rig = createF15cModel(p.team, this.isSoftwareGl, this.maxAniso);
          } else if (p.unitType === 'RAFALE') {
            rig = createRafaleModel(p.team, this.isSoftwareGl, this.maxAniso);
          } else if (p.unitType === 'TYPHOON') {
            rig = createTyphoonModel(p.team, this.isSoftwareGl, this.maxAniso);
          } else if (p.unitType === 'KF21') {
            rig = createKf21Model(p.team, this.isSoftwareGl, this.maxAniso);
          } else if (p.unitType === 'F16' && this.textures) {
            rig = createFalconModel(this.textures, p.team, this.isSoftwareGl, false);
          }
          if (rig && isAircraftUnit(p.unitType)) {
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
              onGround: p.onGround,
              gearDown: Boolean(p.gearDown),
              gearAmount: p.onGround || p.gearDown ? 1 : 0,
              missiles: p.missiles,
              radarMissiles: p.radarMissiles,
              bombs: p.bombs,
              throttle: p.throttle,
              afterburner: p.afterburner,
              pitchInput: p.pitchInput,
              rollInput: p.rollInput,
              yawInput: p.yawInput,
            };
            this.remoteJets.set(p.id, remote);
          }
        }
        if (remote) {
          remote.targetPos.set(p.pos.x, p.pos.y, p.pos.z);
          remote.targetQuat.set(p.quat.x, p.quat.y, p.quat.z, p.quat.w);
          remote.vel.set(p.vel.x, p.vel.y, p.vel.z);
          remote.alive = p.alive;
          remote.onGround = p.onGround;
          remote.gearDown = Boolean(p.gearDown);
          remote.missiles = p.missiles;
          remote.radarMissiles = p.radarMissiles;
          remote.bombs = p.bombs;
          remote.throttle = p.throttle;
          remote.afterburner = p.afterburner;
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
        this.scene.add(rig.root);
        veh = {
          id: v.id,
          team: v.team,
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

  private spawnBurst(x: number, y: number, z: number, count: number, hexColor: number, speedScale: number): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      p.active = true;
      p.pos.set(x, y, z);
      p.vel
        .set(Math.random() - 0.5, Math.random() - 0.35, Math.random() - 0.5)
        .normalize()
        .multiplyScalar((0.35 + Math.random() * 0.85) * speedScale);
      p.maxLife = 0.45 + Math.random() * 0.75;
      p.life = p.maxLife;
      p.size = 1.6 + Math.random() * 2.8;
      p.color.setHex(hexColor);
      spawned++;
      if (spawned >= count) break;
    }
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
      else if (e.code === 'KeyT') this.cycleTarget();
      else if (e.code === 'KeyB') this.tryFireBomb();
      else if (e.code === 'KeyF') {
        if (this.unitType === 'A10' || (this.maxMissiles === 0 && this.maxBombs > 0)) this.tryFireBomb();
        else this.tryFireIrMissile();
      } else if (e.code === 'KeyR') {
        if (this.unitType === 'A10') this.tryFireIrMissile();
        else if (this.unitType !== 'AA_VEHICLE') this.tryFireRadarMissile();
      } else if (e.code === 'KeyX' && this.unitType !== 'AA_VEHICLE') {
        this.tryDeployFlare();
      } else if (e.code === 'KeyZ' && this.unitType !== 'AA_VEHICLE') {
        this.tryDeployChaff();
      } else if (e.code === 'KeyP') {
        this.toggleInvertPitch();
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
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'PLAYING' || this.matchWinner || this.mapOpen) return;
    this.audio.unlock();
    this.lockMouse();
    if (e.button === 0) {
      this.mouseFire = true;
    } else if (e.button === 2) {
      if (this.unitType === 'A10' || (this.maxMissiles === 0 && this.maxBombs > 0)) this.tryFireBomb();
      else this.tryFireIrMissile();
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseFire = false;
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.phase !== 'PLAYING' || this.matchWinner) {
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      return;
    }

    const locked = document.pointerLockElement === this.renderer.domElement;

    if (this.unitType === 'AA_VEHICLE') {
      let dx = 0;
      let dy = 0;
      if (locked) {
        dx = e.movementX;
        dy = e.movementY;
      } else if (this.lastMouseX !== null && this.lastMouseY !== null) {
        dx = e.clientX - this.lastMouseX;
        dy = e.clientY - this.lastMouseY;
      }
      const sens = this.aaZoom ? 0.0014 : 0.0032;
      this.aaTurretYaw -= dx * sens;
      this.aaTurretPitch = THREE.MathUtils.clamp(this.aaTurretPitch - dy * sens, -0.04, 1.44);
    } else if (locked) {
      const pitchSign = this.invertPitch ? -1 : 1;
      this.mouseRollImpulse = THREE.MathUtils.clamp(this.mouseRollImpulse - e.movementX * 0.0042, -1, 1);
      this.mousePitchImpulse = THREE.MathUtils.clamp(
        this.mousePitchImpulse - e.movementY * 0.0042 * pitchSign,
        -1,
        1,
      );
    }

    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private toggleGear(): void {
    if (!this.alive || this.unitType === 'AA_VEHICLE') return;
    if (this.onGround) {
      this.manualGearDown = true;
      return;
    }
    this.manualGearDown = !this.manualGearDown;
    this.audio.playGearToggle();
    this.combatBanner = {
      text: this.manualGearDown ? '착륙장치 하강' : '착륙장치 격납',
      subtext: this.manualGearDown ? '아군 활주로 착륙 시 재급유 · 재무장 가능' : '공기저항 감소',
      tone: 'base',
      timer: 1.5,
    };
  }

  private cycleTarget(): void {
    if (!this.alive) return;
    const candidates: Array<{ id: string; label: string; d: number }> = [];

    for (const p of this.serverPlayers) {
      if (!p.alive || p.team === this.team) continue;
      const d = Math.hypot(p.pos.x - this.playerPos.x, p.pos.y - this.playerPos.y, p.pos.z - this.playerPos.z);
      if (p.stealthLowAlt && d > 950) continue;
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
      text: `표적 지정: ${next.label}`,
      subtext: `${Math.round(next.d)}M`,
      tone: 'hit',
      timer: 1.3,
    };
  }

  private tryFireBomb(): void {
    const preset = getLoadoutPreset(this.unitType, this.loadoutId);
    if (!this.alive || !preset.bombKind || this.onGround || this.bombs <= 0 || this.bombCooldown > 0) return;
    const bombKind: BombKind = preset.bombKind;
    this.bombCooldown = this.unitType === 'B52' ? 0.18 : 0.38;
    this.bombs -= 1;

    const isGuided = bombKind === 'AGM-65' || bombKind === 'AGM-86' || bombKind === 'TAURUS';
    _fwd.set(0, 0, -1).applyQuaternion(this.playerQuat).normalize();
    _up.set(0, 1, 0).applyQuaternion(this.playerQuat).normalize();
    _v1.copy(this.playerPos).addScaledVector(_up, -1.8).addScaledVector(_fwd, isGuided ? 4.5 : 0.5);

    if (isGuided) {
      const launchSpd =
        bombKind === 'AGM-86' || bombKind === 'TAURUS'
          ? Math.max(280, this.speed + 110)
          : Math.max(250, this.speed + 95);
      _v2.copy(_fwd).multiplyScalar(launchSpd);
    } else {
      _v2.set(this.playerVel.x, this.playerVel.y - 6, this.playerVel.z);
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

    this.missileFireCooldown = 1.1;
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

    const preset = getLoadoutPreset(this.unitType, this.loadoutId);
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
    const preset = getLoadoutPreset(this.unitType, this.loadoutId);
    if (!this.alive || !preset.radarMissileKind || this.unitType === 'AA_VEHICLE' || this.onGround) return;
    if (this.radarMissiles <= 0 || this.radarMissileCooldown > 0) return;

    this.radarMissileCooldown = 1.3;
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
    }

    this.updateInstancedPools(dt);
    if (this.world) {
      this.world.update(this.elapsed, this.phase === 'TITLE' ? _v1.set(0, 720, 850) : this.playerPos);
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
        720 + Math.sin(this.elapsed * 0.5) * 18,
        850 - Math.cos(this.elapsed * 0.22) * 140,
      );
      this.showcaseRig.root.rotation.set(pitch, -this.elapsed * 0.22 + Math.PI * 0.5, bank, 'YXZ');
      updateFalconRigAnimation(this.showcaseRig, 0.82, true, pitch, bank, 0, 4, this.elapsed, false, 0);

      const angle = this.elapsed * 0.24 + 0.9;
      _camTargetPos.set(
        this.showcaseRig.root.position.x + Math.cos(angle) * 21,
        this.showcaseRig.root.position.y + 5.5 + Math.sin(this.elapsed * 0.3) * 1.5,
        this.showcaseRig.root.position.z + Math.sin(angle) * 21,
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

  private updateFlight(dt: number): void {
    this.missileFireCooldown = Math.max(0, this.missileFireCooldown - dt);
    this.radarMissileCooldown = Math.max(0, this.radarMissileCooldown - dt);
    this.bombCooldown = Math.max(0, this.bombCooldown - dt);
    this.flareCooldown = Math.max(0, this.flareCooldown - dt);
    this.chaffCooldown = Math.max(0, this.chaffCooldown - dt);
    this.cannonCooldown = Math.max(0, this.cannonCooldown - dt);
    this.bingoAlertCooldown = Math.max(0, this.bingoAlertCooldown - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt * 3.5);
    this.missileWarningTimer = Math.max(0, this.missileWarningTimer - dt);
    if (this.missileWarningTimer <= 0) this.activeWarningPos = null;
    this.cameraShake = Math.max(0, this.cameraShake - dt * 2.8);

    const isA10 = this.unitType === 'A10';
    const isMig31 = this.unitType === 'MIG31';
    const isB52 = this.unitType === 'B52';
    const specs = getAircraftFlightSpecs(this.unitType);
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
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) kbRoll += 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) kbRoll -= 1;
    if (this.heldKeys.has('KeyQ')) yawCmd += 1;
    if (this.heldKeys.has('KeyE')) yawCmd -= 1;

    const impulseDecay = Math.exp(-8.5 * dt);
    this.mousePitchImpulse *= impulseDecay;
    this.mouseRollImpulse *= impulseDecay;

    const pitchCmd = THREE.MathUtils.clamp(kbPitch + this.mousePitchImpulse, -1, 1);
    const rollCmd = THREE.MathUtils.clamp(kbRoll + this.mouseRollImpulse, -1, 1);
    const burnerKey = this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight');
    const brakeKey = this.heldKeys.has('ControlLeft') || this.heldKeys.has('ControlRight');

    const inputDamp = 1 - Math.exp(-12 * dt);
    this.smoothPitch = THREE.MathUtils.lerp(this.smoothPitch, pitchCmd, inputDamp);
    this.smoothRoll = THREE.MathUtils.lerp(this.smoothRoll, rollCmd, inputDamp);
    this.smoothYaw = THREE.MathUtils.lerp(this.smoothYaw, yawCmd, inputDamp);

    const engineFlameout = this.fuel <= 0;
    const canBurner = !isA10 && !isB52 && !engineFlameout && this.fuel > specs.maxFuelKg * 0.03;

    if (this.onGround) {
      const runwayInfo = isOverRunway(this.playerPos.x, this.playerPos.z);
      const onRwStatus = runwayInfo.runwayId
        ? this.runways.find((r) => r.id === runwayInfo.runwayId)
        : undefined;
      const anyFriendlyIntact =
        this.runways.length === 0 || this.runways.some((r) => r.team === this.team && r.hp > 0);
      const runwayDestroyedHere = onRwStatus ? onRwStatus.hp <= 0 : false;
      this.takeoffBlocked = runwayDestroyedHere || !anyFriendlyIntact;

      const accelRequested =
        !engineFlameout &&
        !this.takeoffBlocked &&
        (burnerKey || this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp'));
      const brakeRequested = brakeKey || this.takeoffBlocked;

      const takeoffCap = isA10 ? 150 : isB52 ? 165 : isMig31 ? 215 : 190;
      const takeoffAccel = isA10 ? 44 : isB52 ? 38 : isMig31 ? 68 : 56;
      if (accelRequested) {
        this.afterburner = canBurner && burnerKey;
        this.throttle = THREE.MathUtils.lerp(this.throttle, 1.0, 1 - Math.exp(-3.5 * dt));
        this.speed = Math.min(takeoffCap, this.speed + takeoffAccel * dt);
      } else if (brakeRequested || engineFlameout) {
        this.afterburner = false;
        this.throttle = 0;
        this.speed = Math.max(0, this.speed - 78 * dt);
      } else {
        this.afterburner = false;
        this.throttle = THREE.MathUtils.lerp(this.throttle, 0.12, 1 - Math.exp(-2.5 * dt));
        this.speed = Math.max(0, this.speed - 16 * dt);
      }

      if (this.takeoffBlocked) {
        this.speed = Math.min(12, this.speed);
      }

      if (!this.refueling && this.fuel > 0) {
        const gndBurn = this.afterburner
          ? specs.abFuelBurnPerSec
          : specs.milFuelBurnPerSec * (0.06 + this.throttle * 0.85);
        this.fuel = Math.max(0, this.fuel - gndBurn * dt);
      }

      const steerYaw = (rollCmd + yawCmd) * 0.55 * Math.min(1, this.speed / 30);
      _euler.setFromQuaternion(this.playerQuat, 'YXZ');
      _euler.y += steerYaw * dt;
      _euler.z = 0;

      const rotateUp = (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) && !this.takeoffBlocked;
      const liftSpeed = isA10 ? 64 : isB52 ? 72 : isMig31 ? 86 : 74;

      if (!this.takeoffBlocked && this.speed > liftSpeed - 6 && rotateUp) {
        _euler.x = Math.min(0.28, _euler.x + 0.55 * dt);
      } else if (!this.takeoffBlocked && this.speed > liftSpeed + 14 && !runwayInfo.onRunway) {
        _euler.x = Math.min(0.24, _euler.x + 0.65 * dt);
      } else {
        _euler.x = THREE.MathUtils.lerp(_euler.x, 0, 1 - Math.exp(-8 * dt));
      }

      this.playerQuat.setFromEuler(_euler);
      _fwd.set(0, 0, -1).applyQuaternion(this.playerQuat).normalize();
      this.playerVel.copy(_fwd).multiplyScalar(this.speed);
      this.playerPos.x += this.playerVel.x * dt;
      this.playerPos.z += this.playerVel.z * dt;

      const groundElevation = Math.max(WATER_LEVEL, runwayInfo.elevation);
      if (
        !this.takeoffBlocked &&
        ((this.speed >= liftSpeed && _euler.x > 0.08) || this.speed >= liftSpeed + 28)
      ) {
        this.onGround = false;
        // Landing gear stays extended on liftoff until the pilot manually retracts it with [G]
        this.playerPos.y = Math.max(this.playerPos.y + 1.4, groundElevation + 2.8);
      } else {
        this.manualGearDown = true;
        this.playerPos.y = groundElevation + 1.56;
      }

      this.gearAmount = 1.0;
      this.gLoad = 1.0;
      this.aoaDeg = THREE.MathUtils.radToDeg(_euler.x) * 0.4;
    } else {
      this.takeoffBlocked = false;
      this.afterburner = burnerKey && canBurner;
      const targetThrottle = engineFlameout ? 0 : this.afterburner ? 1.0 : brakeKey ? 0.34 : 0.78;
      this.throttle = THREE.MathUtils.lerp(this.throttle, targetThrottle, 1 - Math.exp(-3.5 * dt));

      const fuelBurn = engineFlameout
        ? 0
        : this.afterburner
          ? specs.abFuelBurnPerSec
          : specs.milFuelBurnPerSec * (0.18 + this.throttle * 0.82);
      this.fuel = Math.max(0, this.fuel - fuelBurn * dt);

      if (this.fuel > 0 && this.fuel <= this.maxFuel * 0.25 && this.bingoAlertCooldown <= 0) {
        this.bingoAlertCooldown = 14;
        this.audio.playBingoFuelWarning();
      }

      const targetSpeed = engineFlameout
        ? specs.minSpeed * 0.78
        : this.afterburner
          ? specs.burnerSpeed
          : brakeKey
            ? specs.minSpeed + 14
            : specs.cruiseSpeed;

      _fwd.set(0, 0, -1).applyQuaternion(this.playerQuat).normalize();
      _right.set(1, 0, 0).applyQuaternion(this.playerQuat).normalize();
      _up.set(0, 1, 0).applyQuaternion(this.playerQuat).normalize();

      // Structural G-force calculation & aerodynamic FLCS G-limiter (no screen blackout)
      const baseLiftG = Math.max(-0.5, _up.y * (1 - Math.abs(_fwd.y) * 0.35));
      const speedAuthority = THREE.MathUtils.clamp(this.speed / Math.max(90, specs.cruiseSpeed), 0.45, 1.35);
      const rawPullG = this.smoothPitch * specs.maxPosG * 1.02 * speedAuthority;
      const rawInstantG = baseLiftG + rawPullG;
      const clampedInstantG = THREE.MathUtils.clamp(rawInstantG, specs.maxNegG, specs.maxPosG);
      const gLimiterScale =
        Math.abs(rawInstantG) > 0.5 && Math.abs(rawInstantG) > Math.abs(clampedInstantG)
          ? Math.abs(clampedInstantG / rawInstantG)
          : 1.0;

      this.gLoad = THREE.MathUtils.lerp(this.gLoad, clampedInstantG, 1 - Math.exp(-8 * dt));
      if (this.gLoad > this.peakG) this.peakG = this.gLoad;

      const inducedBleed =
        Math.max(0, Math.abs(this.gLoad) - 1.5) * 3.2 +
        (this.gearAmount > 0.4 ? 14 : 0) +
        (brakeKey ? 18 : 0);

      this.speed = THREE.MathUtils.clamp(
        THREE.MathUtils.lerp(this.speed, targetSpeed, 1 - Math.exp(-(engineFlameout ? 0.55 : 1.9) * dt)) -
          (_fwd.y * 32 + inducedBleed) * dt,
        engineFlameout ? 46 : specs.minSpeed,
        specs.maxSpeed,
      );

      const effPitchRate = specs.pitchRate * gLimiterScale;
      _qPitch.setFromAxisAngle(_v1.set(1, 0, 0), this.smoothPitch * effPitchRate * dt);
      _qRoll.setFromAxisAngle(_v1.set(0, 0, 1), this.smoothRoll * specs.rollRate * dt);
      _qYaw.setFromAxisAngle(_v1.set(0, 1, 0), this.smoothYaw * specs.yawRate * dt);

      this.playerQuat.multiply(_qRoll).multiply(_qPitch).multiply(_qYaw).normalize();

      _right.set(1, 0, 0).applyQuaternion(this.playerQuat);
      _up.set(0, 1, 0).applyQuaternion(this.playerQuat);
      const bankSinAfter = THREE.MathUtils.clamp(_right.y, -1, 1);
      if (Math.abs(bankSinAfter) > 0.05) {
        _q1.setFromAxisAngle(_v1.set(0, 1, 0), bankSinAfter * 0.62 * dt);
        this.playerQuat.premultiply(_q1).normalize();
      }

      if (Math.abs(rollCmd) < 0.05 && _up.y > 0.5 && Math.abs(bankSinAfter) < 0.35) {
        _q1.setFromAxisAngle(_v1.set(0, 0, 1), bankSinAfter * 0.65 * dt);
        this.playerQuat.multiply(_q1).normalize();
      }

      _fwd.set(0, 0, -1).applyQuaternion(this.playerQuat).normalize();
      this.playerVel.copy(_fwd).multiplyScalar(this.speed);
      if (engineFlameout && this.playerVel.y > -28) {
        this.playerVel.y -= 9 * dt;
      }
      this.playerPos.addScaledVector(this.playerVel, dt);

      this.gearAmount = THREE.MathUtils.lerp(
        this.gearAmount,
        this.manualGearDown ? 1 : 0,
        1 - Math.exp(-3.8 * dt),
      );

      this.aoaDeg = THREE.MathUtils.clamp(
        this.smoothPitch * 13.5 + (this.gLoad - 1) * 1.15 + (1 - Math.min(1, this.speed / specs.cruiseSpeed)) * 5,
        -8,
        28,
      );

      const distFromCenter = Math.hypot(this.playerPos.x, this.playerPos.z);
      if (distFromCenter > ARENA_RADIUS) {
        const scale = ARENA_RADIUS / distFromCenter;
        this.playerPos.x *= scale;
        this.playerPos.z *= scale;
      }
      this.playerPos.y = Math.min(MAX_ALTITUDE, this.playerPos.y);

      const runwayInfo = isOverRunway(this.playerPos.x, this.playerPos.z);
      const rwStatus = runwayInfo.runwayId ? this.runways.find((r) => r.id === runwayInfo.runwayId) : null;
      const rwIntact = rwStatus ? rwStatus.hp > 0 : true;
      const floorH = Math.max(WATER_LEVEL, terrainHeightAt(this.playerPos.x, this.playerPos.z));

      if (this.playerPos.y <= floorH + 2.4) {
        const safeBank = Math.abs(_right.y) < 0.38;
        const safeSink = _fwd.y > -0.26;
        const safeSpeed = this.speed < 118;
        if (runwayInfo.onRunway && rwIntact && this.manualGearDown && safeBank && safeSink && safeSpeed) {
          this.onGround = true;
          this.manualGearDown = true;
          this.gearAmount = 1.0;
          this.playerPos.y = floorH + 1.56;
          _euler.setFromQuaternion(this.playerQuat, 'YXZ');
          _euler.x = 0;
          _euler.z = 0;
          this.playerQuat.setFromEuler(_euler);
          if (runwayInfo.team === this.team) {
            this.combatBanner = {
              text: '활주로 착륙 성공',
              subtext: 'Ctrl 감속 정지 시 재급유 · 재무장 · 수리 자동 진행',
              tone: 'base',
              timer: 2.2,
            };
          }
        } else {
          this.playerPos.y = floorH + 4;
          this.net.sendTerrainCrash();
          this.spawnBurst(this.playerPos.x, this.playerPos.y, this.playerPos.z, 34, 0xff6b2b, 95);
          this.audio.playExplosion();
          this.alive = false;
        }
      }
    }

    const rawVsi = (this.playerPos.y - prevY) / Math.max(0.001, dt);
    this.vsiMps = THREE.MathUtils.lerp(this.vsiMps, rawVsi, 1 - Math.exp(-8 * dt));

    // Internal Cannon (blocked on ground)
    const firingCannon = !this.onGround && (this.heldKeys.has('Space') || this.mouseFire);
    this.isFiringGau8 = false;
    if (this.cannonOverheated) {
      this.cannonHeat = Math.max(0, this.cannonHeat - dt * 0.38);
      if (this.cannonHeat <= 0.15) this.cannonOverheated = false;
    } else if (firingCannon) {
      this.isFiringGau8 = isA10;
      this.cannonHeat = Math.min(1, this.cannonHeat + dt * (isA10 ? 0.22 : 0.28));
      if (this.cannonHeat >= 1) this.cannonOverheated = true;
      if (this.cannonCooldown <= 0) {
        this.cannonCooldown = isA10 ? 0.055 : 0.075;
        _v1.copy(this.playerPos).addScaledVector(_fwd, isA10 ? 8.2 : isB52 ? 9.5 : 7.5);
        const cannonKind: Exclude<ProjectileKind, 'FLAK'> =
          isA10
            ? 'GAU8'
            : this.unitType === 'SU27'
              ? 'GSH30'
              : this.unitType === 'MIG31'
                ? 'GSH23'
                : this.unitType === 'TYPHOON'
                  ? 'BK27'
                  : this.unitType === 'RAFALE'
                    ? 'GIAT30'
                    : 'CANNON';
        this.net.sendFireCannon(
          { x: _v1.x, y: _v1.y, z: _v1.z },
          { x: _fwd.x, y: _fwd.y, z: _fwd.z },
          cannonKind,
        );
        if (isA10) this.audio.playGau8Shot();
        else this.audio.playCannonShot();
      }
    } else {
      this.cannonHeat = Math.max(0, this.cannonHeat - dt * 0.34);
    }

    const totalVisualMissiles = this.missiles + this.radarMissiles;
    const isCockpit = this.cameraMode === 'COCKPIT';

    if (this.unitType === 'F16' && this.localRig) {
      this.localRig.root.position.copy(this.playerPos);
      this.localRig.root.quaternion.copy(this.playerQuat);
      updateFalconRigAnimation(
        this.localRig,
        this.throttle,
        this.afterburner,
        this.smoothPitch,
        this.smoothRoll,
        this.smoothYaw,
        totalVisualMissiles,
        this.elapsed,
        isCockpit,
        this.gearAmount,
      );
    } else if (this.unitType === 'A10' && this.localA10Rig) {
      this.localA10Rig.root.position.copy(this.playerPos);
      this.localA10Rig.root.quaternion.copy(this.playerQuat);
      updateA10RigAnimation(
        this.localA10Rig,
        this.throttle,
        this.afterburner,
        this.smoothPitch,
        this.smoothRoll,
        this.smoothYaw,
        this.bombs,
        this.isFiringGau8,
        this.elapsed,
        isCockpit,
        this.gearAmount,
      );
    } else if (this.unitType === 'SU27' && this.localSu27Rig) {
      this.localSu27Rig.root.position.copy(this.playerPos);
      this.localSu27Rig.root.quaternion.copy(this.playerQuat);
      updateSu27RigAnimation(
        this.localSu27Rig,
        this.throttle,
        this.afterburner,
        this.smoothPitch,
        this.smoothRoll,
        this.smoothYaw,
        totalVisualMissiles,
        this.elapsed,
        isCockpit,
        this.gearAmount,
      );
    } else if (this.unitType === 'MIG31' && this.localMig31Rig) {
      this.localMig31Rig.root.position.copy(this.playerPos);
      this.localMig31Rig.root.quaternion.copy(this.playerQuat);
      updateMig31RigAnimation(
        this.localMig31Rig,
        this.throttle,
        this.afterburner,
        this.smoothPitch,
        this.smoothRoll,
        this.smoothYaw,
        totalVisualMissiles,
        this.elapsed,
        isCockpit,
        this.gearAmount,
      );
    } else if (this.unitType === 'B52' && this.localB52Rig) {
      this.localB52Rig.root.position.copy(this.playerPos);
      this.localB52Rig.root.quaternion.copy(this.playerQuat);
      updateB52RigAnimation(
        this.localB52Rig,
        this.throttle,
        this.smoothPitch,
        this.smoothRoll,
        this.smoothYaw,
        this.bombs,
        this.elapsed,
        isCockpit,
        this.gearAmount,
      );
    } else if (this.unitType === 'FA18' && this.localFa18Rig) {
      this.localFa18Rig.root.position.copy(this.playerPos);
      this.localFa18Rig.root.quaternion.copy(this.playerQuat);
      updateFa18RigAnimation(
        this.localFa18Rig,
        this.throttle,
        this.afterburner,
        this.smoothPitch,
        this.smoothRoll,
        this.smoothYaw,
        totalVisualMissiles,
        this.elapsed,
        isCockpit,
        this.gearAmount,
      );
    } else if (this.unitType === 'F15C' && this.localF15cRig) {
      this.localF15cRig.root.position.copy(this.playerPos);
      this.localF15cRig.root.quaternion.copy(this.playerQuat);
      updateF15cRigAnimation(
        this.localF15cRig,
        this.throttle,
        this.afterburner,
        this.smoothPitch,
        this.smoothRoll,
        this.smoothYaw,
        totalVisualMissiles,
        this.elapsed,
        isCockpit,
        this.gearAmount,
      );
    } else if (this.unitType === 'RAFALE' && this.localRafaleRig) {
      this.localRafaleRig.root.position.copy(this.playerPos);
      this.localRafaleRig.root.quaternion.copy(this.playerQuat);
      updateRafaleRigAnimation(
        this.localRafaleRig,
        this.throttle,
        this.afterburner,
        this.smoothPitch,
        this.smoothRoll,
        this.smoothYaw,
        totalVisualMissiles,
        this.elapsed,
        isCockpit,
        this.gearAmount,
      );
    } else if (this.unitType === 'TYPHOON' && this.localTyphoonRig) {
      this.localTyphoonRig.root.position.copy(this.playerPos);
      this.localTyphoonRig.root.quaternion.copy(this.playerQuat);
      updateTyphoonRigAnimation(
        this.localTyphoonRig,
        this.throttle,
        this.afterburner,
        this.smoothPitch,
        this.smoothRoll,
        this.smoothYaw,
        totalVisualMissiles,
        this.elapsed,
        isCockpit,
        this.gearAmount,
      );
    } else if (this.unitType === 'KF21' && this.localKf21Rig) {
      this.localKf21Rig.root.position.copy(this.playerPos);
      this.localKf21Rig.root.quaternion.copy(this.playerQuat);
      updateKf21RigAnimation(
        this.localKf21Rig,
        this.throttle,
        this.afterburner,
        this.smoothPitch,
        this.smoothRoll,
        this.smoothYaw,
        totalVisualMissiles,
        this.elapsed,
        isCockpit,
        this.gearAmount,
      );
    }

    if (this.cockpitInterior && isCockpit) {
      const eye = this.getCockpitEyeLocal(this.unitType);
      this.cockpitInterior.root.position
        .set(eye.x, eye.y, eye.z)
        .applyQuaternion(this.playerQuat)
        .add(this.playerPos);
      this.cockpitInterior.root.quaternion.copy(this.playerQuat);
      updateCockpitInterior(
        this.cockpitInterior,
        this.smoothPitch,
        this.smoothRoll,
        this.throttle,
        this.afterburner,
        this.missileWarningTimer > 0 || this.takeoffBlocked || this.fuel <= this.maxFuel * 0.25,
        this.elapsed,
      );
    }

    this.audio.updateFlightLoop(
      true,
      this.throttle,
      this.afterburner,
      Math.max(this.lockProgress, this.radarLockProgress),
      this.lockProgress >= 0.85 || this.radarLockProgress >= 0.8,
      this.missileWarningTimer > 0,
      this.incomingSeeker,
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
        fuel: this.fuel,
        gLoad: this.gLoad,
        pitchInput: this.smoothPitch,
        rollInput: this.smoothRoll,
        yawInput: this.smoothYaw,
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
    if (this.heldKeys.has('KeyA')) steerCmd += 1;
    if (this.heldKeys.has('KeyD')) steerCmd -= 1;

    if (this.heldKeys.has('ArrowLeft')) this.aaTurretYaw += 1.45 * dt;
    if (this.heldKeys.has('ArrowRight')) this.aaTurretYaw -= 1.45 * dt;
    if (this.heldKeys.has('ArrowUp')) this.aaTurretPitch = Math.min(1.44, this.aaTurretPitch + 1.1 * dt);
    if (this.heldKeys.has('ArrowDown')) this.aaTurretPitch = Math.max(-0.04, this.aaTurretPitch - 1.1 * dt);

    this.aaZoom = this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight');

    const targetSpeed = driveCmd > 0 ? 28 : driveCmd < 0 ? -16 : 0;
    this.speed = THREE.MathUtils.lerp(this.speed, targetSpeed, 1 - Math.exp(-5 * dt));
    this.aaHeading += steerCmd * 1.15 * dt;

    const moveX = -Math.sin(this.aaHeading) * this.speed * dt;
    const moveZ = -Math.cos(this.aaHeading) * this.speed * dt;
    const nextX = THREE.MathUtils.clamp(this.playerPos.x + moveX, -ARENA_RADIUS * 0.9, ARENA_RADIUS * 0.9);
    const nextZ = THREE.MathUtils.clamp(this.playerPos.z + moveZ, -ARENA_RADIUS * 0.9, ARENA_RADIUS * 0.9);
    const nextH = terrainHeightAt(nextX, nextZ);

    if (nextH >= WATER_LEVEL + 0.5) {
      this.playerPos.x = nextX;
      this.playerPos.z = nextZ;
      this.playerPos.y = nextH;
    } else {
      this.speed = 0;
      this.playerPos.y = Math.max(WATER_LEVEL + 0.5, terrainHeightAt(this.playerPos.x, this.playerPos.z));
    }

    this.aaWheelSpin += this.speed * dt * 0.9;
    this.playerVel.set(-Math.sin(this.aaHeading) * this.speed, 0, -Math.cos(this.aaHeading) * this.speed);

    const fwdX = -Math.sin(this.aaHeading);
    const fwdZ = -Math.cos(this.aaHeading);
    const rightX = Math.cos(this.aaHeading);
    const rightZ = -Math.sin(this.aaHeading);
    const hF = terrainHeightAt(this.playerPos.x + fwdX * 2.5, this.playerPos.z + fwdZ * 2.5);
    const hB = terrainHeightAt(this.playerPos.x - fwdX * 2.5, this.playerPos.z - fwdZ * 2.5);
    const hR = terrainHeightAt(this.playerPos.x + rightX * 1.8, this.playerPos.z + rightZ * 1.8);
    const hL = terrainHeightAt(this.playerPos.x - rightX * 1.8, this.playerPos.z - rightZ * 1.8);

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

    const firingFlak = this.heldKeys.has('Space') || this.mouseFire;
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
          terrainHeightAt(this.playerPos.x - _fwd.x * dist, this.playerPos.z - _fwd.z * dist) + 2.5,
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
      if (remote.unitType === 'A10') {
        updateA10RigAnimation(
          remote.rig as A10Rig,
          remote.throttle,
          remote.afterburner,
          remote.pitchInput,
          remote.rollInput,
          remote.yawInput,
          remote.bombs,
          false,
          this.elapsed,
          false,
          remote.gearAmount,
        );
      } else if (remote.unitType === 'SU27') {
        updateSu27RigAnimation(
          remote.rig as Su27Rig,
          remote.throttle,
          remote.afterburner,
          remote.pitchInput,
          remote.rollInput,
          remote.yawInput,
          totalMsl,
          this.elapsed,
          false,
          remote.gearAmount,
        );
      } else if (remote.unitType === 'MIG31') {
        updateMig31RigAnimation(
          remote.rig as Mig31Rig,
          remote.throttle,
          remote.afterburner,
          remote.pitchInput,
          remote.rollInput,
          remote.yawInput,
          totalMsl,
          this.elapsed,
          false,
          remote.gearAmount,
        );
      } else if (remote.unitType === 'B52') {
        updateB52RigAnimation(
          remote.rig as B52Rig,
          remote.throttle,
          remote.pitchInput,
          remote.rollInput,
          remote.yawInput,
          remote.bombs,
          this.elapsed,
          false,
          remote.gearAmount,
        );
      } else if (remote.unitType === 'FA18') {
        updateFa18RigAnimation(
          remote.rig as Fa18Rig,
          remote.throttle,
          remote.afterburner,
          remote.pitchInput,
          remote.rollInput,
          remote.yawInput,
          totalMsl,
          this.elapsed,
          false,
          remote.gearAmount,
        );
      } else if (remote.unitType === 'F15C') {
        updateF15cRigAnimation(
          remote.rig as F15cRig,
          remote.throttle,
          remote.afterburner,
          remote.pitchInput,
          remote.rollInput,
          remote.yawInput,
          totalMsl,
          this.elapsed,
          false,
          remote.gearAmount,
        );
      } else if (remote.unitType === 'RAFALE') {
        updateRafaleRigAnimation(
          remote.rig as RafaleRig,
          remote.throttle,
          remote.afterburner,
          remote.pitchInput,
          remote.rollInput,
          remote.yawInput,
          totalMsl,
          this.elapsed,
          false,
          remote.gearAmount,
        );
      } else if (remote.unitType === 'TYPHOON') {
        updateTyphoonRigAnimation(
          remote.rig as TyphoonRig,
          remote.throttle,
          remote.afterburner,
          remote.pitchInput,
          remote.rollInput,
          remote.yawInput,
          totalMsl,
          this.elapsed,
          false,
          remote.gearAmount,
        );
      } else if (remote.unitType === 'KF21') {
        updateKf21RigAnimation(
          remote.rig as Kf21Rig,
          remote.throttle,
          remote.afterburner,
          remote.pitchInput,
          remote.rollInput,
          remote.yawInput,
          totalMsl,
          this.elapsed,
          false,
          remote.gearAmount,
        );
      } else {
        updateFalconRigAnimation(
          remote.rig as FalconRig,
          remote.throttle,
          remote.afterburner,
          remote.pitchInput,
          remote.rollInput,
          remote.yawInput,
          totalMsl,
          this.elapsed,
          false,
          remote.gearAmount,
        );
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

    const maxRadarRange = getAircraftFlightSpecs(this.unitType).radarRange;

    for (const p of this.serverPlayers) {
      if (!p.alive || p.id === this.playerId || p.team === this.team) continue;
      _v1.set(p.pos.x, p.pos.y, p.pos.z).sub(this.playerPos);
      const dist = _v1.length();
      if (dist < 40) continue;
      _v1.divideScalar(dist);
      const dot = _fwd.dot(_v1);
      const prefBonus = p.id === this.preferredTargetId ? 95 : 0;

      // IR lock (short/med range, works even at low alt within 2600m)
      if (this.unitType !== 'AA_VEHICLE' && dist <= 2600 && dot > 0.89) {
        const score = dot * 1000 - dist * 0.12 + prefBonus;
        if (score > bestIrScore) {
          bestIrScore = score;
          bestIrId = p.id;
        }
      }

      // Radar lock (BVR range, BLOCKED if target is flying at low-alt stealth <= 65m AGL)
      if (!p.stealthLowAlt && dist <= maxRadarRange && dot > 0.86) {
        const score = dot * 1000 - dist * 0.08 + prefBonus;
        if (score > bestRadarScore) {
          bestRadarScore = score;
          bestRadarId = p.id;
        }
      }
    }

    // Surface-to-Air Missile (SAM) Lock-On (IR & Radar interception)
    for (const m of this.serverMissiles) {
      if (m.kind !== 'SAM' || m.team === this.team) continue;
      _v1.set(m.pos.x, m.pos.y, m.pos.z).sub(this.playerPos);
      const dist = _v1.length();
      if (dist < 35 || dist > maxRadarRange) continue;
      _v1.divideScalar(dist);
      const dot = _fwd.dot(_v1);
      const prefBonus = m.id === this.preferredTargetId ? 115 : 0;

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

    if (this.unitType !== 'AA_VEHICLE') {
      for (const v of this.serverVehicles) {
        if (!v.alive || v.team === this.team) continue;
        _v1.set(v.pos.x, v.pos.y + 1.8, v.pos.z).sub(this.playerPos);
        const dist = _v1.length();
        if (dist > 3800 || dist < 40) continue;
        _v1.divideScalar(dist);
        const dot = _fwd.dot(_v1);
        if (dist <= 2600 && dot > 0.89) {
          const score = dot * 1000 - dist * 0.12;
          if (score > bestIrScore) {
            bestIrScore = score;
            bestIrId = v.id;
          }
        }
        if (dot > 0.88) {
          const gScore = dot * 1000 - dist * 0.08;
          if (gScore > bestGroundScore) {
            bestGroundScore = gScore;
            bestGroundId = v.id;
          }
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
      this.radarLockProgress = Math.min(1, this.radarLockProgress + dt * 0.85);
    } else if (bestRadarId) {
      this.radarLockedTargetId = bestRadarId;
      this.radarLockProgress = 0.12;
    } else {
      this.radarLockedTargetId = null;
      this.radarLockProgress = Math.max(0, this.radarLockProgress - dt * 1.8);
    }
  }

  private getCockpitEyeLocal(unitType: UnitType): { x: number; y: number; z: number } {
    switch (unitType) {
      case 'B52':
        return { x: 0, y: 1.25, z: -8.9 };
      case 'MIG31':
        return { x: 0, y: 1.16, z: -4.25 };
      case 'SU27':
        return { x: 0, y: 1.16, z: -3.55 };
      case 'A10':
        return { x: 0, y: 1.3, z: -3.15 };
      case 'FA18':
        return { x: 0, y: 1.04, z: -3.52 };
      case 'F15C':
        return { x: 0, y: 1.24, z: -4.62 };
      case 'RAFALE':
        return { x: 0, y: 1.0, z: -3.32 };
      case 'TYPHOON':
        return { x: 0, y: 1.02, z: -3.62 };
      case 'KF21':
        return { x: 0, y: 1.04, z: -3.72 };
      case 'F16':
      default:
        return { x: 0, y: 1.16, z: -3.15 };
    }
  }

  private updateGameplayCamera(dt: number): void {
    _fwd.set(0, 0, -1).applyQuaternion(this.playerQuat).normalize();
    _up.set(0, 1, 0).applyQuaternion(this.playerQuat).normalize();

    if (this.cameraMode === 'COCKPIT') {
      const eye = this.getCockpitEyeLocal(this.unitType);
      const headDrop = THREE.MathUtils.clamp((this.gLoad - 1) * 0.008, -0.02, 0.045);
      const headLateral = THREE.MathUtils.clamp(this.smoothRoll * 0.018, -0.025, 0.025);
      _v1
        .set(eye.x + headLateral, eye.y - headDrop, eye.z)
        .applyQuaternion(this.playerQuat)
        .add(this.playerPos);
      this.camera.position.copy(_v1);
      _camLookAt.copy(this.playerPos).addScaledVector(_fwd, 140);
      this.camera.up.copy(_up);
      this.camera.lookAt(_camLookAt);
      this.camera.near = 0.14;
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, this.afterburner ? 70 : 62, 1 - Math.exp(-5 * dt));
      this.camera.updateProjectionMatrix();
      return;
    }

    if (this.camera.near !== 0.4) {
      this.camera.near = 0.4;
      this.camera.updateProjectionMatrix();
    }

    const backDist =
      this.cameraMode === 'TACTICAL'
        ? this.unitType === 'B52'
          ? 46
          : 35
        : this.unitType === 'B52'
          ? 32
          : this.unitType === 'MIG31' || this.unitType === 'F15C'
            ? 24
            : 21;
    const upDist = this.cameraMode === 'TACTICAL' ? (this.unitType === 'B52' ? 12 : 9.5) : this.unitType === 'B52' ? 7.2 : 4.8;

    _camTargetPos
      .copy(this.playerPos)
      .addScaledVector(_fwd, -backDist)
      .addScaledVector(_up, upDist);

    const floorAtCam = Math.max(WATER_LEVEL, terrainHeightAt(_camTargetPos.x, _camTargetPos.z));
    if (_camTargetPos.y < floorAtCam + 3.5) {
      _camTargetPos.y = floorAtCam + 3.5;
    }

    if (!this.cameraInitialized) {
      this.camera.position.copy(_camTargetPos);
      this.cameraInitialized = true;
    } else {
      const camDamp = 1 - Math.exp(-9.5 * dt);
      this.camera.position.lerp(_camTargetPos, camDamp);
    }

    if (this.cameraShake > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake * 1.4;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 1.4;
    }

    _camLookAt.copy(this.playerPos).addScaledVector(_fwd, 32);
    this.camera.up.lerp(_up, 1 - Math.exp(-7 * dt)).normalize();
    this.camera.lookAt(_camLookAt);

    const targetFov = this.afterburner ? (this.unitType === 'MIG31' ? 76 : 72) : 62;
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
      _dummy.scale.setScalar(prj.kind === 'FLAK' ? 1.45 : 1.0);
      _dummy.updateMatrix();
      this.tracerPool.setMatrixAt(tCount++, _dummy.matrix);
    }
    this.tracerPool.count = tCount;
    this.tracerPool.instanceMatrix.needsUpdate = true;

    let mCount = 0;
    for (let i = 0; i < this.serverMissiles.length && mCount < 64; i++) {
      const m = this.serverMissiles[i];
      m.pos.x += m.vel.x * dt * 0.5;
      m.pos.y += m.vel.y * dt * 0.5;
      m.pos.z += m.vel.z * dt * 0.5;
      _dummy.position.set(m.pos.x, m.pos.y, m.pos.z);
      _dummy.quaternion.set(m.quat.x, m.quat.y, m.quat.z, m.quat.w);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      this.missilePool.setMatrixAt(mCount++, _dummy.matrix);
      if (Math.random() < 0.65) {
        this.spawnBurst(m.pos.x, m.pos.y, m.pos.z, 1, 0xe2e8f0, 8);
      }
    }
    this.missilePool.count = mCount;
    this.missilePool.instanceMatrix.needsUpdate = true;

    let bCount = 0;
    for (let i = 0; i < this.serverBombs.length && bCount < 32; i++) {
      const b = this.serverBombs[i];
      if (b.kind !== 'AGM-65' && b.kind !== 'AGM-86') {
        b.vel.y -= BOMB_GRAVITY * dt * 0.5;
      }
      b.pos.x += b.vel.x * dt * 0.5;
      b.pos.y += b.vel.y * dt * 0.5;
      b.pos.z += b.vel.z * dt * 0.5;
      _dummy.position.set(b.pos.x, b.pos.y, b.pos.z);
      _dummy.quaternion.set(b.quat.x, b.quat.y, b.quat.z, b.quat.w);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      this.bombPool.setMatrixAt(bCount++, _dummy.matrix);
    }
    this.bombPool.count = bCount;
    this.bombPool.instanceMatrix.needsUpdate = true;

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

    let pCount = 0;
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.pos.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(0.96);
      const t = p.life / p.maxLife;
      _dummy.position.copy(p.pos);
      _dummy.rotation.set(t * 2, t * 3, 0);
      _dummy.scale.setScalar(p.size * (0.4 + (1 - t) * 1.8));
      _dummy.updateMatrix();
      this.particlePool.setMatrixAt(pCount, _dummy.matrix);
      this.particlePool.setColorAt(pCount, p.color);
      pCount++;
      if (pCount >= 280) break;
    }
    this.particlePool.count = pCount;
    this.particlePool.instanceMatrix.needsUpdate = true;
    if (this.particlePool.instanceColor) this.particlePool.instanceColor.needsUpdate = true;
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

    const floorH = Math.max(WATER_LEVEL, terrainHeightAt(this.playerPos.x, this.playerPos.z));
    const aglMeters = Math.max(0, Math.round(this.playerPos.y - floorH));
    const stealthLowAlt = this.unitType !== 'AA_VEHICLE' && this.alive && !this.onGround && aglMeters <= LOW_ALT_STEALTH_AGL;

    const targets: TargetIndicator[] = [];
    const radarBlips: RadarBlip[] = [];
    const cosH = Math.cos(refYawRad);
    const sinH = Math.sin(refYawRad);
    const radarRange = getAircraftFlightSpecs(this.unitType).radarRange;
    let lockedCallsign: string | null = null;

    // Add all 4 Runways onto tactical radar scope
    for (const rw of RUNWAYS) {
      const rx = rw.x - this.playerPos.x;
      const rz = rw.z - this.playerPos.z;
      const localX = rx * cosH - rz * sinH;
      const localZ = rx * sinH + rz * cosH;
      const clampedDist = Math.min(1, Math.hypot(localX, localZ) / radarRange);
      const angle = Math.atan2(localX, -localZ);
      radarBlips.push({
        id: rw.id,
        team: rw.team,
        kind: 'RUNWAY',
        dx: Math.sin(angle) * clampedDist,
        dz: -Math.cos(angle) * clampedDist,
        isLocked: false,
      });
    }

    const pushTarget = (
      id: string,
      callsign: string,
      team: TeamId,
      kind: 'JET' | 'AA' | 'SAM',
      unitType: UnitType,
      pos: { x: number; y: number; z: number },
      vel: { x: number; y: number; z: number },
      hp: number,
      targetStealthLowAlt: boolean,
    ) => {
      _v1.set(pos.x, pos.y, pos.z);
      const dist = _v1.distanceTo(this.playerPos);

      // Enemy aircraft flying extremely low (<= 65m AGL) are UNDETECTED by radar beyond close visual range (950m)
      const hiddenFromRadar = team !== this.team && kind === 'JET' && targetStealthLowAlt;

      if (!hiddenFromRadar) {
        const rx = pos.x - this.playerPos.x;
        const rz = pos.z - this.playerPos.z;
        const localX = rx * cosH - rz * sinH;
        const localZ = rx * sinH + rz * cosH;
        const clampedDist = Math.min(1, Math.hypot(localX, localZ) / radarRange);
        const angle = Math.atan2(localX, -localZ);

        radarBlips.push({
          id,
          team,
          kind,
          dx: Math.sin(angle) * clampedDist,
          dz: -Math.cos(angle) * clampedDist,
          isLocked: id === this.lockedTargetId || id === this.radarLockedTargetId,
        });
      }

      if (team === this.team) return;
      // Undetected stealth targets also hide long-range HUD diamonds beyond 950m
      if (hiddenFromRadar && dist > 950) return;

      if (id === this.lockedTargetId || id === this.radarLockedTargetId) lockedCallsign = callsign;

      _proj.copy(_v1).project(this.camera);
      const inFront = _proj.z < 1;
      const sx = (_proj.x * 0.5 + 0.5) * w;
      const sy = (-_proj.y * 0.5 + 0.5) * h;
      const onScreen = inFront && sx >= 20 && sx <= w - 20 && sy >= 20 && sy <= h - 20;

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

      targets.push({
        id,
        callsign,
        team,
        kind,
        unitType,
        x: THREE.MathUtils.clamp(inFront ? sx : w - sx, 36, w - 36),
        y: THREE.MathUtils.clamp(inFront ? sy : h - 36, 36, h - 36),
        onScreen,
        distance: Math.round(dist),
        hp,
        stealthLowAlt: targetStealthLowAlt,
        isLocked: id === this.lockedTargetId || id === this.radarLockedTargetId,
        lockProgress: id === this.lockedTargetId ? this.lockProgress : 0,
        radarLockProgress: id === this.radarLockedTargetId ? this.radarLockProgress : 0,
        leadX,
        leadY,
        leadVisible,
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

    // RWR (Radar Warning Receiver) Threat Bearings
    const rwrThreats: RwrThreat[] = [];
    for (const m of this.serverMissiles) {
      if (m.targetId !== this.playerId || m.team === this.team) continue;
      const rx = m.pos.x - this.playerPos.x;
      const rz = m.pos.z - this.playerPos.z;
      const localX = rx * cosH - rz * sinH;
      const localZ = rx * sinH + rz * cosH;
      const relAngleDeg = THREE.MathUtils.radToDeg(Math.atan2(localX, -localZ));
      rwrThreats.push({
        id: m.id,
        relAngleDeg,
        seeker: m.seeker,
        incoming: true,
      });
    }
    if (this.missileWarningTimer > 0 && this.activeWarningPos && rwrThreats.length === 0) {
      const rx = this.activeWarningPos.x - this.playerPos.x;
      const rz = this.activeWarningPos.z - this.playerPos.z;
      const localX = rx * cosH - rz * sinH;
      const localZ = rx * sinH + rz * cosH;
      rwrThreats.push({
        id: 'warn-lock',
        relAngleDeg: THREE.MathUtils.radToDeg(Math.atan2(localX, -localZ)),
        seeker: this.incomingSeeker,
        incoming: true,
      });
    }

    // Enemy Airbase Objective Marker
    const enemyBasePos = this.team === 'BLUE' ? RED_BASE_POS : BLUE_BASE_POS;
    const enemyBaseHp = this.team === 'BLUE' ? this.redBaseHp : this.blueBaseHp;
    const bRx = enemyBasePos.x + 18 - this.playerPos.x;
    const bRz = enemyBasePos.z - this.playerPos.z;
    const bLocalX = bRx * cosH - bRz * sinH;
    const bLocalZ = bRx * sinH + bRz * cosH;
    const bClamped = Math.min(1, Math.hypot(bLocalX, bLocalZ) / radarRange);
    const bAngle = Math.atan2(bLocalX, -bLocalZ);
    _v1.set(enemyBasePos.x + 18, enemyBasePos.y + 16, enemyBasePos.z);
    const bDist = Math.round(_v1.distanceTo(this.playerPos));
    _proj.copy(_v1).project(this.camera);
    const bInFront = _proj.z < 1;
    const bSx = (_proj.x * 0.5 + 0.5) * w;
    const bSy = (-_proj.y * 0.5 + 0.5) * h;

    const enemyBase: EnemyBaseMarker | null =
      this.phase === 'PLAYING'
        ? {
            x: THREE.MathUtils.clamp(bInFront ? bSx : w - bSx, 42, w - 42),
            y: THREE.MathUtils.clamp(bInFront ? bSy : h - 42, 42, h - 42),
            onScreen: bInFront && bSx >= 20 && bSx <= w - 20 && bSy >= 20 && bSy <= h - 20,
            distance: bDist,
            hp: enemyBaseHp,
            maxHp: this.maxBaseHp,
            radarDx: Math.sin(bAngle) * bClamped,
            radarDz: -Math.cos(bAngle) * bClamped,
          }
        : null;

    // Flight Path Vector (War Thunder HUD prograde circle)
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
    const activePreset = getLoadoutPreset(this.unitType, this.loadoutId);
    let ccip: CcipMarker | null = null;
    let bombFallLine: BombFallLine | null = null;
    this.bombImpactGroup.visible = false;

    if (this.phase === 'PLAYING' && this.maxBombs > 0 && this.alive && !this.onGround && this.bombs > 0) {
      let cx = this.playerPos.x;
      let cy = this.playerPos.y - 1.6;
      let cz = this.playerPos.z;
      let hitPointFound = false;
      let tof = 0;
      const isGuided =
        activePreset.bombKind === 'AGM-65' ||
        activePreset.bombKind === 'AGM-86' ||
        activePreset.bombKind === 'TAURUS';

      if (isGuided) {
        const lockedVeh = this.groundTargetId
          ? this.serverVehicles.find((v) => v.id === this.groundTargetId && v.alive && v.team !== this.team)
          : undefined;
        if (lockedVeh) {
          cx = lockedVeh.pos.x;
          cy = lockedVeh.pos.y + 1.5;
          cz = lockedVeh.pos.z;
          const distToVeh = Math.hypot(cx - this.playerPos.x, cy - this.playerPos.y, cz - this.playerPos.z);
          tof = distToVeh / 330;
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
            const gY = Math.max(WATER_LEVEL, terrainHeightAt(cx, cz));
            const distBase = Math.hypot(cx - (enemyBasePos.x + 15), cz - enemyBasePos.z);
            if (cy <= gY + 1.6 || (distBase < 96 && cy <= enemyBasePos.y + 20)) {
              cy = Math.max(gY + 1, cy);
              hitPointFound = true;
              break;
            }
          }
          if (!hitPointFound) {
            // Level flight preview out toward enemy base range
            const gY = Math.max(WATER_LEVEL, terrainHeightAt(cx, cz));
            cy = gY + 1;
            hitPointFound = true;
          }
        }
      } else {
        let vx = this.playerVel.x;
        let vy = this.playerVel.y - 6;
        let vz = this.playerVel.z;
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
          const gY = Math.max(WATER_LEVEL, terrainHeightAt(cx, cz));
          const distBase = Math.hypot(cx - (enemyBasePos.x + 15), cz - enemyBasePos.z);
          if (cy <= gY + 1.6 || (distBase < 96 && cy <= enemyBasePos.y + 20)) {
            cy = Math.max(gY + 1, cy);
            hitPointFound = true;
            break;
          }
        }
      }

      if (hitPointFound) {
        const safe = isGuided || tof >= 0.42;
        const distEnemyBase = Math.hypot(cx - (enemyBasePos.x + 15), cz - enemyBasePos.z);
        const hitsEnemyRw = RUNWAYS.some(
          (rw) =>
            rw.team !== this.team &&
            Math.abs(cx - rw.x) <= rw.halfWidth + 80 &&
            Math.abs(cz - rw.z) <= rw.halfLen + 80,
        );
        const hitsEnemyVeh = this.serverVehicles.some(
          (v) => v.alive && v.team !== this.team && Math.hypot(v.pos.x - cx, v.pos.y - cy, v.pos.z - cz) <= 85,
        );
        const onTarget = distEnemyBase <= 160 || hitsEnemyRw || hitsEnemyVeh;
        const impactGroundY = Math.max(WATER_LEVEL, terrainHeightAt(cx, cz));
        const impactDist = Math.round(Math.hypot(cx - this.playerPos.x, cy - this.playerPos.y, cz - this.playerPos.z));

        // Update 3D terrain-projected impact ring & beacon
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

    // Dynamic Launch Zone (DLZ) for active or preferred enemy jet target
    const specs = getAircraftFlightSpecs(this.unitType);
    const dlzTargetId = this.radarLockedTargetId || this.lockedTargetId || this.preferredTargetId;
    let dlz: DlzInfo | null = null;
    if (this.phase === 'PLAYING' && this.unitType !== 'AA_VEHICLE' && dlzTargetId) {
      const tPlayer = this.serverPlayers.find((p) => p.id === dlzTargetId && p.alive && p.team !== this.team);
      if (tPlayer && !(tPlayer.stealthLowAlt && Math.hypot(tPlayer.pos.x - this.playerPos.x, tPlayer.pos.y - this.playerPos.y, tPlayer.pos.z - this.playerPos.z) > 950)) {
        const dx = tPlayer.pos.x - this.playerPos.x;
        const dy = tPlayer.pos.y - this.playerPos.y;
        const dz = tPlayer.pos.z - this.playerPos.z;
        const range = Math.max(1, Math.hypot(dx, dy, dz));
        const losX = dx / range;
        const losY = dy / range;
        const losZ = dz / range;
        const relVx = tPlayer.vel.x - this.playerVel.x;
        const relVy = tPlayer.vel.y - this.playerVel.y;
        const relVz = tPlayer.vel.z - this.playerVel.z;
        const vcMps = -(relVx * losX + relVy * losY + relVz * losZ);
        const closureKt = Math.round(vcMps * 1.94384);

        const tSpd = Math.hypot(tPlayer.vel.x, tPlayer.vel.y, tPlayer.vel.z);
        const aspectDot =
          tSpd > 8
            ? (tPlayer.vel.x * -losX + tPlayer.vel.y * -losY + tPlayer.vel.z * -losZ) / tSpd
            : 0;
        const aspect: 'HOT' | 'FLANK' | 'COLD' = aspectDot > 0.52 ? 'HOT' : aspectDot < -0.45 ? 'COLD' : 'FLANK';

        const usingRadar = Boolean(this.radarLockedTargetId === tPlayer.id && activePreset.radarMissileKind);
        const baseRMax =
          usingRadar && (activePreset.radarMissileKind === 'R-33' || activePreset.radarMissileKind === 'METEOR')
            ? 5600
            : usingRadar
              ? 4400
              : 2550;
        const aspectMult = aspect === 'HOT' ? 1.15 : aspect === 'COLD' ? 0.72 : 0.94;
        const rMax = Math.round(baseRMax * aspectMult);
        const rNe = Math.round(rMax * 0.58);
        const rMin = usingRadar ? 420 : 280;
        dlz = {
          rMax,
          rNe,
          rMin,
          range: Math.round(range),
          closureKt,
          aspect,
          inRange: range >= rMin && range <= rMax,
        };
      }
    }

    // Friendly Runway ILS Approach Cue (when gear down, low fuel, or low HP)
    let friendlyRunway: FriendlyRunwayMarker | null = null;
    const fuelPct = Math.round((this.fuel / Math.max(1, this.maxFuel)) * 100);
    if (
      this.phase === 'PLAYING' &&
      this.unitType !== 'AA_VEHICLE' &&
      this.alive &&
      !this.onGround &&
      (this.manualGearDown || fuelPct <= 30 || this.hp <= this.maxHp * 0.45)
    ) {
      let bestRw = RUNWAYS.find((r) => r.team === this.team && r.isMain) || RUNWAYS[0];
      let bestRwDist = Infinity;
      for (const rw of RUNWAYS) {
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
      friendlyRunway = {
        x: THREE.MathUtils.clamp(inFront ? rx : w - rx, 44, w - 44),
        y: THREE.MathUtils.clamp(inFront ? ry : h - 44, 44, h - 44),
        onScreen: inFront && rx >= 20 && rx <= w - 20 && ry >= 20 && ry <= h - 20,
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
              (this.unitType === 'A10' ||
                this.unitType === 'B52' ||
                (pitchDeg < -4 && !this.lockedTargetId && !this.radarLockedTargetId))
            ? 'AG'
            : 'AA';

    this.onHudUpdate({
      phase: this.phase,
      cameraMode: this.cameraMode,
      gameMode: this.gameMode,
      botAssignmentMode: this.botAssignmentMode,
      scoreLimit: this.scoreLimit,
      masterMode,
      unitType: this.unitType,
      loadoutId: activePreset.id,
      irMissileKind: activePreset.irMissileKind,
      radarMissileKind: activePreset.radarMissileKind,
      bombKind: activePreset.bombKind,
      onGround: this.onGround,
      gearDown: this.manualGearDown || this.gearAmount > 0.25,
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
      hp: this.hp,
      maxHp: this.maxHp,
      speedKnots: Math.round(this.speed * 1.94384),
      speedKmh: Math.round(this.speed * 3.6),
      speedMph: Math.round(Math.abs(this.speed) * 2.23694),
      mach: Number((this.speed / 160).toFixed(2)),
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
      missileWarning: this.missileWarningTimer > 0,
      incomingSeeker: this.incomingSeeker,
      terrainWarning: this.unitType !== 'AA_VEHICLE' && this.alive && !this.onGround && aglMeters < 70,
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
      rwrThreats,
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
    if (this.localRig) this.localRig.dispose();
    if (this.localA10Rig) this.localA10Rig.dispose();
    if (this.localSu27Rig) this.localSu27Rig.dispose();
    if (this.localMig31Rig) this.localMig31Rig.dispose();
    if (this.localB52Rig) this.localB52Rig.dispose();
    if (this.localFa18Rig) this.localFa18Rig.dispose();
    if (this.localF15cRig) this.localF15cRig.dispose();
    if (this.localRafaleRig) this.localRafaleRig.dispose();
    if (this.localTyphoonRig) this.localTyphoonRig.dispose();
    if (this.localKf21Rig) this.localKf21Rig.dispose();
    if (this.cockpitInterior) this.cockpitInterior.dispose();
    if (this.localAaRig) this.localAaRig.dispose();
    if (this.showcaseRig) this.showcaseRig.dispose();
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
    this.flarePool.geometry.dispose();
    (this.flarePool.material as THREE.Material).dispose();
    this.chaffPool.geometry.dispose();
    (this.chaffPool.material as THREE.Material).dispose();
    this.particlePool.geometry.dispose();
    (this.particlePool.material as THREE.Material).dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
