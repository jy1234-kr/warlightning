import type {
  AiDifficulty,
  AircraftPartName,
  BombKind,
  BotAssignmentMode,
  CampaignTheaterState,
  ClientMessage,
  GameMode,
  KillFeedItem,
  LoadoutId,
  MapId,
  MissileKind,
  MissileSeekerKind,
  ProjectileKind,
  Quat,
  RoomStatePayload,
  ServerMessage,
  TeamId,
  TimeOfDay,
  UnitType,
  Vec3,
  WeatherMode,
  WingmanOrder,
  AircraftModConfig,
} from '../shared/protocol';

export interface MultiplayerCallbacks {
  onWelcome: (
    playerId: string,
    roomId: string,
    mode: GameMode,
    mapId: MapId,
    team: TeamId,
    unitType: UnitType,
    loadoutId: LoadoutId,
    state: RoomStatePayload,
    killFeed: KillFeedItem[],
    shootdownLog: KillFeedItem[],
  ) => void;
  onState: (state: RoomStatePayload) => void;
  onHit: (msg: Extract<ServerMessage, { type: 'hit' }>) => void;
  onExplosion: (msg: Extract<ServerMessage, { type: 'explosion' }>) => void;
  onFlakBurst: (msg: Extract<ServerMessage, { type: 'flak_burst' }>) => void;
  onKill: (event: KillFeedItem) => void;
  onMatchOver: (msg: Extract<ServerMessage, { type: 'match_over' }>) => void;
  onLockWarning: (msg: Extract<ServerMessage, { type: 'lock_warning' }>) => void;
  onStatusChange: (status: 'connecting' | 'connected' | 'disconnected', pingMs: number) => void;
}

