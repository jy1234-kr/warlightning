import { useEffect, useRef, useState } from 'react';
import { Copy, Check, Play, RotateCcw, Users, Plane, Shield, Bomb, Trophy, MapPin, Shuffle, Sliders } from 'lucide-react';
import { AerialCombatEngine, type HudTelemetry } from './game/engine';
import { HudOverlay } from './components/HudOverlay';
import { TacticalMapModal } from './components/TacticalMapModal';
import {
  AIRCRAFT_LOADOUTS,
  FLYABLE_AIRCRAFT,
  MAX_BASE_HP,
  getLoadoutPreset,
  getUnitNameKo,
  getWeaponNameKo,
  getWeaponShortKo,
  type BotAssignmentMode,
  type GameMode,
  type LoadoutId,
  type RoomSummary,
  type TeamId,
  type UnitType,
} from './shared/protocol';

const INITIAL_HUD: HudTelemetry = {
  phase: 'TITLE',
  cameraMode: 'CHASE',
  gameMode: 'FULL_WARFARE',
  botAssignmentMode: 'RANDOM',
  scoreLimit: 30,
  masterMode: 'NAV',
  unitType: 'F16',
  loadoutId: 'F16_CAP',
  irMissileKind: 'AIM-9X',
  radarMissileKind: 'AIM-120',
  bombKind: null,
  onGround: true,
  gearDown: true,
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
  hp: 100,
  maxHp: 100,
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
  flares: 8,
  maxFlares: 8,
  chaff: 8,
  maxChaff: 8,
  kills: 0,
  deaths: 0,
  score: 0,
  blueScore: 0,
  redScore: 0,
  blueBaseHp: MAX_BASE_HP,
  redBaseHp: MAX_BASE_HP,
  maxBaseHp: MAX_BASE_HP,
  runways: [],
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
  rwrThreats: [],
  playerPos: { x: 0, y: 13.56, z: 6800 },
  players: [],
  vehicles: [],
  missilesList: [],
  killFeed: [],
  shootdownLog: [],
  muted: false,
};

const UNIT_OPTIONS: Array<{ id: UnitType; label: string; sub: string; accent: string }> = [
  { id: 'F16', label: 'F-16C', sub: '다목적 전투기', accent: 'sky' },
  { id: 'FA18', label: 'F/A-18C', sub: '함재 전투공격기', accent: 'sky' },
  { id: 'F15C', label: 'F-15C', sub: '제공 우세 전투기', accent: 'cyan' },
  { id: 'RAFALE', label: '라팔', sub: '델타익 다목적기', accent: 'indigo' },
  { id: 'TYPHOON', label: '타이푼', sub: '유럽 제공전투기', accent: 'cyan' },
  { id: 'KF21', label: 'KF-21', sub: '보라매 차세대', accent: 'sky' },
  { id: 'A10', label: 'A-10C', sub: '근접지원 공격기', accent: 'amber' },
  { id: 'SU27', label: 'Su-27', sub: '제공 플랭커', accent: 'cyan' },
  { id: 'MIG31', label: 'MiG-31', sub: '고속 요격기', accent: 'indigo' },
  { id: 'B52', label: 'B-52', sub: '전략 폭격기', accent: 'amber' },
  { id: 'AA_VEHICLE', label: '자주대공포', sub: '지상 대공방어', accent: 'emerald' },
];

const MODE_OPTIONS: Array<{ id: GameMode; label: string; desc: string }> = [
  { id: 'GROUND_BATTLE', label: '지상전', desc: '기갑 & 근접지원 · 대공 6기' },
  { id: 'AIR_COMBAT', label: '공중전', desc: '4v4 순수 공중 도그파이트' },
  { id: 'FULL_WARFARE', label: '전면전', desc: '전투기 + 대공포 + 활주로' },
];

