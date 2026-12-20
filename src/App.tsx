import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Check,
  Play,
  RotateCcw,
  Users,
  Plane,
  Shield,
  Bomb,
  Trophy,
  MapPin,
  Shuffle,
  Sliders,
  Radar,
  Globe,
  Coins,
  Smartphone,
} from 'lucide-react';
import {
  AerialCombatEngine,
  type HudTelemetry,
  type TouchAction,
  type TouchInputState,
} from './game/engine';
import { HudOverlay } from './components/HudOverlay';
import { MobileControls } from './components/MobileControls';
import { TacticalMapModal } from './components/TacticalMapModal';
import { AircraftModdingModal } from './components/AircraftModdingModal';
import {
  AIRCRAFT_LOADOUTS,
  ALL_AIRCRAFT_CLASSES,
  ALL_GAME_MODES,
  ALL_MAP_IDS,
  FLYABLE_AIRCRAFT,
  MAX_BASE_HP,
  getAircraftClassMeta,
  getAircraftFlightSpecs,
  getGameModeMeta,
  getLoadoutPreset,
  getMapRunways,
  getMapSpec,
  getTacticalRoleLabelKo,
  getUnitNameKo,
  getUnitShortKo,
  getWeaponNameKo,
  getWeaponShortKo,
  getPilotCredits,
  isModActiveForUnit,
  loadSavedMod,
  type AiDifficulty,
  type AircraftClassId,
  type AircraftModConfig,
  type BotAssignmentMode,
  type CampaignTheaterState,
  type GameMode,
  type LoadoutId,
  type MapId,
  type RoomSummary,
  type TeamId,
  type TimeOfDay,
  type UnitType,
  type WeatherMode,
} from './shared/protocol';
import { createFullPartHealth } from './shared/damageModel';

const CAMPAIGN_STORAGE_KEY = 'falcon_strike_campaign_v1';

const DEFAULT_CAMPAIGN_THEATER: CampaignTheaterState = {
  sortiesPlayed: 0,
  wins: 0,
  winStreak: 0,
  airSuperiorityBonus: 0,
  logisticsBonus: 0,
  radarSuppression: 0,
  lastOutcome: null,
};

function loadCampaignTheater(): CampaignTheaterState {
  try {
    const raw = window.localStorage.getItem(CAMPAIGN_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CAMPAIGN_THEATER };
    const parsed = JSON.parse(raw) as Partial<CampaignTheaterState>;
    return {
      sortiesPlayed: Math.max(0, Math.round(Number(parsed.sortiesPlayed) || 0)),
      wins: Math.max(0, Math.round(Number(parsed.wins) || 0)),
      winStreak: Math.max(0, Math.round(Number(parsed.winStreak) || 0)),
      airSuperiorityBonus: Math.max(0, Math.min(0.25, Number(parsed.airSuperiorityBonus) || 0)),
      logisticsBonus: Math.max(0, Math.min(0.25, Number(parsed.logisticsBonus) || 0)),
      radarSuppression: Math.max(0, Math.min(0.25, Number(parsed.radarSuppression) || 0)),
      lastOutcome: parsed.lastOutcome === 'WIN' || parsed.lastOutcome === 'LOSS' ? parsed.lastOutcome : null,
    };
  } catch {
    return { ...DEFAULT_CAMPAIGN_THEATER };
  }
}