export interface JoinRoomConfig {
  roomId: string;
  callsign: string;
  mode?: GameMode;
  mapId?: MapId;
  team?: TeamId;
  unitType?: UnitType;
  loadoutId?: LoadoutId;
  runwayIndex?: number;
  fillBots: boolean;
  botAssignmentMode?: BotAssignmentMode;
  botUnitsBlue?: UnitType[];
  botUnitsRed?: UnitType[];
  customMod?: AircraftModConfig;
  aiDifficulty?: AiDifficulty;
  weather?: WeatherMode;
  timeOfDay?: TimeOfDay;
  campaignTheater?: CampaignTheaterState;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private callbacks: MultiplayerCallbacks;
  private joinConfig: JoinRoomConfig | null = null;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private intentionallyClosed = false;
  private pingMs = 0;

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
  }

  public connect(config: JoinRoomConfig): void {
    this.joinConfig = config;
    this.intentionallyClosed = false;
    this.openSocket();
  }

  private openSocket(): void {
    this.cleanupTimers();
    if (this.ws) {
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onclose = null;
      this.ws.onerror = null;
      if (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) {
        this.ws.close();
      }
      this.ws = null;
    }

    this.callbacks.onStatusChange('connecting', this.pingMs);
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const roomQuery = this.joinConfig?.roomId
      ? `?room=${encodeURIComponent(this.joinConfig.roomId.trim().toUpperCase())}`
      : '';
    const url = `${proto}//${window.location.host}/ws${roomQuery}`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      if (this.joinConfig) {
        this.send({
          type: 'join',
          roomId: this.joinConfig.roomId,
          callsign: this.joinConfig.callsign,
          mode: this.joinConfig.mode,
          mapId: this.joinConfig.mapId,
          team: this.joinConfig.team,
          unitType: this.joinConfig.unitType,
          loadoutId: this.joinConfig.loadoutId,
          runwayIndex: this.joinConfig.runwayIndex,
          fillBots: this.joinConfig.fillBots,
          botAssignmentMode: this.joinConfig.botAssignmentMode,
          botUnitsBlue: this.joinConfig.botUnitsBlue,
          botUnitsRed: this.joinConfig.botUnitsRed,
          customMod: this.joinConfig.customMod,
          aiDifficulty: this.joinConfig.aiDifficulty,
          weather: this.joinConfig.weather,
          timeOfDay: this.joinConfig.timeOfDay,
          campaignTheater: this.joinConfig.campaignTheater,
        });
      }
      this.callbacks.onStatusChange('connected', this.pingMs);
      this.pingTimer = window.setInterval(() => {
        if (this.ws?.readyState === WebSocket.OPEN) {
          this.send({ type: 'ping', t: Date.now() });
        }
      }, 3000);
    };

    ws.onmessage = (ev) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }

      switch (msg.type) {
        case 'welcome':
          this.callbacks.onWelcome(
            msg.playerId,
            msg.roomId,
            msg.mode,
            msg.mapId,
            msg.team,
            msg.unitType,
            msg.loadoutId,
            msg.state,
            msg.killFeed,
            msg.shootdownLog || [],
          );
          break;
        case 'state':
          this.callbacks.onState(msg.state);
          break;
        case 'hit':
          this.callbacks.onHit(msg);
          break;
        case 'explosion':
          this.callbacks.onExplosion(msg);
          break;
        case 'flak_burst':
          this.callbacks.onFlakBurst(msg);
          break;
        case 'kill':
          this.callbacks.onKill(msg.event);
          break;
        case 'match_over':
          this.callbacks.onMatchOver(msg);
          break;
        case 'lock_warning':
          this.callbacks.onLockWarning(msg);
          break;
        case 'pong':
          this.pingMs = Math.max(1, Date.now() - msg.t);
          this.callbacks.onStatusChange('connected', this.pingMs);
          break;
      }
    };

    ws.onclose = () => {
      this.cleanupTimers();
      this.callbacks.onStatusChange('disconnected', this.pingMs);
      if (!this.intentionallyClosed && this.joinConfig) {
        this.reconnectTimer = window.setTimeout(() => this.openSocket(), 1600);
      }
    };

    ws.onerror = () => {
      ws.close();
    };
  }

  public sendSwitchUnit(
    unitType: UnitType,
    runwayIndex?: number,
    loadoutId?: LoadoutId,
    customMod?: AircraftModConfig,
  ): void {
    if (this.joinConfig) {
      this.joinConfig.unitType = unitType;
      if (loadoutId !== undefined) this.joinConfig.loadoutId = loadoutId;
      if (runwayIndex !== undefined) this.joinConfig.runwayIndex = runwayIndex;
      if (customMod !== undefined) this.joinConfig.customMod = customMod;
    }
    this.send({ type: 'switch_unit', unitType, loadoutId, runwayIndex, customMod });
  }

  public sendUpdateBotConfig(
    botAssignmentMode: BotAssignmentMode,
    botUnitsBlue?: UnitType[],
    botUnitsRed?: UnitType[],
    fillBots?: boolean,
    aiDifficulty?: AiDifficulty,
  ): void {
    if (this.joinConfig) {
      this.joinConfig.botAssignmentMode = botAssignmentMode;
      if (botUnitsBlue) this.joinConfig.botUnitsBlue = botUnitsBlue;
      if (botUnitsRed) this.joinConfig.botUnitsRed = botUnitsRed;
      if (fillBots !== undefined) this.joinConfig.fillBots = fillBots;
      if (aiDifficulty !== undefined) this.joinConfig.aiDifficulty = aiDifficulty;
    }
    this.send({
      type: 'update_bot_config',
      fillBots,
      botAssignmentMode,
      botUnitsBlue,
      botUnitsRed,
      aiDifficulty,
    });
  }

  public sendFlightUpdate(payload: {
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
  }): void {
    this.send({ type: 'flight_update', ...payload });
  }

  public sendWingmanCommand(order: WingmanOrder, targetId?: string | null): void {
    this.send({ type: 'wingman_command', order, targetId });
  }

  public sendToggleEw(ecmActive?: boolean, radarEmitting?: boolean): void {
    this.send({ type: 'toggle_ew', ecmActive, radarEmitting });
  }

  public sendSetEnvironment(payload: {
    weather?: WeatherMode;
    timeOfDay?: TimeOfDay;
    aiDifficulty?: AiDifficulty;
  }): void {
    this.send({ type: 'set_environment', ...payload });
  }

  public sendStructuralDamage(
    part: AircraftPartName,
    damage: number,
    reason: 'OVER_G' | 'HARD_LANDING',
  ): void {
    this.send({ type: 'structural_damage', part, damage, reason });
  }

  public sendAaUpdate(payload: {
    pos: Vec3;
    heading: number;
    turretYaw: number;
    turretPitch: number;
    speed: number;
  }): void {
    this.send({ type: 'aa_update', ...payload });
  }

  public sendFireCannon(
    muzzlePos: Vec3,
    dir: Vec3,
    kind: Exclude<ProjectileKind, 'FLAK'> = 'CANNON',
  ): void {
    this.send({ type: 'fire_cannon', kind, muzzlePos, dir });
  }

  public sendFireFlak(muzzlePos: Vec3, dir: Vec3): void {
    this.send({ type: 'fire_flak', muzzlePos, dir });
  }

  public sendFireMissile(
    kind: MissileKind,
    seeker: MissileSeekerKind,
    launchPos: Vec3,
    quat: Quat,
    vel: Vec3,
    targetId: string | null,
  ): void {
    this.send({ type: 'fire_missile', kind, seeker, launchPos, quat, vel, targetId });
  }

  public sendFireBomb(
    kind: BombKind,
    pos: Vec3,
    vel: Vec3,
    quat: Quat,
    targetId?: string | null,
  ): void {
    this.send({ type: 'fire_bomb', kind, pos, vel, quat, targetId });
  }

  public sendDeployFlare(pos: Vec3, vel: Vec3): void {
    this.send({ type: 'deploy_flare', pos, vel });
  }

  public sendDeployChaff(pos: Vec3, vel: Vec3): void {
    this.send({ type: 'deploy_chaff', pos, vel });
  }

  public sendTerrainCrash(): void {
    this.send({ type: 'terrain_crash' });
  }

  public sendRestartMatch(): void {
    this.send({ type: 'restart_match' });
  }

  private send(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  private cleanupTimers(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer !== null) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  public disconnect(): void {
    this.intentionallyClosed = true;
    this.joinConfig = null;
    this.cleanupTimers();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