function unitButtonClasses(active: boolean, accent: string): string {
  if (!active) {
    return 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200';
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

function modeShortTag(mode: GameMode): string {
  switch (mode) {
    case 'GROUND_BATTLE':
      return '지상';
    case 'AIR_COMBAT':
      return '공중';
    case 'FULL_WARFARE':
    default:
      return '전면';
  }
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
  const [modeChoice, setModeChoice] = useState<GameMode>('FULL_WARFARE');
  const [teamChoice, setTeamChoice] = useState<'AUTO' | TeamId>('AUTO');
  const [unitChoice, setUnitChoice] = useState<UnitType>('F16');
  const [loadoutChoice, setLoadoutChoice] = useState<LoadoutId>('F16_CAP');
  const [runwayChoice, setRunwayChoice] = useState<number>(0);
  const [invertPitch, setInvertPitch] = useState(false);
  const [fillBots, setFillBots] = useState(true);
  const [botAssignmentMode, setBotAssignmentMode] = useState<BotAssignmentMode>('RANDOM');
  const [botUnitsBlue, setBotUnitsBlue] = useState<UnitType[]>(['F16', 'FA18', 'F15C', 'KF21']);
  const [botUnitsRed, setBotUnitsRed] = useState<UnitType[]>(['SU27', 'MIG31', 'RAFALE', 'TYPHOON']);
  const [activeRooms, setActiveRooms] = useState<RoomSummary[]>([]);
  const [copiedInvite, setCopiedInvite] = useState(false);

  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new AerialCombatEngine(mountRef.current, (nextHud) => {
      setHud(nextHud);
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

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

  const handleSelectUnit = (nextUnit: UnitType) => {
    setUnitChoice(nextUnit);
    const defaultPreset = AIRCRAFT_LOADOUTS[nextUnit][0];
    setLoadoutChoice(defaultPreset.id);
  };

  const handleLaunch = () => {
    const preset = getLoadoutPreset(unitChoice, loadoutChoice);
    engineRef.current?.startSortie({
      roomId,
      callsign,
      mode: modeChoice,
      team: teamChoice === 'AUTO' ? undefined : teamChoice,
      unitType: unitChoice,
      loadoutId: preset.id,
      runwayIndex: runwayChoice,
      invertPitch,
      fillBots,
      botAssignmentMode,
      botUnitsBlue,
      botUnitsRed,
    });
  };

  useEffect(() => {
    if (hud.phase !== 'TITLE') return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT') {
        if (e.code === 'Enter') handleLaunch();
        return;
      }
      if (e.code === 'Enter' || e.code === 'Space') {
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

  const selectedPresets = AIRCRAFT_LOADOUTS[unitChoice];
  const activeLoadout = getLoadoutPreset(unitChoice, loadoutChoice);
  const pausePresets = AIRCRAFT_LOADOUTS[hud.unitType];

  const launchButtonLabel = () => {
    if (unitChoice === 'AA_VEHICLE') {
      return `자주대공포 배치 (${activeLoadout.labelKo})`;
    }
    const rwyLabel = runwayChoice === 0 ? '본기지 활주로' : '전진 활주로';
    return `${getUnitNameKo(unitChoice)} 출격 (${rwyLabel})`;
  };

  const titleKeyHints = () => {
    if (unitChoice === 'AA_VEHICLE') {
      return `WASD 주행 · 마우스 조준 · Space ${getWeaponShortKo('FLAK_35MM')} · F ${getWeaponShortKo('SAM')} · Shift 배율 줌 · C 조준경`;
    }
    const parts = [
      'Shift/W 이륙가속',
      '마우스/WASD 기동',
      `Space ${getWeaponShortKo(activeLoadout.cannonWeapon)}`,
    ];
    if (activeLoadout.maxIrMissiles > 0) {
      parts.push(`${unitChoice === 'A10' ? 'R' : 'F'} ${getWeaponShortKo(activeLoadout.irMissileKind)}`);
    }
    if (activeLoadout.radarMissileKind) {
      parts.push(`R ${getWeaponShortKo(activeLoadout.radarMissileKind)}`);
    }
    if (activeLoadout.bombKind) {
      parts.push(`${unitChoice === 'A10' || unitChoice === 'B52' ? 'B/F' : 'B'} ${getWeaponShortKo(activeLoadout.bombKind)}`);
    }
    parts.push('C 1인칭 조종석 · M 전술지도 · G 착륙장치 · X 플레어 · Z 채프 · N 음소거');
    return parts.join(' · ');
  };

  const teamRunways = hud.runways.filter((r) => r.team === hud.team);
  const mainRw = teamRunways.find((r) => r.isMain);
  const fwdRw = teamRunways.find((r) => !r.isMain);
  const mainRwDestroyed = Boolean(mainRw && (mainRw.hp <= 0 || mainRw.destructionPct >= 100));
  const fwdRwDestroyed = Boolean(fwdRw && (fwdRw.hp <= 0 || fwdRw.destructionPct >= 100));

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#09111a]">
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Title Screen */}
      {hud.phase === 'TITLE' && (
        <div className="absolute inset-0 flex flex-col justify-between p-4 md:p-6 pointer-events-none overflow-y-auto">
          <div className="max-w-xl shrink-0">
            <svg viewBox="0 0 540 96" className="w-full max-w-[440px] drop-shadow-md">
              <path d="M12 24 L38 24 L48 12 L24 12 Z M4 38 L52 38 L46 46 L10 46 Z" fill="#38bdf8" />
              <text
                x="66"
                y="42"
                fill="#f8fafc"
                fontFamily="Chakra Petch, sans-serif"
                fontWeight="700"
                fontSize="38"
                letterSpacing="3"
              >
                FALCON STRIKE
              </text>
              <line x1="66" y1="54" x2="520" y2="54" stroke="#38bdf8" strokeOpacity="0.55" strokeWidth="1.5" />
              <text
                x="66"
                y="73"
                fill="#cbd5e1"
                fontFamily="JetBrains Mono, monospace"
                fontSize="10.5"
                letterSpacing="1"
              >
                F-16C · F/A-18C · F-15C · 라팔 · 타이푼 · KF-21 · Su-27 · MiG-31 · A-10C · B-52
              </text>
            </svg>
          </div>

          <div className="w-full max-w-3xl pointer-events-auto flex flex-col gap-2 my-auto">
            <div className="bg-[#09111a]/92 border border-slate-700/80 rounded p-4 flex flex-col gap-3">
              {/* Server Game Mode Selector */}
              <div>
                <div className="font-mono-hud text-[10px] tracking-widest text-slate-400 mb-1.5">
                  작전 모드 선택
                </div>
                <div className="grid grid-cols-3 gap-2 font-mono-hud text-xs">
                  {MODE_OPTIONS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setModeChoice(m.id)}
                      className={`py-1.5 px-2.5 rounded border text-left cursor-pointer ${
                        modeChoice === m.id
                          ? 'bg-sky-950/90 border-sky-400 text-sky-100'
                          : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <div className="text-[11px] font-bold">{m.label}</div>
                      <div className="text-[9.5px] text-slate-400">{m.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* 11-Unit Selector */}
              <div>
                <div className="font-mono-hud text-[10px] tracking-widest text-slate-400 mb-1.5">
                  출격 기체 / 대공 차량 선택 (11종)
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 font-mono-hud text-xs">
                  {UNIT_OPTIONS.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => handleSelectUnit(u.id)}
                      className={`flex flex-col items-center justify-center py-1.5 px-1 rounded border cursor-pointer ${unitButtonClasses(
                        unitChoice === u.id,
                        u.accent,
                      )}`}
                    >
                      {u.id === 'AA_VEHICLE' ? (
                        <Shield className="w-3.5 h-3.5 mb-0.5" />
                      ) : u.id === 'A10' || u.id === 'B52' ? (
                        <Bomb className="w-3.5 h-3.5 mb-0.5" />
                      ) : (
                        <Plane className="w-3.5 h-3.5 mb-0.5" />
                      )}
                      <span className="text-[11px] leading-tight">{u.label}</span>
                      <span className="text-[8.5px] opacity-75">{u.sub}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Authentic Real-World Weapon Loadout Selector */}
              <div>
                <div className="flex items-center justify-between font-mono-hud text-[10px] tracking-widest text-slate-400 mb-1.5">
                  <span>실제 기종별 무장 프리셋 ({getUnitNameKo(unitChoice)})</span>
                  <span className="text-emerald-300">고정 기관포: {getWeaponNameKo(activeLoadout.cannonWeapon)}</span>
                </div>
                <div className={`grid gap-2 font-mono-hud text-xs ${selectedPresets.length === 1 ? 'grid-cols-1' : 'grid-cols-3'}`}>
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

              {/* Callsign & Room */}
              <div className="grid grid-cols-2 gap-3">
                <div>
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
                <div>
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
              </div>

              {/* Team, Runway, Pitch & AI Options */}
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono-hud text-xs">
                <div className="flex items-center gap-1">
                  {(['AUTO', 'BLUE', 'RED'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setTeamChoice(opt)}
                      className={`px-2 py-1 rounded border cursor-pointer ${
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
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setRunwayChoice(0)}
                      className={`flex items-center gap-1 px-2 py-1 rounded border cursor-pointer ${
                        runwayChoice === 0
                          ? 'bg-sky-950/80 border-sky-400 text-sky-200'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      <MapPin className="w-3 h-3" />
                      <span>1번 본기지 활주로</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRunwayChoice(1)}
                      className={`flex items-center gap-1 px-2 py-1 rounded border cursor-pointer ${
                        runwayChoice === 1
                          ? 'bg-sky-950/80 border-sky-400 text-sky-200'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      <MapPin className="w-3 h-3" />
                      <span>2번 전진 활주로</span>
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  {unitChoice !== 'AA_VEHICLE' && (
                    <button
                      type="button"
                      onClick={() => setInvertPitch((v) => !v)}
                      className={`px-2 py-1 rounded border cursor-pointer ${
                        invertPitch
                          ? 'bg-amber-950/70 border-amber-500/60 text-amber-300'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                      title="W/S 상하 피치 방향 반전"
                    >
                      {invertPitch ? '피치: 반전' : '피치: 표준'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setFillBots((v) => !v)}
                    className={`flex items-center gap-1 px-2 py-1 rounded border cursor-pointer ${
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

              {/* AI Bot Aircraft Random / Manual Assignment */}
              {fillBots && (
                <div className="border-t border-slate-800 pt-2.5 flex flex-col gap-2 font-mono-hud text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] tracking-widest text-slate-400">
                      AI 편대 기체 배정 방식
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
                        <span>랜덤 배정</span>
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
                  <span className="font-mono-hud text-[10px] text-slate-400">진행 중인 서버:</span>
                  {activeRooms.map((r) => (
                    <button
                      key={r.roomId}
                      type="button"
                      onClick={() => {
                        setRoomId(r.roomId);
                        setModeChoice(r.mode);
                      }}
                      className="font-mono-hud text-[10px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-sky-300 cursor-pointer"
                    >
                      {r.roomId} [{modeShortTag(r.mode)}] ({r.humans}명)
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

            <div className="font-mono-hud text-[11px] text-slate-200 bg-[#09111a]/82 border border-slate-800 px-3 py-1.5 rounded">
              {titleKeyHints()}
            </div>
          </div>
        </div>
      )}

      {/* Active Gameplay HUD */}
      {hud.phase === 'PLAYING' && !hud.matchWinner && (
        <HudOverlay
          hud={hud}
          onCycleCamera={() => engineRef.current?.cycleCamera()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onOpenMap={() => engineRef.current?.toggleMapView()}
          onPause={() => engineRef.current?.setPhase('PAUSED')}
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
        <div className="absolute inset-0 flex items-center justify-center bg-[#09111a]/82 p-4">
          <div className="w-full max-w-lg bg-[#0d1722] border border-slate-700 rounded p-6 flex flex-col gap-4 font-mono-hud text-center">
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
              <div className="text-xs text-slate-300 tracking-wider">
                {hud.matchWinReason === 'AIR_SUPERIORITY'
                  ? `${hud.matchWinner} 편대 제공권 장악 완료 (${hud.blueScore}:${hud.redScore})`
                  : hud.matchWinner === hud.team
                    ? `적 본기지 및 활주로 완파${hud.matchWinnerCallsign ? ` (${hud.matchWinnerCallsign})` : ''}`
                    : `아군 본기지 활주로가 ${hud.matchWinner} 편대에 의해 파괴되었습니다`}
              </div>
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
                <div className="text-[10px] text-slate-400">진영 점수</div>
                <div className="text-base font-bold text-slate-100">
                  {hud.blueScore} : {hud.redScore}
                </div>
              </div>
            </div>

            {/* Final Runway Destruction Rates */}
            {hud.runways.length > 0 && (
              <div className="bg-slate-900/70 border border-slate-800 rounded p-2.5 text-left text-[11px] tabular-nums">
                <div className="text-[10px] text-slate-400 mb-1.5 font-bold">최종 활주로 파괴율</div>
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

            {/* Final Aircraft Shootdown Record */}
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
        <div className="absolute inset-0 flex items-center justify-center bg-[#09111a]/78 p-4">
          <div className="w-full max-w-lg bg-[#0d1722] border border-slate-700 rounded p-5 flex flex-col gap-3 font-mono-hud">
            <div className="text-center border-b border-slate-800 pb-3">
              <div className="text-base font-bold tracking-widest text-slate-100">작전 일시정지</div>
              <div className="text-xs text-slate-400 mt-0.5">
                서버 {hud.roomId} · {hud.callsign} ({hud.team}) · {getUnitNameKo(hud.unitType)}
              </div>
            </div>

            <button
              type="button"
              onClick={() => engineRef.current?.setPhase('PLAYING')}
              className="w-full py-2 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs tracking-widest cursor-pointer"
            >
              전투 계속하기
            </button>

            {/* Runway Selection for Aircraft Redeploy */}
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-400">재출격 활주로:</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={mainRwDestroyed}
                  onClick={() => setRunwayChoice(0)}
                  className={`px-2 py-1 rounded border ${
                    mainRwDestroyed
                      ? 'bg-rose-950/60 border-rose-700 text-rose-300 opacity-70 cursor-not-allowed'
                      : runwayChoice === 0
                        ? 'bg-sky-950 border-sky-400 text-sky-200 cursor-pointer'
                        : 'bg-slate-900 border-slate-700 text-slate-400 cursor-pointer'
                  }`}
                >
                  1번 본기지{mainRwDestroyed ? ' (파괴)' : ''}
                </button>
                <button
                  type="button"
                  disabled={fwdRwDestroyed}
                  onClick={() => setRunwayChoice(1)}
                  className={`px-2 py-1 rounded border ${
                    fwdRwDestroyed
                      ? 'bg-rose-950/60 border-rose-700 text-rose-300 opacity-70 cursor-not-allowed'
                      : runwayChoice === 1
                        ? 'bg-sky-950 border-sky-400 text-sky-200 cursor-pointer'
                        : 'bg-slate-900 border-slate-700 text-slate-400 cursor-pointer'
                  }`}
                >
                  2번 전진기지{fwdRwDestroyed ? ' (파괴)' : ''}
                </button>
              </div>
            </div>

            {/* Switch Aircraft / AA Vehicle */}
            <div>
              <div className="text-[10px] text-slate-400 mb-1">기체 / 대공포 변경 및 재출격</div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-xs">
                {UNIT_OPTIONS.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      const defLoadout = AIRCRAFT_LOADOUTS[u.id][0].id;
                      setUnitChoice(u.id);
                      setLoadoutChoice(defLoadout);
                      engineRef.current?.switchUnit(u.id, runwayChoice, defLoadout);
                    }}
                    className={`flex flex-col items-center justify-center py-1.5 px-1 rounded border cursor-pointer ${unitButtonClasses(
                      hud.unitType === u.id,
                      u.accent,
                    )}`}
                  >
                    <span className="text-[10px]">{u.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Live AI Bot Assignment Control */}
            <div className="flex items-center justify-between gap-2 text-[11px] border-t border-slate-800 pt-2">
              <span className="text-slate-400">AI 기체 배정:</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setBotAssignmentMode('RANDOM');
                    engineRef.current?.updateBotConfig('RANDOM', botUnitsBlue, botUnitsRed, true);
                  }}
                  className={`px-2 py-1 rounded border cursor-pointer ${
                    hud.botAssignmentMode === 'RANDOM'
                      ? 'bg-sky-950 border-sky-400 text-sky-200 font-bold'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  랜덤 배정
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBotAssignmentMode('MANUAL');
                    engineRef.current?.updateBotConfig('MANUAL', botUnitsBlue, botUnitsRed, true);
                  }}
                  className={`px-2 py-1 rounded border cursor-pointer ${
                    hud.botAssignmentMode === 'MANUAL'
                      ? 'bg-amber-950 border-amber-400 text-amber-200 font-bold'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  수동 지정 적용
                </button>
              </div>
            </div>

            {/* Switch Weapon Loadout for Current Aircraft */}
            <div>
              <div className="text-[10px] text-slate-400 mb-1">
                무장 교체 ({getUnitNameKo(hud.unitType)})
              </div>
              <div className={`grid gap-1.5 text-[10px] ${pausePresets.length === 1 ? 'grid-cols-1' : 'grid-cols-3'}`}>
                {pausePresets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setLoadoutChoice(preset.id);
                      engineRef.current?.switchUnit(hud.unitType, runwayChoice, preset.id);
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
    </div>
  );
}