function saveCampaignTheater(state: CampaignTheaterState): void {
  try {
    window.localStorage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

const INITIAL_HUD: HudTelemetry = {
  phase: 'TITLE',
  cameraMode: 'CHASE',
  gameMode: 'TOTAL_WAR',
  mapId: 'ISLAND',
  botAssignmentMode: 'RANDOM',
  scoreLimit: 75,
  masterMode: 'NAV',
  unitType: 'F16',
  loadoutId: 'F16_CAP',
  cannonWeapon: 'CANNON',
  irMissileKind: 'AIM-9X',
  radarMissileKind: 'AIM-120',
  bombKind: null,
  onGround: true,
  gearDown: true,
  vtolCapable: false,
  vtolHover: false,
  wingSweep: 0,
  awacsLinked: false,
  carrierArrested: false,
  stallWarning: false,
  takeoffBlocked: false,
  mapOpen: false,
  stealthLowAlt: true,
  invertPitch: false,
  aaZoom: false,
  pointerLocked: false,
  connectionStatus: 'disconnected',
  pingMs: 0,
  roomId: 'ALPHA-1',
  playerId: '',
  callsign: 'FALCON-1',
  team: 'BLUE',
  alive: true,
  respawnTimer: 0,
  killCamActive: false,
  killerCallsign: null,
  killerUnitType: null,
  killerWeapon: null,
  hp: 102,
  maxHp: 102,
  speedKnots: 0,
  speedKmh: 0,
  speedMph: 0,
  mach: 0,
  altitudeMeters: 14,
  aglMeters: 0,
  vsiMps: 0,
  aoaDeg: 0,
  headingDeg: 0,
  pitchDeg: 0,
  rollDeg: 0,
  turretAzimuthDeg: 0,
  turretElevationDeg: 14,
  gLoad: 1.0,
  peakG: 1.0,
  maxPosG: 9.0,
  maxNegG: -3.0,
  fuelPct: 100,
  fuelKg: 3200,
  maxFuelKg: 3200,
  bingoFuel: false,
  engineFlameout: false,
  refueling: false,
  throttle: 0,
  afterburner: false,
  cannonHeat: 0,
  cannonOverheated: false,
  missiles: 4,
  maxMissiles: 4,
  radarMissiles: 2,
  maxRadarMissiles: 2,
  bombs: 0,
  maxBombs: 0,
  flares: 10,
  maxFlares: 10,
  chaff: 10,
  maxChaff: 10,
  kills: 0,
  deaths: 0,
  score: 0,
  blueScore: 0,
  redScore: 0,
  blueBaseHp: MAX_BASE_HP,
  redBaseHp: MAX_BASE_HP,
  maxBaseHp: MAX_BASE_HP,
  runways: [],
  facilities: [],
  sectors: [],
  warStatus: {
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
  },
  matchWinner: null,
  matchWinnerCallsign: null,
  matchWinReason: null,
  lockedTargetId: null,
  lockedTargetCallsign: null,
  lockProgress: 0,
  radarLockedTargetId: null,
  radarLockProgress: 0,
  selectedTargetId: null,
  groundTargetId: null,
  dlz: null,
  missileWarning: false,
  rwrWarningKind: 'LAUNCH',
  incomingSeeker: 'IR',
  terrainWarning: false,
  hitFlash: 0,
  combatBanner: null,
  flightPath: null,
  enemyBase: null,
  friendlyRunway: null,
  ccip: null,
  bombFallLine: null,
  targets: [],
  radarBlips: [],
  radarMode: 'TWS',
  radarDisplayMode: 'BSCOPE',
  radarRangeMeters: 8000,
  radarSweepDeg: 0,
  radarJammed: false,
  radarScanHalfDeg: 50,
  mouseAimX: 0,
  mouseAimY: 0,
  mouseAimActive: false,
  pilotCredits: getPilotCredits(),
  sessionCreditsEarned: 0,
  rwrThreats: [],
  tacticalRoleKo: '경량 전투기',
  parts: createFullPartHealth(),
  gStamina: 100,
  engineTemp: 420,
  iasSpeedKnots: 0,
  iasSpeedKmh: 0,
  stalled: false,
  fuelLeaking: false,
  fuelJettison: false,
  ecmActive: false,
  radarEmitting: true,
  flapsLevel: 0,
  airbrake: false,
  wingmanOrder: 'FOLLOW',
  wingmanCount: 0,
  aiDifficulty: 'VETERAN',
  weather: 'CLEAR',
  timeOfDay: 'DAY',
  survivalWave: 0,
  survivalEnemiesLeft: 0,
  playerPos: { x: 0, y: 13.56, z: 6800 },
  players: [],
  vehicles: [],
  missilesList: [],
  killFeed: [],
  shootdownLog: [],
  muted: false,
};

type UnitCategoryTab = 'ALL' | AircraftClassId;

const ALL_UNITS: UnitType[] = [...FLYABLE_AIRCRAFT, 'AA_VEHICLE'];

const UNITS_BY_CLASS: Record<AircraftClassId, UnitType[]> = ALL_AIRCRAFT_CLASSES.reduce(
  (acc, cls) => {
    acc[cls] = ALL_UNITS.filter((u) => getAircraftFlightSpecs(u).aircraftClass === cls);
    return acc;
  },
  {} as Record<AircraftClassId, UnitType[]>,
);

const UNIT_TABS: Array<{ id: UnitCategoryTab; label: string }> = [
  { id: 'ALL', label: `전체 (${ALL_UNITS.length})` },
  ...ALL_AIRCRAFT_CLASSES.map((cls) => ({
    id: cls,
    label: `${getAircraftClassMeta(cls).shortKo} (${UNITS_BY_CLASS[cls].length})`,
  })),
];

function unitAccent(unitType: UnitType): string {
  const cls = getAircraftFlightSpecs(unitType).aircraftClass;
  switch (cls) {
    case 'INTERCEPTOR':
      return 'indigo';
    case 'AIR_SUPERIORITY':
      return 'cyan';
    case 'ATTACKER':
    case 'BOMBER':
      return 'amber';
    case 'SUPPORT':
    case 'GROUND_AA':
      return 'emerald';
    case 'MULTIROLE':
    default:
      return 'sky';
  }
}

function classHeaderTone(cls: AircraftClassId): string {
  switch (cls) {
    case 'AIR_SUPERIORITY':
      return 'text-cyan-300 border-cyan-500/40';
    case 'INTERCEPTOR':
      return 'text-indigo-300 border-indigo-500/40';
    case 'MULTIROLE':
      return 'text-sky-300 border-sky-500/40';
    case 'ATTACKER':
    case 'BOMBER':
      return 'text-amber-300 border-amber-500/40';
    case 'SUPPORT':
    case 'GROUND_AA':
    default:
      return 'text-emerald-300 border-emerald-500/40';
  }
}

function unitButtonClasses(active: boolean, accent: string): string {
  if (!active) {
    return 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200 hover:border-slate-500';
  }
  switch (accent) {
    case 'amber':
      return 'bg-amber-950/90 border-amber-400 text-amber-200 font-bold';
    case 'cyan':
      return 'bg-cyan-950/90 border-cyan-400 text-cyan-200 font-bold';
    case 'indigo':
      return 'bg-indigo-950/90 border-indigo-400 text-indigo-200 font-bold';
    case 'emerald':
      return 'bg-emerald-950/90 border-emerald-400 text-emerald-200 font-bold';
    case 'sky':
    default:
      return 'bg-sky-950/90 border-sky-400 text-sky-200 font-bold';
  }
}

function renderUnitIcon(unitType: UnitType) {
  const cls = getAircraftFlightSpecs(unitType).aircraftClass;
  if (cls === 'GROUND_AA') return <Shield className="w-3.5 h-3.5 mb-0.5" />;
  if (cls === 'ATTACKER' || cls === 'BOMBER') return <Bomb className="w-3.5 h-3.5 mb-0.5" />;
  if (cls === 'SUPPORT') return <Radar className="w-3.5 h-3.5 mb-0.5" />;
  return <Plane className="w-3.5 h-3.5 mb-0.5" />;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<AerialCombatEngine | null>(null);
  const [hud, setHud] = useState<HudTelemetry>(INITIAL_HUD);

  const [callsign, setCallsign] = useState('FALCON-1');
  const [roomId, setRoomId] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || 'ALPHA-1').toUpperCase();
  });
  const [modeChoice, setModeChoice] = useState<GameMode>('TOTAL_WAR');
  const [mapChoice, setMapChoice] = useState<MapId>('ISLAND');
  const [teamChoice, setTeamChoice] = useState<'AUTO' | TeamId>('AUTO');
  const [unitTab, setUnitTab] = useState<UnitCategoryTab>('ALL');
  const [unitChoice, setUnitChoice] = useState<UnitType>('F16');
  const [loadoutChoice, setLoadoutChoice] = useState<LoadoutId>('F16_CAP');
  const [runwayChoice, setRunwayChoice] = useState<number>(0);
  const [invertPitch, setInvertPitch] = useState(false);
  const [fillBots, setFillBots] = useState(true);
  const [botAssignmentMode, setBotAssignmentMode] = useState<BotAssignmentMode>('RANDOM');
  const [botUnitsBlue, setBotUnitsBlue] = useState<UnitType[]>(['F16', 'FA18E', 'F15C', 'E3']);
  const [botUnitsRed, setBotUnitsRed] = useState<UnitType[]>(['SU35S', 'MIG31', 'SU34', 'MIG29']);
  const [activeRooms, setActiveRooms] = useState<RoomSummary[]>([]);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [moddingOpen, setModdingOpen] = useState(false);
  const [modVersion, setModVersion] = useState(0);
  const [aiDifficulty, setAiDifficulty] = useState<AiDifficulty>('VETERAN');
  const [weather, setWeather] = useState<WeatherMode>('CLEAR');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('DAY');
  const [campaignTheater, setCampaignTheater] = useState<CampaignTheaterState>(() =>
    loadCampaignTheater(),
  );
  const matchRecordedRef = useRef(false);

  // Mobile / Touch Controls detection with manual toggle override
  const detectTouchDevice = () => {
    if (typeof window === 'undefined') return false;
    const coarse = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
    const hasTouch = (navigator.maxTouchPoints ?? 0) > 0;
    const narrow = window.innerWidth <= 960;
    return coarse || (hasTouch && narrow) || narrow;
  };
  const [touchOverride, setTouchOverride] = useState<boolean | null>(null);
  const [autoTouchDetected, setAutoTouchDetected] = useState<boolean>(() => detectTouchDevice());
  const touchControlsEnabled = touchOverride !== null ? touchOverride : autoTouchDetected;

  useEffect(() => {
    const onResize = () => setAutoTouchDetected(detectTouchDevice());
    const mq = window.matchMedia?.('(pointer: coarse)');
    window.addEventListener('resize', onResize);
    mq?.addEventListener?.('change', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      mq?.removeEventListener?.('change', onResize);
    };
  }, []);

  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new AerialCombatEngine(mountRef.current, (nextHud) => {
      setHud(nextHud);
    });
    engine.setTouchMode(touchControlsEnabled);
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setTouchMode(touchControlsEnabled);
  }, [touchControlsEnabled]);

  const handleTouchInput = useCallback((partial: Partial<TouchInputState>) => {
    engineRef.current?.setTouchInput(partial);
  }, []);

  const handleTouchAction = useCallback((action: TouchAction) => {
    engineRef.current?.triggerTouchAction(action);
  }, []);

  const handleAdjustAaTurret = useCallback((yawDeltaRad: number, pitchDeltaRad: number) => {
    engineRef.current?.adjustAaTurret(yawDeltaRad, pitchDeltaRad);
  }, []);

  const handleToggleTouchControls = useCallback(() => {
    setTouchOverride((prev) => {
      const current = prev !== null ? prev : autoTouchDetected;
      return !current;
    });
  }, [autoTouchDetected]);

  useEffect(() => {
    if (hud.phase === 'PLAYING' && hud.matchWinner !== null) {
      if (!matchRecordedRef.current) {
        matchRecordedRef.current = true;
        const won = hud.matchWinner === hud.team;
        setCampaignTheater((prev) => {
          const next: CampaignTheaterState = {
            sortiesPlayed: prev.sortiesPlayed + 1,
            wins: prev.wins + (won ? 1 : 0),
            winStreak: won ? prev.winStreak + 1 : 0,
            airSuperiorityBonus: Math.min(
              0.25,
              prev.airSuperiorityBonus +
                (won
                  ? hud.gameMode === 'AIR_SUPERIORITY' ||
                    hud.gameMode === 'TEAM_DEATHMATCH' ||
                    hud.gameMode === 'SURVIVAL'
                    ? 0.04
                    : 0.02
                  : 0),
            ),
            logisticsBonus: Math.min(
              0.25,
              prev.logisticsBonus +
                (won
                  ? hud.gameMode === 'STRATEGIC_BOMBING' ||
                    hud.gameMode === 'BOMBER_ESCORT' ||
                    hud.gameMode === 'TOTAL_WAR'
                    ? 0.04
                    : 0.02
                  : 0),
            ),
            radarSuppression: Math.min(
              0.25,
              prev.radarSuppression +
                (won
                  ? hud.gameMode === 'INTERCEPTION' ||
                    hud.gameMode === 'CARRIER_WARFARE' ||
                    hud.gameMode === 'SURVIVAL'
                    ? 0.04
                    : 0.02
                  : 0),
            ),
            lastOutcome: won ? 'WIN' : 'LOSS',
          };
          saveCampaignTheater(next);
          return next;
        });
      }
    } else {
      matchRecordedRef.current = false;
    }
  }, [hud.phase, hud.matchWinner, hud.team, hud.gameMode]);

  useEffect(() => {
    if (hud.phase !== 'TITLE') return;
    let cancelled = false;
    const fetchRooms = async () => {
      try {
        const res = await fetch('/api/rooms');
        if (!res.ok) return;
        const data = (await res.json()) as { rooms: RoomSummary[] };
        if (!cancelled) setActiveRooms(data.rooms || []);
      } catch {
        // Ignore transient network errors on lobby poll
      }
    };
    void fetchRooms();
    const timer = window.setInterval(fetchRooms, 4000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [hud.phase]);

  const handleSelectMode = (nextMode: GameMode) => {
    setModeChoice(nextMode);
    const meta = getGameModeMeta(nextMode);
    setMapChoice(meta.defaultMapId);
    setRunwayChoice(0);
    engineRef.current?.previewMap(meta.defaultMapId);
  };

  const handleSelectMap = (nextMap: MapId) => {
    setMapChoice(nextMap);
    setRunwayChoice(0);
    engineRef.current?.previewMap(nextMap);
  };

  const handleSelectUnit = (nextUnit: UnitType) => {
    setUnitChoice(nextUnit);
    const defaultPreset = AIRCRAFT_LOADOUTS[nextUnit][0];
    setLoadoutChoice(defaultPreset.id);
  };

  const handleLaunch = () => {
    const preset = getLoadoutPreset(unitChoice, loadoutChoice);
    const activeMod = isModActiveForUnit(unitChoice) ? loadSavedMod(unitChoice) : null;
    engineRef.current?.startSortie({
      roomId,
      callsign,
      mode: modeChoice,
      mapId: mapChoice,
      team: teamChoice === 'AUTO' ? undefined : teamChoice,
      unitType: unitChoice,
      loadoutId: preset.id,
      runwayIndex: runwayChoice,
      invertPitch,
      fillBots,
      botAssignmentMode,
      botUnitsBlue,
      botUnitsRed,
      customMod: activeMod,
      aiDifficulty,
      weather,
      timeOfDay,
      campaignTheater,
    });
  };

  useEffect(() => {
    if (hud.phase !== 'TITLE' || moddingOpen) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
        if (e.code === 'Enter') handleLaunch();
        return;
      }
      if (e.code === 'Enter') {
        e.preventDefault();
        handleLaunch();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleCopyInvite = () => {
    const url = `${window.location.origin}?room=${encodeURIComponent(hud.roomId || roomId)}`;
    void navigator.clipboard?.writeText(url);
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 1800);
  };

  const visibleClasses = useMemo<AircraftClassId[]>(
    () => (unitTab === 'ALL' ? ALL_AIRCRAFT_CLASSES : [unitTab]),
    [unitTab],
  );
  const selectedSpecs = getAircraftFlightSpecs(unitChoice);
  const selectedPresets = AIRCRAFT_LOADOUTS[unitChoice];
  const activeLoadout = getLoadoutPreset(unitChoice, loadoutChoice);
  const pausePresets = AIRCRAFT_LOADOUTS[hud.unitType];

  const previewTeam: TeamId = teamChoice === 'RED' ? 'RED' : 'BLUE';
  const titleRunways = useMemo(
    () => getMapRunways(mapChoice).filter((r) => r.team === previewTeam),
    [mapChoice, previewTeam],
  );

  const launchButtonLabel = () => {
    if (unitChoice === 'AA_VEHICLE') {
      return `자주대공포 배치 (${activeLoadout.labelKo})`;
    }
    const rwy = titleRunways[runwayChoice] || titleRunways[0];
    return `${getUnitNameKo(unitChoice)} 출격 (${rwy ? rwy.labelKo : '본기지 활주로'})`;
  };

  const titleKeyHints = () => {
    if (unitChoice === 'AA_VEHICLE') {
      return `WASD 주행 · 마우스 조준 · Space ${getWeaponShortKo('FLAK_35MM')} · F ${getWeaponShortKo('SAM')} · Shift 줌 · C 조준경`;
    }
    const parts = [
      'Shift 추력↑(유지) · Ctrl 추력↓(유지)',
      '마우스/WASD 기동',
      `Space ${getWeaponShortKo(activeLoadout.cannonWeapon)}`,
    ];
    if (activeLoadout.maxIrMissiles > 0) {
      parts.push(`${unitChoice === 'A10' && !activeLoadout.radarMissileKind ? 'R/F' : 'F'} ${getWeaponShortKo(activeLoadout.irMissileKind)}`);
    }
    if (activeLoadout.radarMissileKind) {
      parts.push(`R ${getWeaponShortKo(activeLoadout.radarMissileKind)}`);
    }
    if (activeLoadout.bombKind) {
      parts.push(`${activeLoadout.maxIrMissiles === 0 ? 'F/B' : 'B'} ${getWeaponShortKo(activeLoadout.bombKind)}`);
    }
    if (selectedSpecs.vtolCapable) {
      parts.push('H 수직이착륙(VTOL)');
    }
    parts.push(
      'T/V 표적 · J ECM · O EMCON · L 플랩 · K 브레이크 · 1~5 편대명령 · Y/U/[/] 레이더 · C 조종석 · M 지도 · G 기어 · X/Z 기만체',
    );
    return parts.join(' · ');
  };

  const pauseRunways = useMemo(() => {
    const specs = getMapRunways(hud.mapId).filter((r) => r.team === hud.team);
    return specs.map((spec) => {
      const live = hud.runways.find((r) => r.id === spec.id);
      const destroyed = Boolean(live && (live.hp <= 0 || live.destructionPct >= 100));
      return { spec, destroyed };
    });
  }, [hud.mapId, hud.team, hud.runways]);

  const matchEndReasonText = () => {
    switch (hud.matchWinReason) {
      case 'AIR_SUPERIORITY':
        return `${hud.matchWinner} 편대 제공권 거점 장악 완료 (${hud.blueScore}:${hud.redScore})`;
      case 'CARRIER_SUNK':
        return `${hud.matchWinner} 편대가 적 항공모함을 격침하여 제해권을 장악했습니다`;
      case 'WAR_VICTORY':
        return `${hud.matchWinner} 편대가 전쟁 기여도 목표(${hud.warStatus.warTargetPoints}pt)를 달성했습니다`;
      case 'SURVIVAL_VICTORY':
        return '모든 침공 웨이브(5단계)를 격퇴하고 공군 방어선을 사수했습니다';
      case 'SURVIVAL_DEFEAT':
        return '방어 거점 및 사령부가 적 웨이브 공세에 의해 함락되었습니다';
      case 'BASE_DESTROYED':
      default:
        return hud.matchWinner === hud.team
          ? `적 본기지 및 핵심 지휘시설 완파${hud.matchWinnerCallsign ? ` (${hud.matchWinnerCallsign})` : ''}`
          : `아군 본기지 및 지휘시설이 ${hud.matchWinner} 편대에 의해 무력화되었습니다`;
    }
  };

  return (
    <div className="relative w-full h-full h-[100dvh] overflow-hidden bg-[#09111a]">
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Title Screen / Command Hangar */}
      {hud.phase === 'TITLE' && (
        <div className="absolute inset-0 flex flex-col justify-between p-2.5 sm:p-4 safe-area-p pointer-events-none overflow-y-auto scroll-touch">
          <div className="flex flex-wrap items-start justify-between gap-2 w-full max-w-5xl shrink-0">
            <div className="max-w-3xl min-w-0 flex-1">
              <svg viewBox="0 0 680 86" className="w-full max-w-[460px] drop-shadow-md">
              <path d="M12 20 L38 20 L48 10 L24 10 Z M4 34 L52 34 L46 42 L10 42 Z" fill="#38bdf8" />
              <text
                x="64"
                y="38"
                fill="#f8fafc"
                fontFamily="Chakra Petch, sans-serif"
                fontWeight="700"
                fontSize="36"
                letterSpacing="3"
              >
                FALCON STRIKE
              </text>
              <line x1="64" y1="48" x2="660" y2="48" stroke="#38bdf8" strokeOpacity="0.55" strokeWidth="1.5" />
              <text
                x="64"
                y="66"
                fill="#cbd5e1"
                fontFamily="JetBrains Mono, monospace"
                fontSize="10.5"
                letterSpacing="0.8"
              >
                현대 공중전 통합 전쟁 시뮬레이션 · {FLYABLE_AIRCRAFT.length}종 군용 항공기 · {ALL_GAME_MODES.length}개 작전 모드 · {ALL_MAP_IDS.length}개 전장
              </text>
              </svg>
            </div>
            <button
              type="button"
              onClick={handleToggleTouchControls}
              className={`pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded border font-mono-hud text-[10.5px] font-bold cursor-pointer shrink-0 ${
                touchControlsEnabled
                  ? 'bg-cyan-950/90 border-cyan-400 text-cyan-200'
                  : 'bg-slate-900/90 border-slate-700 text-slate-300'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>{touchControlsEnabled ? '모바일 터치 ON' : 'PC 키보드/마우스'}</span>
            </button>
          </div>

          <div className="w-full max-w-5xl pointer-events-auto flex flex-col gap-2 my-auto">
            <div className="bg-[#09111a]/92 border border-slate-700/80 rounded p-3.5 flex flex-col gap-3">
              {/* Game Modes + Maps */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                <div className="lg:col-span-7">
                  <div className="font-mono-hud text-[10px] tracking-widest text-slate-400 mb-1.5">
                    작전 모드 ({ALL_GAME_MODES.length}종)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono-hud text-xs">
                    {ALL_GAME_MODES.map((mId) => {
                      const meta = getGameModeMeta(mId);
                      const active = modeChoice === mId;
                      return (
                        <button
                          key={mId}
                          type="button"
                          onClick={() => handleSelectMode(mId)}
                          className={`py-1.5 px-2 rounded border text-left cursor-pointer ${
                            active
                              ? 'bg-sky-950/90 border-sky-400 text-sky-100'
                              : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <div className="text-[10.5px] font-bold truncate">{meta.shortKo}</div>
                          <div className="text-[8.5px] text-slate-400 truncate">
                            {meta.labelKo.split('·')[0].trim()}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-1 text-[10px] font-mono-hud text-sky-300/90">
                    {getGameModeMeta(modeChoice).descKo}
                  </div>
                </div>

                <div className="lg:col-span-5">
                  <div className="flex items-center gap-1 font-mono-hud text-[10px] tracking-widest text-slate-400 mb-1.5">
                    <Globe className="w-3 h-3 text-emerald-400" />
                    <span>전장 환경 (7종)</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono-hud text-xs">
                    {ALL_MAP_IDS.map((mId) => {
                      const spec = getMapSpec(mId);
                      const active = mapChoice === mId;
                      return (
                        <button
                          key={mId}
                          type="button"
                          onClick={() => handleSelectMap(mId)}
                          className={`py-1.5 px-2 rounded border text-left cursor-pointer ${
                            active
                              ? 'bg-emerald-950/90 border-emerald-400 text-emerald-100'
                              : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <div className="text-[10px] font-bold truncate">{spec.nameKo.split(' ')[0]}</div>
                          <div className="text-[8.5px] text-slate-400 truncate">{mId}</div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-1 text-[10px] font-mono-hud text-emerald-300/85 truncate">
                    {getMapSpec(mapChoice).nameKo} — {getMapSpec(mapChoice).descKo}
                  </div>
                </div>
              </div>

              {/* 23-Unit Selector with Category Tabs + Spec Comparison */}
              <div className="border-t border-slate-800 pt-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5 font-mono-hud">
                  <span className="text-[10px] tracking-widest text-slate-400">
                    출격 기체 / 지원 전력 선택 ({ALL_UNITS.length}종)
                  </span>
                  <div className="flex flex-wrap gap-1 text-[10px]">
                    {UNIT_TABS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setUnitTab(t.id)}
                        className={`px-2 py-0.5 rounded border cursor-pointer whitespace-nowrap ${
                          unitTab === t.id
                            ? 'bg-sky-500 border-sky-400 text-slate-950 font-bold'
                            : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2 max-h-48 overflow-y-auto pr-1 font-mono-hud text-xs">
                  {visibleClasses.map((cls) => {
                    const clsMeta = getAircraftClassMeta(cls);
                    const clsUnits = UNITS_BY_CLASS[cls];
                    return (
                      <div key={cls} className="flex flex-col gap-1">
                        <div
                          className={`flex items-center justify-between border-b pb-0.5 text-[10px] ${classHeaderTone(cls)}`}
                        >
                          <span className="font-bold tracking-wider">
                            {clsMeta.labelKo} ({clsUnits.length})
                          </span>
                          <span className="text-[9px] text-slate-400 truncate max-w-[68%]">{clsMeta.descKo}</span>
                        </div>
                        <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-8 gap-1.5">
                          {clsUnits.map((uId) => {
                            const specs = getAircraftFlightSpecs(uId);
                            return (
                              <button
                                key={uId}
                                type="button"
                                onClick={() => handleSelectUnit(uId)}
                                className={`flex flex-col items-center justify-center py-1.5 px-1 rounded border cursor-pointer ${unitButtonClasses(
                                  unitChoice === uId,
                                  unitAccent(uId),
                                )}`}
                              >
                                {renderUnitIcon(uId)}
                                <span className="text-[10.5px] leading-tight text-center truncate w-full">
                                  {getUnitShortKo(uId)}
                                </span>
                                <span className="text-[8px] opacity-75 truncate w-full text-center">
                                  {specs.classLabelKo}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Selected Unit Flight Performance Telemetry Card */}
                <div className="mt-2 bg-slate-900/75 border border-slate-800 rounded px-3 py-2 font-mono-hud text-[10.5px] tabular-nums grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                  <div className="col-span-2 sm:col-span-4 lg:col-span-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sky-300 font-bold">{getUnitNameKo(unitChoice)}</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[9px] text-cyan-200 whitespace-nowrap">
                        {getTacticalRoleLabelKo(selectedSpecs.tacticalRole ?? 'LIGHT_FIGHTER')} · {selectedSpecs.classLabelKo}
                      </span>
                    </div>
                    <div className="text-[9.5px] text-amber-300 truncate mt-0.5">{selectedSpecs.specialLabelKo}</div>
                  </div>
                  <div>
                    <div className="text-[9px] text-slate-400">최고속 / 실속</div>
                    <div className="text-slate-100 font-bold">
                      {Math.round(selectedSpecs.maxSpeed * 3.6)} /{' '}
                      {selectedSpecs.vtolCapable ? 'VTOL' : `${Math.round(selectedSpecs.minSpeed * 3.6)}`} km/h
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-slate-400">가속 / 상승</div>
                    <div className="text-emerald-300 font-bold">
                      {selectedSpecs.accelRate.toFixed(2)}x / {selectedSpecs.climbRate.toFixed(2)}x
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-slate-400">선회 / 허용G</div>
                    <div className="text-slate-100 font-bold">
                      {selectedSpecs.pitchRate.toFixed(1)} · {selectedSpecs.maxPosG.toFixed(1)}G
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-slate-400">레이더 탐지</div>
                    <div className="text-cyan-300 font-bold">
                      {(selectedSpecs.radarRange / 1000).toFixed(1)} km
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-slate-400">내구도 / 연료</div>
                    <div className="text-slate-100 font-bold">
                      {selectedSpecs.maxHp} HP · {selectedSpecs.maxFuelKg}kg
                    </div>
                  </div>
                </div>
              </div>

              {/* Authentic Real-World Weapon Loadout Selector & 3D Modding Studio */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono-hud text-[10px] tracking-widest text-slate-400 mb-1.5">
                  <span>실제 기종별 무장 프리셋 ({getUnitNameKo(unitChoice)})</span>
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-300">고정 기관포: {getWeaponNameKo(activeLoadout.cannonWeapon)}</span>
                    <span
                      key={modVersion}
                      className="flex items-center gap-1 px-2 py-0.5 rounded bg-amber-950/70 border border-amber-500/45 text-amber-300 font-bold tabular-nums"
                    >
                      <Coins className="w-3 h-3" />
                      <span>{getPilotCredits().toLocaleString()} CR</span>
                    </span>
                    {unitChoice !== 'AA_VEHICLE' && (
                      <button
                        type="button"
                        onClick={() => setModdingOpen(true)}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded border text-[10px] font-bold cursor-pointer transition-colors ${
                          modVersion >= 0 && isModActiveForUnit(unitChoice)
                            ? 'bg-cyan-950/90 border-cyan-400 text-cyan-200 hover:bg-cyan-900'
                            : 'bg-slate-800 border-sky-500/60 text-sky-300 hover:bg-slate-700'
                        }`}
                      >
                        <Sliders className="w-3 h-3" />
                        <span>
                          3D 기체 사양 · 무장 모딩
                          {modVersion >= 0 && isModActiveForUnit(unitChoice) ? ' [적용중]' : ''}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
                <div className={`grid gap-2 font-mono-hud text-xs ${selectedPresets.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'}`}>
                  {selectedPresets.map((preset) => {
                    const isSelected = activeLoadout.id === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setLoadoutChoice(preset.id)}
                        className={`p-2 rounded border text-left cursor-pointer ${
                          isSelected
                            ? 'bg-amber-950/60 border-amber-400 text-amber-100'
                            : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <div className="text-[11px] font-bold">{preset.labelKo}</div>
                        <div className="text-[10px] text-slate-300 mt-0.5">{preset.descKo}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Callsign, Room, Team, Runway, Pitch & AI Options */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                <div className="md:col-span-3">
                  <label className="block font-mono-hud text-[10px] tracking-widest text-slate-400 mb-1">
                    조종사 콜사인
                  </label>
                  <input
                    type="text"
                    maxLength={14}
                    value={callsign}
                    onChange={(e) => setCallsign(e.target.value.toUpperCase())}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-sm font-mono-hud text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block font-mono-hud text-[10px] tracking-widest text-slate-400 mb-1">
                    서버 방 이름
                  </label>
                  <input
                    type="text"
                    maxLength={16}
                    value={roomId}
                    onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-sm font-mono-hud text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>
                <div className="md:col-span-6 flex flex-wrap items-center justify-between gap-1.5 font-mono-hud text-xs">
                  <div className="flex items-center gap-1">
                    {(['AUTO', 'BLUE', 'RED'] as const).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setTeamChoice(opt)}
                        className={`px-2 py-1.5 rounded border cursor-pointer ${
                          teamChoice === opt
                            ? opt === 'RED'
                              ? 'bg-rose-950 border-rose-500 text-rose-200'
                              : 'bg-sky-950 border-sky-400 text-sky-200'
                            : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {opt === 'AUTO' ? '자동 배정' : opt}
                      </button>
                    ))}
                  </div>

                  {unitChoice !== 'AA_VEHICLE' && (
                    <button
                      type="button"
                      onClick={() => setInvertPitch((v) => !v)}
                      className={`px-2 py-1.5 rounded border cursor-pointer ${
                        invertPitch
                          ? 'bg-amber-950/70 border-amber-500/60 text-amber-300'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      {invertPitch ? '피치: 반전' : '피치: 표준'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setFillBots((v) => !v)}
                    className={`flex items-center gap-1 px-2 py-1.5 rounded border cursor-pointer ${
                      fillBots
                        ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-300'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>{fillBots ? 'AI 편대 ON' : '플레이어 전용'}</span>
                  </button>
                </div>
              </div>

              {/* Runway / Carrier Spawn Selector */}
              {unitChoice !== 'AA_VEHICLE' && titleRunways.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 font-mono-hud text-[11px]">
                  <span className="text-[10px] text-slate-400 mr-1">출격 기지:</span>
                  {titleRunways.map((rw, idx) => (
                    <button
                      key={rw.id}
                      type="button"
                      onClick={() => setRunwayChoice(idx)}
                      className={`flex items-center gap-1 px-2 py-1 rounded border cursor-pointer ${
                        runwayChoice === idx
                          ? 'bg-sky-950/80 border-sky-400 text-sky-200 font-bold'
                          : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <MapPin className="w-3 h-3" />
                      <span>{rw.labelKo}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Environment (Weather / Time-of-Day), AI Difficulty & Persistent Campaign Theater */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 border-t border-slate-800 pt-2 font-mono-hud text-[10.5px]">
                <div className="lg:col-span-7 flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1">
                    <span className="text-slate-400 text-[10px] mr-0.5">AI 난이도:</span>
                    {(
                      [
                        { id: 'RECRUIT', label: '신병' },
                        { id: 'VETERAN', label: '베테랑' },
                        { id: 'ACE', label: '에이스' },
                      ] as const
                    ).map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setAiDifficulty(d.id)}
                        className={`px-2 py-1 rounded border cursor-pointer ${
                          aiDifficulty === d.id
                            ? 'bg-amber-950/90 border-amber-400 text-amber-200 font-bold'
                            : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1">
                    <span className="text-slate-400 text-[10px] mr-0.5">기상:</span>
                    {(
                      [
                        { id: 'CLEAR', label: '맑음' },
                        { id: 'OVERCAST', label: '흐림' },
                        { id: 'STORM', label: '폭풍' },
                      ] as const
                    ).map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => {
                          setWeather(w.id);
                          engineRef.current?.setEnvironment(w.id, timeOfDay);
                        }}
                        className={`px-2 py-1 rounded border cursor-pointer ${
                          weather === w.id
                            ? 'bg-cyan-950/90 border-cyan-400 text-cyan-200 font-bold'
                            : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1">
                    <span className="text-slate-400 text-[10px] mr-0.5">시간:</span>
                    {(
                      [
                        { id: 'DAY', label: '주간' },
                        { id: 'DAWN', label: '여명' },
                        { id: 'NIGHT', label: '야간' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setTimeOfDay(t.id);
                          engineRef.current?.setEnvironment(weather, t.id);
                        }}
                        className={`px-2 py-1 rounded border cursor-pointer ${
                          timeOfDay === t.id
                            ? 'bg-indigo-950/90 border-indigo-400 text-indigo-200 font-bold'
                            : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-5 flex items-center justify-between gap-2 bg-slate-900/70 border border-slate-800 rounded px-2.5 py-1 tabular-nums">
                  <div className="flex flex-col text-[10px]">
                    <span className="text-emerald-300 font-bold">
                      전역 캠페인: {campaignTheater.sortiesPlayed}출격 · {campaignTheater.wins}승 (연승 {campaignTheater.winStreak})
                    </span>
                    <span className="text-slate-400 text-[9px]">
                      누적 버프 · 제공 +{Math.round(campaignTheater.airSuperiorityBonus * 100)}% · 군수 +
                      {Math.round(campaignTheater.logisticsBonus * 100)}% · 방공제압 +
                      {Math.round(campaignTheater.radarSuppression * 100)}%
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const reset = { ...DEFAULT_CAMPAIGN_THEATER };
                      setCampaignTheater(reset);
                      saveCampaignTheater(reset);
                    }}
                    className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[9.5px] text-slate-300 cursor-pointer shrink-0"
                  >
                    초기화
                  </button>
                </div>
              </div>

              {/* AI Bot Aircraft Random / Manual Assignment */}
              {fillBots && (
                <div className="border-t border-slate-800 pt-2 flex flex-col gap-2 font-mono-hud text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] tracking-widest text-slate-400">
                      AI 편대 기체 배정 방식 (전투기·요격기·폭격기·공격기·AWACS·급유기)
                    </span>
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setBotAssignmentMode('RANDOM')}
                        className={`flex items-center gap-1 px-2 py-1 rounded border cursor-pointer ${
                          botAssignmentMode === 'RANDOM'
                            ? 'bg-sky-950/80 border-sky-400 text-sky-200 font-bold'
                            : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Shuffle className="w-3 h-3" />
                        <span>모드별 자동 편성</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setBotAssignmentMode('MANUAL')}
                        className={`flex items-center gap-1 px-2 py-1 rounded border cursor-pointer ${
                          botAssignmentMode === 'MANUAL'
                            ? 'bg-amber-950/80 border-amber-400 text-amber-200 font-bold'
                            : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Sliders className="w-3 h-3" />
                        <span>수동 기종 지정</span>
                      </button>
                    </div>
                  </div>

                  {botAssignmentMode === 'MANUAL' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 bg-slate-900/70 border border-slate-800 rounded p-2">
                      <div>
                        <div className="text-[10px] text-sky-300 font-bold mb-1">BLUE AI 편대</div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {botUnitsBlue.map((u, idx) => (
                            <select
                              key={`blue-bot-${idx}`}
                              value={u}
                              onChange={(e) => {
                                const next = [...botUnitsBlue];
                                next[idx] = e.target.value as UnitType;
                                setBotUnitsBlue(next);
                              }}
                              className="bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-[10.5px] text-slate-200 focus:outline-none focus:border-sky-400"
                            >
                              {FLYABLE_AIRCRAFT.map((air) => (
                                <option key={air} value={air}>
                                  B{idx + 1}: {getUnitNameKo(air)}
                                </option>
                              ))}
                            </select>
                          ))}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-rose-300 font-bold mb-1">RED AI 편대</div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {botUnitsRed.map((u, idx) => (
                            <select
                              key={`red-bot-${idx}`}
                              value={u}
                              onChange={(e) => {
                                const next = [...botUnitsRed];
                                next[idx] = e.target.value as UnitType;
                                setBotUnitsRed(next);
                              }}
                              className="bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-[10.5px] text-slate-200 focus:outline-none focus:border-rose-400"
                            >
                              {FLYABLE_AIRCRAFT.map((air) => (
                                <option key={air} value={air}>
                                  R{idx + 1}: {getUnitNameKo(air)}
                                </option>
                              ))}
                            </select>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeRooms.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800">
                  <span className="font-mono-hud text-[10px] text-slate-400">진행 중인 전장:</span>
                  {activeRooms.map((r) => (
                    <button
                      key={r.roomId}
                      type="button"
                      onClick={() => {
                        setRoomId(r.roomId);
                        setModeChoice(r.mode);
                        handleSelectMap(r.mapId);
                      }}
                      className="font-mono-hud text-[10px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-sky-300 cursor-pointer"
                    >
                      {r.roomId} [{getGameModeMeta(r.mode).shortKo} · {getMapSpec(r.mapId).nameKo.split(' ')[0]}] ({r.humans}명)
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={handleLaunch}
                className="w-full py-2.5 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold tracking-widest text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                {launchButtonLabel()}
              </button>
            </div>

            <div className="font-mono-hud text-[10.5px] text-slate-200 bg-[#09111a]/82 border border-slate-800 px-3 py-1.5 rounded">
              {touchControlsEnabled
                ? '모바일 조작: 좌측 조종간 · 좌측 쓰로틀 슬라이더(손 떼도 출력 유지) · 우측 기관포(홀드)/미사일/폭탄/플레어/채프 · 상단 기어/VTOL/플랩/ECM/시점/지도'
                : titleKeyHints()}
            </div>
          </div>
        </div>
      )}

      {/* Active Gameplay HUD */}
      {hud.phase === 'PLAYING' && !hud.matchWinner && (
        <HudOverlay
          hud={hud}
          touchMode={touchControlsEnabled}
          onToggleTouchControls={handleToggleTouchControls}
          onCycleCamera={() => engineRef.current?.cycleCamera()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onOpenMap={() => engineRef.current?.toggleMapView()}
          onPause={() => engineRef.current?.setPhase('PAUSED')}
          onCycleRadarMode={() => engineRef.current?.cycleRadarMode()}
          onToggleRadarDisplay={() => engineRef.current?.toggleRadarDisplay()}
          onAdjustRadarRange={(delta) => engineRef.current?.adjustRadarRange(delta)}
          onSelectRadarTarget={(id) => engineRef.current?.selectRadarTarget(id)}
          onToggleEcm={() => engineRef.current?.toggleEcm()}
          onToggleRadarEmitting={() => engineRef.current?.toggleRadarEmitting()}
          onCycleFlaps={() => engineRef.current?.cycleFlaps()}
          onToggleAirbrake={() => engineRef.current?.toggleAirbrake()}
          onIssueWingmanCommand={(order) => engineRef.current?.issueWingmanCommand(order)}
        />
      )}

      {/* Multi-Touch Mobile Flight Controls */}
      {hud.phase === 'PLAYING' && !hud.matchWinner && !hud.mapOpen && touchControlsEnabled && (
        <MobileControls
          hud={hud}
          onTouchInput={handleTouchInput}
          onTouchAction={handleTouchAction}
          onAdjustAaTurret={handleAdjustAaTurret}
          onDisableTouchUi={() => setTouchOverride(false)}
        />
      )}

      {/* 'M' Key Tactical Map Modal */}
      {hud.phase === 'PLAYING' && hud.mapOpen && !hud.matchWinner && (
        <TacticalMapModal
          hud={hud}
          onClose={() => engineRef.current?.toggleMapView(false)}
        />
      )}

      {/* Victory / Defeat Match-End Modal */}
      {hud.phase === 'PLAYING' && hud.matchWinner !== null && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#09111a]/84 p-3 sm:p-4 safe-area-p">
          <div className="w-full max-w-lg bg-[#0d1722] border border-slate-700 rounded p-4 sm:p-6 flex flex-col gap-3 sm:gap-4 font-mono-hud text-center max-h-[94dvh] overflow-y-auto scroll-touch">
            <div className="flex flex-col items-center gap-2 border-b border-slate-800 pb-4">
              <Trophy
                className={`w-10 h-10 ${
                  hud.matchWinner === hud.team ? 'text-amber-400' : 'text-rose-400'
                }`}
              />
              <div
                className={`text-2xl font-bold tracking-widest ${
                  hud.matchWinner === hud.team ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {hud.matchWinner === hud.team ? '작전 승리 (VICTORY)' : '작전 패배 (DEFEAT)'}
              </div>
              <div className="text-xs text-slate-300 tracking-wider">{matchEndReasonText()}</div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs bg-slate-900/80 border border-slate-800 rounded p-3 tabular-nums">
              <div>
                <div className="text-[10px] text-slate-400">내 점수</div>
                <div className="text-base font-bold text-slate-100">{hud.score}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">격추 / 피격</div>
                <div className="text-base font-bold text-sky-300">
                  {hud.kills} / {hud.deaths}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">전쟁 기여도</div>
                <div className="text-base font-bold text-slate-100">
                  {hud.warStatus.blueWarPoints} : {hud.warStatus.redWarPoints}
                </div>
              </div>
            </div>

            {hud.runways.length > 0 && (
              <div className="bg-slate-900/70 border border-slate-800 rounded p-2.5 text-left text-[11px] tabular-nums">
                <div className="text-[10px] text-slate-400 mb-1.5 font-bold">최종 활주로 · 항모 파괴율</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {hud.runways.map((rw) => (
                    <div key={rw.id} className="flex items-center justify-between bg-slate-950/60 px-2 py-1 rounded">
                      <span className={rw.team === 'BLUE' ? 'text-sky-300' : 'text-rose-300'}>{rw.labelKo}</span>
                      <span className={rw.destructionPct >= 100 ? 'text-rose-400 font-bold' : 'text-slate-200'}>
                        {rw.destructionPct}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-slate-900/70 border border-slate-800 rounded p-2.5 text-left text-[11px]">
              <div className="text-[10px] text-amber-300 font-bold mb-1">
                격추 항공기 기록 ({hud.shootdownLog.length}건)
              </div>
              <div className="max-h-24 overflow-y-auto flex flex-col gap-0.5 text-[10px]">
                {hud.shootdownLog.length === 0 ? (
                  <div className="text-slate-500">격추 기록 없음</div>
                ) : (
                  hud.shootdownLog.slice(0, 8).map((item) => (
                    <div key={item.id} className="flex items-center justify-between text-slate-300">
                      <span>
                        <span className={item.victimTeam === 'BLUE' ? 'text-sky-300' : 'text-rose-300'}>
                          {item.victimCallsign}
                        </span>{' '}
                        ({item.victimUnitType ? getUnitNameKo(item.victimUnitType) : '기체'})
                      </span>
                      <span className="text-amber-300">
                        {item.killerCallsign} · {getWeaponShortKo(item.weapon)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => engineRef.current?.restartMatch()}
              className="w-full py-2.5 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs tracking-widest cursor-pointer"
            >
              다음 출격 시작
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.setPhase('TITLE')}
              className="w-full py-2 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs tracking-wider cursor-pointer"
            >
              격납고로 돌아가기
            </button>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {hud.phase === 'PAUSED' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#09111a]/80 p-3 sm:p-4 safe-area-p">
          <div className="w-full max-w-2xl bg-[#0d1722] border border-slate-700 rounded p-3.5 sm:p-5 flex flex-col gap-3 font-mono-hud max-h-[94dvh] overflow-y-auto scroll-touch">
            <div className="text-center border-b border-slate-800 pb-3">
              <div className="text-base font-bold tracking-widest text-slate-100">작전 일시정지</div>
              <div className="text-xs text-slate-400 mt-0.5">
                서버 {hud.roomId} · {getGameModeMeta(hud.gameMode).shortKo} · {getMapSpec(hud.mapId).nameKo} ·{' '}
                {hud.callsign} ({hud.team}) · {getUnitNameKo(hud.unitType)}
              </div>
            </div>

            <button
              type="button"
              onClick={() => engineRef.current?.setPhase('PLAYING')}
              className="w-full py-2 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs tracking-widest cursor-pointer"
            >
              전투 계속하기
            </button>

            {/* Runway / Carrier Selection for Aircraft Redeploy */}
            {pauseRunways.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-400">재출격 기지:</span>
                <div className="flex flex-wrap gap-1.5">
                  {pauseRunways.map(({ spec, destroyed }, idx) => (
                    <button
                      key={spec.id}
                      type="button"
                      disabled={destroyed}
                      onClick={() => setRunwayChoice(idx)}
                      className={`px-2 py-1 rounded border ${
                        destroyed
                          ? 'bg-rose-950/60 border-rose-700 text-rose-300 opacity-70 cursor-not-allowed'
                          : runwayChoice === idx
                            ? 'bg-sky-950 border-sky-400 text-sky-200 cursor-pointer'
                            : 'bg-slate-900 border-slate-700 text-slate-400 cursor-pointer'
                      }`}
                    >
                      {spec.labelKo}
                      {destroyed ? ' (파괴)' : ''}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Switch Aircraft / AA Vehicle (grouped by airplane type) */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="text-[10px] text-slate-400">기종 분류별 기체 변경 및 재출격 ({ALL_UNITS.length}종)</div>
                {hud.unitType !== 'AA_VEHICLE' && (
                  <button
                    type="button"
                    onClick={() => setModdingOpen(true)}
                    className="flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/60 text-[10px] text-cyan-200 cursor-pointer"
                  >
                    <Sliders className="w-3 h-3" />
                    <span>3D 기체 사양 · 무장 모딩</span>
                  </button>
                )}
              </div>
              <div className="flex flex-col gap-2 max-h-48 overflow-y-auto pr-1 text-xs">
                {ALL_AIRCRAFT_CLASSES.map((cls) => {
                  const clsMeta = getAircraftClassMeta(cls);
                  return (
                    <div key={cls} className="flex flex-col gap-1">
                      <div className={`text-[9.5px] font-bold border-b pb-0.5 ${classHeaderTone(cls)}`}>
                        {clsMeta.labelKo}
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                        {UNITS_BY_CLASS[cls].map((uId) => (
                          <button
                            key={uId}
                            type="button"
                            onClick={() => {
                              const defLoadout = AIRCRAFT_LOADOUTS[uId][0].id;
                              const mod = isModActiveForUnit(uId) ? loadSavedMod(uId) : null;
                              setUnitChoice(uId);
                              setLoadoutChoice(defLoadout);
                              engineRef.current?.switchUnit(uId, runwayChoice, defLoadout, mod);
                            }}
                            className={`flex flex-col items-center justify-center py-1 px-1 rounded border cursor-pointer ${unitButtonClasses(
                              hud.unitType === uId,
                              unitAccent(uId),
                            )}`}
                          >
                            <span className="text-[10px] truncate w-full text-center">{getUnitShortKo(uId)}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Live AI Bot Assignment, Difficulty & Battlefield Environment Control */}
            <div className="flex flex-col gap-2 text-[11px] border-t border-slate-800 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-400">AI 기체 배정 및 난이도:</span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setBotAssignmentMode('RANDOM');
                      engineRef.current?.updateBotConfig('RANDOM', botUnitsBlue, botUnitsRed, true, aiDifficulty);
                    }}
                    className={`px-2 py-1 rounded border cursor-pointer ${
                      hud.botAssignmentMode === 'RANDOM'
                        ? 'bg-sky-950 border-sky-400 text-sky-200 font-bold'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    자동 편성
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBotAssignmentMode('MANUAL');
                      engineRef.current?.updateBotConfig('MANUAL', botUnitsBlue, botUnitsRed, true, aiDifficulty);
                    }}
                    className={`px-2 py-1 rounded border cursor-pointer ${
                      hud.botAssignmentMode === 'MANUAL'
                        ? 'bg-amber-950 border-amber-400 text-amber-200 font-bold'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    수동 지정
                  </button>
                  {(
                    [
                      { id: 'RECRUIT', label: '신병' },
                      { id: 'VETERAN', label: '베테랑' },
                      { id: 'ACE', label: '에이스' },
                    ] as const
                  ).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setAiDifficulty(d.id);
                        engineRef.current?.updateBotConfig(
                          hud.botAssignmentMode,
                          botUnitsBlue,
                          botUnitsRed,
                          true,
                          d.id,
                        );
                      }}
                      className={`px-2 py-1 rounded border cursor-pointer ${
                        hud.aiDifficulty === d.id
                          ? 'bg-emerald-950 border-emerald-400 text-emerald-200 font-bold'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-400">전장 기상 / 시간대:</span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'CLEAR', label: '맑음' },
                      { id: 'OVERCAST', label: '흐림' },
                      { id: 'STORM', label: '폭풍' },
                    ] as const
                  ).map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => {
                        setWeather(w.id);
                        engineRef.current?.setEnvironment(w.id, hud.timeOfDay);
                      }}
                      className={`px-2 py-0.5 rounded border cursor-pointer ${
                        hud.weather === w.id
                          ? 'bg-cyan-950 border-cyan-400 text-cyan-200 font-bold'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                  {(
                    [
                      { id: 'DAY', label: '주간' },
                      { id: 'DAWN', label: '여명' },
                      { id: 'NIGHT', label: '야간' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setTimeOfDay(t.id);
                        engineRef.current?.setEnvironment(hud.weather, t.id);
                      }}
                      className={`px-2 py-0.5 rounded border cursor-pointer ${
                        hud.timeOfDay === t.id
                          ? 'bg-indigo-950 border-indigo-400 text-indigo-200 font-bold'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Switch Weapon Loadout for Current Aircraft */}
            <div>
              <div className="text-[10px] text-slate-400 mb-1">
                무장 교체 ({getUnitNameKo(hud.unitType)})
              </div>
              <div className={`grid gap-1.5 text-[10px] ${pausePresets.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'}`}>
                {pausePresets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      const mod = isModActiveForUnit(hud.unitType) ? loadSavedMod(hud.unitType) : null;
                      setLoadoutChoice(preset.id);
                      engineRef.current?.switchUnit(hud.unitType, runwayChoice, preset.id, mod);
                    }}
                    className={`p-1.5 rounded border text-left cursor-pointer ${
                      hud.loadoutId === preset.id
                        ? 'bg-amber-950/60 border-amber-400 text-amber-100'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div className="font-bold">{preset.labelKo}</div>
                    <div className="text-[9px] text-slate-300 mt-0.5">{preset.descKo}</div>
                  </button>
                ))}
              </div>
            </div>

            {hud.unitType !== 'AA_VEHICLE' && (
              <button
                type="button"
                onClick={() => engineRef.current?.toggleInvertPitch()}
                className="w-full py-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs tracking-wider cursor-pointer"
              >
                피치 축 설정: {hud.invertPitch ? '반전 (S=기수 상승)' : '표준 (W=기수 상승)'}
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleTouchControls}
              className={`w-full py-2 rounded border text-xs tracking-wider flex items-center justify-center gap-2 cursor-pointer ${
                touchControlsEnabled
                  ? 'bg-cyan-950/80 border-cyan-400 text-cyan-200'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              모바일 터치 컨트롤: {touchControlsEnabled ? 'ON' : 'OFF'}
            </button>

            <button
              type="button"
              onClick={handleCopyInvite}
              className="w-full py-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs tracking-wider flex items-center justify-center gap-2 cursor-pointer"
            >
              {copiedInvite ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedInvite ? '멀티플레이 초대 링크 복사됨' : '멀티플레이 초대 링크 복사'}
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.setPhase('TITLE')}
              className="w-full py-2 rounded bg-slate-900 hover:bg-rose-950/70 border border-slate-700 text-rose-300 text-xs tracking-wider flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              격납고로 돌아가기
            </button>
          </div>
        </div>
      )}

      {/* 3D Aircraft Modding Studio Modal */}
      {moddingOpen && (
        <AircraftModdingModal
          initialUnitType={
            hud.phase === 'PAUSED'
              ? hud.unitType === 'AA_VEHICLE'
                ? 'F16'
                : hud.unitType
              : unitChoice === 'AA_VEHICLE'
                ? 'F16'
                : unitChoice
          }
          team={hud.phase === 'PAUSED' ? hud.team : previewTeam}
          onClose={() => {
            setModdingOpen(false);
            setModVersion((v) => v + 1);
          }}
          onApplySortieMod={(mod: AircraftModConfig) => {
            setUnitChoice(mod.unitType);
            setLoadoutChoice(AIRCRAFT_LOADOUTS[mod.unitType][0].id);
            setModVersion((v) => v + 1);
            if (hud.phase === 'PAUSED') {
              engineRef.current?.switchUnit(mod.unitType, runwayChoice, AIRCRAFT_LOADOUTS[mod.unitType][0].id, mod);
            } else {
              engineRef.current?.setCustomMod(mod);
            }
            setModdingOpen(false);
          }}
        />
      )}
    </div>
  );
}
