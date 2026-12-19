import React, { useEffect, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Camera,
  Pause,
  Crosshair,
  ShieldAlert,
  Radio,
  ListChecks,
  Fuel,
  PlaneLanding,
  Map as MapIcon,
  Radar,
  AlertTriangle,
  Coins,
  Smartphone,
} from 'lucide-react';
import type { CameraMode, HudTelemetry } from '../game/engine';
import { Minimap } from './Minimap';
import {
  getAircraftFlightSpecs,
  getGameModeMeta,
  getMapSpec,
  getUnitNameKo,
  getUnitShortKo,
  getWeaponShortKo,
  type AiDifficulty,
  type AiRole,
  type HudMasterMode,
  type RwrWarningKind,
  type TimeOfDay,
  type UnitType,
  type WeatherMode,
  type WingmanOrder,
} from '../shared/protocol';
import { ALL_AIRCRAFT_PARTS, PART_LABELS_KO } from '../shared/damageModel';

interface HudOverlayProps {
  hud: HudTelemetry;
  onCycleCamera: (mode?: CameraMode) => void;
  onToggleMute: () => void;
  onOpenMap: () => void;
  onPause: () => void;
  onCycleRadarMode: () => void;
  onToggleRadarDisplay: () => void;
  onAdjustRadarRange: (delta: number) => void;
  onSelectRadarTarget: (id: string) => void;
  onToggleEcm: () => void;
  onToggleRadarEmitting: () => void;
  onCycleFlaps: () => void;
  onToggleAirbrake: () => void;
  onIssueWingmanCommand: (order: WingmanOrder) => void;
  touchMode?: boolean;
  onToggleTouchControls?: () => void;
}

function masterModeLabel(mode: HudMasterMode): string {
  switch (mode) {
    case 'AG':
      return 'A-G';
    case 'AA':
      return 'A-A';
    case 'NAV':
    default:
      return 'NAV';
  }
}

function aiRoleLabelKo(role: AiRole): string {
  switch (role) {
    case 'INTERCEPTOR':
      return '요격';
    case 'BOMBER':
      return '폭격';
    case 'ATTACKER':
      return '공격';
    case 'AWACS':
      return '조기경보';
    case 'TANKER':
      return '급유';
    case 'FIGHTER':
    default:
      return '제공';
  }
}

function weatherLabelKo(weather: WeatherMode): string {
  switch (weather) {
    case 'STORM':
      return '폭풍';
    case 'OVERCAST':
      return '흐림';
    case 'CLEAR':
    default:
      return '맑음';
  }
}

function timeOfDayLabelKo(timeOfDay: TimeOfDay): string {
  switch (timeOfDay) {
    case 'NIGHT':
      return '야간';
    case 'DAWN':
      return '여명';
    case 'DAY':
    default:
      return '주간';
  }
}

function aiDifficultyLabelKo(diff: AiDifficulty): string {
  switch (diff) {
    case 'ACE':
      return '에이스';
    case 'RECRUIT':
      return '신병';
    case 'VETERAN':
    default:
      return '베테랑';
  }
}

function partStatusColor(pct: number): string {
  if (pct > 70) return '#34d399';
  if (pct > 35) return '#fbbf24';
  return '#f43f5e';
}

function rwrKindBadge(kind: RwrWarningKind): { label: string; borderClass: string; textClass: string } {
  switch (kind) {
    case 'LAUNCH':
      return {
        label: 'MSL LAUNCH',
        borderClass: 'border-rose-500/80',
        textClass: 'text-rose-300',
      };
    case 'TRACK':
      return {
        label: 'STT TRACK',
        borderClass: 'border-amber-400/80',
        textClass: 'text-amber-300',
      };
    case 'SCAN':
    default:
      return {
        label: 'RDR SCAN',
        borderClass: 'border-cyan-400/60',
        textClass: 'text-cyan-300',
      };
  }
}

const WINGMAN_BUTTONS: Array<{ order: WingmanOrder; keyLabel: string; label: string }> = [
  { order: 'FOLLOW', keyLabel: '1', label: '편대' },
  { order: 'ATTACK_TARGET', keyLabel: '2', label: '표적공격' },
  { order: 'GROUND_STRIKE', keyLabel: '3', label: '지상타격' },
  { order: 'COVER_ME', keyLabel: '4', label: '엄호' },
  { order: 'RTB', keyLabel: '5', label: '귀환' },
];

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  onCycleCamera,
  onToggleMute,
  onOpenMap,
  onPause,
  onCycleRadarMode,
  onToggleRadarDisplay,
  onAdjustRadarRange,
  onSelectRadarTarget,
  onToggleEcm,
  onToggleRadarEmitting,
  onCycleFlaps,
  onToggleAirbrake,
  onIssueWingmanCommand,
  touchMode = false,
  onToggleTouchControls,
}) => {
  const [tabHeld, setTabHeld] = useState(false);
  const [rosterPinned, setRosterPinned] = useState(false);
  const [mobileRadarOpen, setMobileRadarOpen] = useState(false);
  const showScoreboard = tabHeld || rosterPinned;

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        setTabHeld(true);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        setTabHeld(false);
      }
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  const specs = getAircraftFlightSpecs(hud.unitType);
  const modeMeta = getGameModeMeta(hud.gameMode);
  const mapSpec = getMapSpec(hud.mapId);
  const isAa = hud.unitType === 'AA_VEHICLE';
  const hasBombs = hud.maxBombs > 0 && hud.bombKind !== null;
  const hasBvrRadar = hud.maxRadarMissiles > 0 && hud.radarMissileKind !== null;
  const lockThreshold = isAa ? 0.7 : 0.85;
  const isIrLocked = hud.lockProgress >= lockThreshold && !!hud.lockedTargetId;
  const isRadarLocked = hud.radarLockProgress >= 0.85 && !!hud.radarLockedTargetId;
  const hpPct = Math.round((hud.hp / Math.max(1, hud.maxHp)) * 100);
  const rotateTargetKts = Math.max(105, Math.round(specs.minSpeed * 1.94384 + 12));
  const thrPct = Math.round(hud.throttle * 100);
  const hudColor = '#39ff88';
  const hudShadow = { textShadow: '0 1px 2px rgba(0,0,0,0.95), 0 0 8px rgba(0,0,0,0.7)' };

  const enemyMainRw = hud.runways.find((r) => r.team !== hud.team && r.isMain);
  const enemyBaseDestructionPct =
    enemyMainRw?.destructionPct ??
    Math.round(((hud.maxBaseHp - (hud.team === 'BLUE' ? hud.redBaseHp : hud.blueBaseHp)) / Math.max(1, hud.maxBaseHp)) * 100);

  const shootdownByType = new Map<UnitType, number>();
  for (const item of hud.shootdownLog) {
    if (item.victimUnitType) {
      shootdownByType.set(item.victimUnitType, (shootdownByType.get(item.victimUnitType) ?? 0) + 1);
    }
  }

  // Team strategic facility states
  const myFacilities = hud.facilities.filter((f) => f.team === hud.team);
  const hasFacKind = (kind: string) => myFacilities.some((f) => f.kind === kind);
  const isFacOperational = (kind: string) => myFacilities.some((f) => f.kind === kind && !f.destroyed);

  const facilityBadges: Array<{ label: string; ok: boolean; present: boolean }> = [
    {
      label: '활주로',
      present: hud.runways.some((r) => r.team === hud.team && !r.isCarrier),
      ok: hud.team === 'BLUE' ? hud.warStatus.blueRunwayOperational : hud.warStatus.redRunwayOperational,
    },
    {
      label: '항모',
      present: hud.runways.some((r) => r.team === hud.team && r.isCarrier) || hasFacKind('CARRIER'),
      ok: hud.team === 'BLUE' ? hud.warStatus.blueCarrierOperational : hud.warStatus.redCarrierOperational,
    },
    {
      label: '레이더',
      present: hasFacKind('RADAR'),
      ok: hud.team === 'BLUE' ? hud.warStatus.blueRadarActive : hud.warStatus.redRadarActive,
    },
    {
      label: '관제탑',
      present: hasFacKind('TOWER'),
      ok: hud.team === 'BLUE' ? hud.warStatus.blueTowerActive : hud.warStatus.redTowerActive,
    },
    {
      label: '연료고',
      present: hasFacKind('FUEL_DEPOT'),
      ok: hud.team === 'BLUE' ? hud.warStatus.blueFuelDepotActive : hud.warStatus.redFuelDepotActive,
    },
    {
      label: '지휘소',
      present: hasFacKind('COMMAND'),
      ok: hud.team === 'BLUE' ? hud.warStatus.blueCommandAlive : hud.warStatus.redCommandAlive,
    },
  ].filter((b) => b.present);

  // Top Heading Tape ticks
  const compassCenter = isAa ? hud.turretAzimuthDeg : hud.headingDeg;
  const compassTicks: Array<{ deg: number; offsetPx: number; label: string | null }> = [];
  const baseDeg = Math.floor(compassCenter / 5) * 5;
  for (let d = baseDeg - 50; d <= baseDeg + 50; d += 5) {
    const norm = ((d % 360) + 360) % 360;
    let delta = norm - compassCenter;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    const offsetPx = delta * 3.1;
    let label: string | null = null;
    if (norm === 0) label = 'N';
    else if (norm === 90) label = 'E';
    else if (norm === 180) label = 'S';
    else if (norm === 270) label = 'W';
    else if (norm % 30 === 0) label = String(norm).padStart(3, '0');
    compassTicks.push({ deg: d, offsetPx, label });
  }

  // Left Airspeed Ladder ticks (knots)
  const spdCenter = hud.speedKnots;
  const spdBase = Math.floor(spdCenter / 20) * 20;
  const speedTicks: Array<{ val: number; dy: number; major: boolean }> = [];
  for (let s = spdBase - 100; s <= spdBase + 100; s += 20) {
    if (s < 0) continue;
    speedTicks.push({ val: s, dy: (spdCenter - s) * 1.15, major: s % 40 === 0 });
  }

  // Right Altitude Ladder ticks (meters)
  const altCenter = hud.altitudeMeters;
  const altBase = Math.floor(altCenter / 50) * 50;
  const altTicks: Array<{ val: number; dy: number; major: boolean }> = [];
  for (let a = altBase - 250; a <= altBase + 250; a += 50) {
    if (a < 0) continue;
    altTicks.push({ val: a, dy: (altCenter - a) * 0.45, major: a % 100 === 0 });
  }

  const bombButtonKey = hud.maxMissiles === 0 && hasBombs ? 'F/B' : 'B';
  const irKey = hud.unitType === 'A10' && !hasBvrRadar ? 'R/F' : 'F';
  const cannonLabel = getWeaponShortKo(hud.cannonWeapon);
  const warProgressPct = Math.round(((hud.warStatus.warProgress + 100) / 200) * 100);
  const showBaseObjective =
    hud.gameMode !== 'TEAM_DEATHMATCH' && hud.gameMode !== 'AIR_SUPERIORITY';

  const blackoutAlpha =
    !isAa && hud.alive && hud.gStamina < 65
      ? Math.min(0.86, ((65 - hud.gStamina) / 65) * 0.86)
      : 0;
  const redoutAlpha =
    !isAa && hud.alive && hud.gLoad < -1.5
      ? Math.min(0.52, (Math.abs(hud.gLoad + 1.5) / 3.0) * 0.52)
      : 0;
  const rwrState = rwrKindBadge(hud.rwrWarningKind);

  return (
    <div className="fixed inset-0 pointer-events-none select-none overflow-hidden text-[#39ff88]">
      {/* Physiological G-LOC Blackout & Redout Screen-Edge Vignette */}
      {blackoutAlpha > 0.01 && (
        <div
          className="fixed inset-0 pointer-events-none z-10"
          style={{
            background: `radial-gradient(circle at center, rgba(3,6,12,0) 24%, rgba(3,6,12,${blackoutAlpha.toFixed(3)}) 86%)`,
          }}
        />
      )}
      {redoutAlpha > 0.01 && (
        <div
          className="fixed inset-0 pointer-events-none z-10"
          style={{
            background: `radial-gradient(circle at center, rgba(127,29,29,0) 32%, rgba(153,27,27,${redoutAlpha.toFixed(3)}) 92%)`,
          }}
        />
      )}

      {/* Friendly Runway / Carrier ILS Approach Marker */}
      {!isAa && hud.friendlyRunway && (
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: hud.friendlyRunway.x, top: hud.friendlyRunway.y }}
        >
          <svg width="36" height="36" viewBox="0 0 36 36" className="mx-auto">
            <rect
              x="6"
              y="6"
              width="24"
              height="24"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="1.6"
              strokeDasharray={hud.friendlyRunway.onScreen ? undefined : '4 3'}
            />
            <line x1="18" y1="2" x2="18" y2="10" stroke="#38bdf8" strokeWidth="1.5" />
            <line x1="18" y1="26" x2="18" y2="34" stroke="#38bdf8" strokeWidth="1.5" />
          </svg>
          <div className="font-mono-hud text-[10px] leading-tight text-center mt-0.5 bg-[#09111a]/82 px-1.5 py-0.5 rounded border border-sky-400/50 text-sky-300 whitespace-nowrap tabular-nums">
            ILS · {hud.friendlyRunway.labelKo} · {hud.friendlyRunway.distance}M
          </div>
        </div>
      )}

      {/* Primary Enemy Objective Marker */}
      {hud.enemyBase && showBaseObjective && (
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: hud.enemyBase.x, top: hud.enemyBase.y }}
        >
          <svg width="42" height="42" viewBox="0 0 42 42" className="overflow-visible mx-auto">
            <polygon
              points="21,3 39,21 21,39 3,21"
              fill="none"
              stroke="#fbbf24"
              strokeWidth="1.8"
              strokeDasharray={hud.enemyBase.onScreen ? undefined : '4 3'}
            />
            <rect x="16" y="16" width="10" height="10" fill="none" stroke="#f43f5e" strokeWidth="1.5" />
          </svg>
          <div className="font-mono-hud text-[10px] leading-tight text-center mt-0.5 bg-[#09111a]/82 px-1.5 py-0.5 rounded border border-amber-400/50 text-amber-300 whitespace-nowrap tabular-nums">
            <div className="font-bold tracking-wider">
              {hud.gameMode === 'CARRIER_WARFARE' ? '적 항모/기지' : '적 전략 목표'} · {hud.enemyBase.distance}M · 파괴율 {enemyBaseDestructionPct}%
            </div>
            <div className="h-1 w-24 bg-slate-800 rounded overflow-hidden mt-0.5 mx-auto">
              <div
                className="h-full bg-rose-500"
                style={{ width: `${Math.max(0, 100 - enemyBaseDestructionPct)}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* CCIP Bomb Fall Line & Ballistic Impact Pipper */}
      {hasBombs && hud.ccip && hud.ccip.visible && (
        <>
          {hud.bombFallLine && (
            <svg className="fixed inset-0 w-full h-full pointer-events-none">
              <line
                x1={hud.bombFallLine.x1}
                y1={hud.bombFallLine.y1}
                x2={hud.bombFallLine.x2}
                y2={hud.bombFallLine.y2}
                stroke={hud.bombFallLine.onTarget ? '#39ff88' : hud.bombFallLine.safe ? '#fbbf24' : '#f43f5e'}
                strokeWidth={hud.bombFallLine.onTarget ? '1.8' : '1.4'}
                strokeDasharray={hud.bombFallLine.safe ? undefined : '5 5'}
                strokeOpacity="0.86"
              />
            </svg>
          )}
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: hud.ccip.x, top: hud.ccip.y }}
          >
            {(() => {
              const ccipColor = hud.ccip.onTarget ? '#39ff88' : hud.ccip.safe ? '#fbbf24' : '#f43f5e';
              return (
                <>
                  <svg width="42" height="42" viewBox="0 0 42 42" className="mx-auto">
                    <circle
                      cx="21"
                      cy="21"
                      r="14"
                      fill="none"
                      stroke={ccipColor}
                      strokeWidth={hud.ccip.onTarget ? '2.2' : '1.8'}
                      strokeDasharray={hud.ccip.safe ? undefined : '4 3'}
                    />
                    {hud.ccip.onTarget && (
                      <polygon
                        points="21,11 31,21 21,31 11,21"
                        fill="none"
                        stroke="#39ff88"
                        strokeWidth="1.4"
                      />
                    )}
                    <circle cx="21" cy="21" r="2.4" fill={ccipColor} />
                    <line x1="2" y1="21" x2="10" y2="21" stroke={ccipColor} strokeWidth="1.5" />
                    <line x1="32" y1="21" x2="40" y2="21" stroke={ccipColor} strokeWidth="1.5" />
                    <line x1="21" y1="2" x2="21" y2="10" stroke={ccipColor} strokeWidth="1.5" />
                    <line x1="21" y1="32" x2="21" y2="40" stroke={ccipColor} strokeWidth="1.5" />
                  </svg>
                  <div
                    className={`font-mono-hud text-[9.5px] text-center font-bold tracking-wider whitespace-nowrap tabular-nums ${
                      hud.ccip.onTarget
                        ? 'text-emerald-300'
                        : hud.ccip.safe
                          ? 'text-amber-300'
                          : 'text-rose-400'
                    }`}
                    style={hudShadow}
                  >
                    {!hud.ccip.safe
                      ? '신관 미무장(고도 부족)'
                      : hud.ccip.onTarget
                        ? `명중 예상 · ${getWeaponShortKo(hud.bombKind!)} · ${hud.ccip.distance}M (${hud.ccip.etaSec.toFixed(1)}s)`
                        : `착탄 예상 · ${getWeaponShortKo(hud.bombKind!)} · ${hud.ccip.distance}M (${hud.ccip.etaSec.toFixed(1)}s)`}
                  </div>
                </>
              );
            })()}
          </div>
        </>
      )}

      {/* Collimated Flight Path Marker (Velocity Vector) */}
      {!isAa && hud.flightPath && hud.flightPath.visible && (
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: hud.flightPath.x, top: hud.flightPath.y }}
        >
          <svg width="30" height="30" viewBox="0 0 30 30">
            <circle cx="15" cy="15" r="5" fill="none" stroke={hudColor} strokeWidth="1.6" strokeOpacity="0.95" />
            <line x1="2" y1="15" x2="10" y2="15" stroke={hudColor} strokeWidth="1.6" strokeOpacity="0.95" />
            <line x1="20" y1="15" x2="28" y2="15" stroke={hudColor} strokeWidth="1.6" strokeOpacity="0.95" />
            <line x1="15" y1="4" x2="15" y2="10" stroke={hudColor} strokeWidth="1.6" strokeOpacity="0.95" />
          </svg>
        </div>
      )}

      {/* Target Designator (TD) Boxes, Friendly IFF Chevrons & Lead Pippers */}
      {hud.targets.map((t) => {
        if (t.team === hud.team) {
          const distLabel = t.distance >= 1000 ? `${(t.distance / 1000).toFixed(1)}KM` : `${t.distance}M`;
          return (
            <div
              key={t.id}
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
              style={{ left: t.x, top: t.y }}
            >
              <svg width="24" height="16" viewBox="0 0 24 16" className="mx-auto">
                <polyline
                  points="5,4 12,12 19,4"
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="1.7"
                  strokeOpacity="0.9"
                />
              </svg>
              <div
                className="font-mono-hud text-[9.5px] leading-tight text-center text-sky-300 whitespace-nowrap tabular-nums"
                style={hudShadow}
              >
                {t.callsign} · 아군 · {distLabel}
              </div>
            </div>
          );
        }

        const isRadarTarget = t.id === hud.radarLockedTargetId;
        const isSelected = t.id === hud.selectedTargetId;
        const isGroundTarget = t.id === hud.groundTargetId;
        const isSam = t.kind === 'SAM';
        const isFacility = t.kind === 'FACILITY';
        const distLabel = t.distance >= 1000 ? `${(t.distance / 1000).toFixed(1)}KM` : `${t.distance}M`;
        const strokeColor = t.isLocked
          ? '#ff4d4f'
          : isRadarTarget
            ? '#38bdf8'
            : isSelected || isGroundTarget
              ? '#39ff88'
              : isSam
                ? '#fb923c'
                : isFacility
                  ? '#facc15'
                  : t.onScreen
                    ? '#fbbf24'
                    : '#f97316';
        return (
          <React.Fragment key={t.id}>
            <div
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: t.x, top: t.y }}
            >
              <svg width="42" height="42" viewBox="0 0 42 42" className="overflow-visible mx-auto">
                {t.kind === 'JET' ? (
                  <rect
                    x="7"
                    y="7"
                    width="28"
                    height="28"
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={t.isLocked || isRadarTarget || isSelected ? '2' : '1.4'}
                    strokeDasharray={t.onScreen ? undefined : '3 3'}
                  />
                ) : isSam ? (
                  <polygon
                    points="21,5 36,34 6,34"
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={t.isLocked || isRadarTarget || isSelected ? '2' : '1.5'}
                    strokeDasharray={t.onScreen ? undefined : '3 3'}
                  />
                ) : isFacility ? (
                  <g>
                    <polygon
                      points="21,4 38,21 21,38 4,21"
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={isGroundTarget ? '2.2' : '1.4'}
                      strokeDasharray={t.onScreen ? undefined : '3 3'}
                    />
                    {isGroundTarget && (
                      <circle cx="21" cy="21" r="4" fill="#39ff88" fillOpacity="0.85" />
                    )}
                  </g>
                ) : (
                  <polygon
                    points="21,6 36,21 21,36 6,21"
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={t.isLocked ? '2' : '1.4'}
                    strokeDasharray={t.onScreen ? undefined : '3 3'}
                  />
                )}
                {t.isLocked && (
                  <circle
                    cx="21"
                    cy="21"
                    r="20"
                    fill="none"
                    stroke={isIrLocked ? '#ff4d4f' : '#fbbf24'}
                    strokeWidth="1.6"
                    strokeDasharray={`${Math.round(t.lockProgress * 126)} 126`}
                  />
                )}
                {isRadarTarget && (
                  <rect
                    x="2"
                    y="2"
                    width="38"
                    height="38"
                    fill="none"
                    stroke={isRadarLocked ? '#38bdf8' : '#7dd3fc'}
                    strokeWidth="1.3"
                    strokeDasharray={`${Math.round(t.radarLockProgress * 152)} 152`}
                  />
                )}
              </svg>
              <div
                className={`font-mono-hud text-[10px] leading-tight text-center mt-0.5 whitespace-nowrap tabular-nums ${
                  isSam ? 'text-orange-300' : isGroundTarget ? 'text-emerald-300' : 'text-amber-300'
                }`}
                style={hudShadow}
              >
                <div className="font-bold tracking-wider">
                  {isSam
                    ? `${t.callsign} · SAM 요격`
                    : isFacility
                      ? `${t.callsign}${isGroundTarget ? ' [지상표적]' : ''}`
                      : `${t.callsign} · ${getUnitShortKo(t.unitType)}`}
                </div>
                <div>
                  {distLabel}
                  {t.stealthLowAlt ? ' · 저공은폐' : ''}
                </div>
              </div>
            </div>

            {t.leadVisible && (
              <div
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: t.leadX, top: t.leadY }}
              >
                <svg width="24" height="24" viewBox="0 0 24 24">
                  <circle
                    cx="12"
                    cy="12"
                    r="8"
                    fill="none"
                    stroke={hudColor}
                    strokeWidth="1.4"
                    strokeOpacity="0.92"
                  />
                  <circle cx="12" cy="12" r="1.8" fill={hudColor} />
                </svg>
              </div>
            )}
          </React.Fragment>
        );
      })}

      {/* Center Collimated Fighter HUD Glass */}
      <div className="absolute inset-0 flex items-center justify-center">
        {isAa ? (
          <svg width="280" height="280" viewBox="0 0 280 280" className="opacity-90">
            <circle cx="140" cy="140" r="88" fill="none" stroke={hudColor} strokeWidth="1.2" strokeOpacity="0.45" />
            <circle cx="140" cy="140" r="44" fill="none" stroke={hudColor} strokeWidth="1" strokeDasharray="4 4" strokeOpacity="0.5" />
            <line x1="40" y1="140" x2="122" y2="140" stroke={hudColor} strokeWidth="1.3" strokeOpacity="0.7" />
            <line x1="158" y1="140" x2="240" y2="140" stroke={hudColor} strokeWidth="1.3" strokeOpacity="0.7" />
            <line x1="140" y1="40" x2="140" y2="122" stroke={hudColor} strokeWidth="1.3" strokeOpacity="0.7" />
            <line x1="140" y1="158" x2="140" y2="240" stroke={hudColor} strokeWidth="1.3" strokeOpacity="0.7" />
            <circle cx="140" cy="140" r="2.5" fill="#fbbf24" />
            {hud.hitFlash > 0.05 && (
              <g stroke="#fbbf24" strokeWidth="2.2" strokeOpacity={hud.hitFlash}>
                <line x1="124" y1="124" x2="133" y2="133" />
                <line x1="156" y1="124" x2="147" y2="133" />
                <line x1="124" y1="156" x2="133" y2="147" />
                <line x1="156" y1="156" x2="147" y2="147" />
              </g>
            )}
          </svg>
        ) : (
          <div className="relative w-[560px] h-[390px] flex items-center justify-center font-mono-hud tabular-nums" style={hudShadow}>
            {/* Left Vertical Airspeed Ladder (KTS) */}
            <div className="absolute left-0 top-1/2 -translate-y-1/2 w-24 h-64 overflow-hidden">
              <svg viewBox="0 0 96 256" className="w-full h-full">
                <line x1="76" y1="16" x2="76" y2="240" stroke={hudColor} strokeWidth="1.2" strokeOpacity="0.7" />
                {speedTicks.map((t) => {
                  const y = 128 + t.dy;
                  if (y < 14 || y > 242) return null;
                  return (
                    <g key={t.val}>
                      <line
                        x1={t.major ? 62 : 68}
                        y1={y}
                        x2="76"
                        y2={y}
                        stroke={hudColor}
                        strokeWidth={t.major ? 1.4 : 1}
                        strokeOpacity="0.78"
                      />
                      {t.major && Math.abs(y - 128) > 16 && (
                        <text
                          x="58"
                          y={y + 3}
                          fill={hudColor}
                          fillOpacity="0.78"
                          fontSize="9.5"
                          textAnchor="end"
                        >
                          {t.val}
                        </text>
                      )}
                    </g>
                  );
                })}
                <polygon
                  points="10,116 66,116 74,128 66,140 10,140"
                  fill="rgba(9,17,26,0.72)"
                  stroke={hudColor}
                  strokeWidth="1.5"
                />
                <text x="62" y="132" fill={hudColor} fontSize="13" fontWeight="700" textAnchor="end">
                  {hud.speedKnots}
                </text>
              </svg>
              <div className="absolute bottom-0 left-1 text-[10px] leading-tight text-[#39ff88] whitespace-nowrap">
                <div>M {hud.mach.toFixed(2)} · α {hud.aoaDeg.toFixed(1)}°</div>
                <div className={hud.gLoad >= hud.maxPosG * 0.78 || hud.gLoad < -1 ? 'text-amber-300 font-bold' : ''}>
                  G {hud.gLoad.toFixed(1)} / {hud.peakG.toFixed(1)}
                </div>
                <div className="text-sky-300 font-bold">{masterModeLabel(hud.masterMode)}</div>
              </div>
            </div>

            {/* Center Horizon-Synced Pitch Ladder, Roll Arc & Seeker Rings */}
            <svg width="340" height="340" viewBox="0 0 340 340" className="overflow-visible">
              <defs>
                <clipPath id="fighterPitchClip">
                  <rect
                    x="44"
                    y={hud.cameraMode === 'COCKPIT' ? '54' : '68'}
                    width="252"
                    height={hud.cameraMode === 'COCKPIT' ? '232' : '168'}
                  />
                </clipPath>
              </defs>

              {/* Top Bank / Roll Scale Arc */}
              <g stroke={hudColor} strokeOpacity="0.65">
                {[-45, -30, -15, 0, 15, 30, 45].map((ang) => {
                  const rad = ((ang - 90) * Math.PI) / 180;
                  const r1 = 128;
                  const r2 = ang === 0 || Math.abs(ang) === 30 ? 136 : 133;
                  return (
                    <line
                      key={ang}
                      x1={170 + Math.cos(rad) * r1}
                      y1={170 + Math.sin(rad) * r1}
                      x2={170 + Math.cos(rad) * r2}
                      y2={170 + Math.sin(rad) * r2}
                      strokeWidth={ang === 0 ? 1.8 : 1.1}
                    />
                  );
                })}
                <g transform={`rotate(${Math.max(-60, Math.min(60, -hud.rollDeg))} 170 170)`}>
                  <polygon points="170,45 165,53 175,53" fill={hudColor} stroke="none" />
                </g>
              </g>

              {/* Horizon-Synchronized Pitch Ladder */}
              <g clipPath="url(#fighterPitchClip)">
                <g transform={`rotate(${-hud.rollDeg} 170 170) translate(0 ${(hud.pitchDeg * 3.1).toFixed(1)})`}>
                  {[-40, -30, -20, -10, 0, 10, 20, 30, 40].map((deg) => {
                    const y = 170 - deg * 3.1;
                    const isZero = deg === 0;
                    const isNeg = deg < 0;
                    return (
                      <g
                        key={deg}
                        stroke={hudColor}
                        strokeOpacity={hud.cameraMode === 'COCKPIT' ? (isZero ? 0.85 : 0.56) : isZero ? 0.72 : 0.42}
                      >
                        <line
                          x1={isZero ? 68 : 106}
                          y1={y}
                          x2={146}
                          y2={y}
                          strokeWidth={isZero ? 1.6 : 1.15}
                          strokeDasharray={isNeg ? '5 3' : undefined}
                        />
                        <line
                          x1={194}
                          y1={y}
                          x2={isZero ? 272 : 234}
                          y2={y}
                          strokeWidth={isZero ? 1.6 : 1.15}
                          strokeDasharray={isNeg ? '5 3' : undefined}
                        />
                        {!isZero && (
                          <>
                            <line
                              x1="106"
                              y1={y}
                              x2="106"
                              y2={isNeg ? y - 6 : y + 6}
                              strokeWidth="1.15"
                            />
                            <line
                              x1="234"
                              y1={y}
                              x2="234"
                              y2={isNeg ? y - 6 : y + 6}
                              strokeWidth="1.15"
                            />
                            <text
                              x="98"
                              y={y + 3}
                              fill={hudColor}
                              fillOpacity="0.72"
                              fontSize="8.5"
                              textAnchor="end"
                              stroke="none"
                            >
                              {deg}
                            </text>
                            <text
                              x="242"
                              y={y + 3}
                              fill={hudColor}
                              fillOpacity="0.72"
                              fontSize="8.5"
                              textAnchor="start"
                              stroke="none"
                            >
                              {deg}
                            </text>
                          </>
                        )}
                      </g>
                    );
                  })}
                </g>
              </g>

              <polyline
                points="154,170 163,170 170,177 177,170 186,170"
                fill="none"
                stroke={hudColor}
                strokeWidth="1.6"
              />
              <circle cx="170" cy="170" r="2.2" fill="none" stroke={hudColor} strokeWidth="1.4" />

              {hud.maxMissiles > 0 && (
                <circle
                  cx="170"
                  cy="170"
                  r="62"
                  fill="none"
                  stroke={isIrLocked ? '#ff4d4f' : hudColor}
                  strokeWidth="1.1"
                  strokeDasharray="4 6"
                  strokeOpacity={hud.lockedTargetId ? 0.85 : 0.25}
                />
              )}

              {hasBvrRadar && (
                <circle
                  cx="170"
                  cy="170"
                  r="86"
                  fill="none"
                  stroke={isRadarLocked ? '#38bdf8' : '#7dd3fc'}
                  strokeWidth="1.1"
                  strokeDasharray="8 6"
                  strokeOpacity={hud.radarLockedTargetId ? 0.85 : 0.22}
                />
              )}

              {hud.hitFlash > 0.05 && (
                <g stroke="#fbbf24" strokeWidth="2.3" strokeOpacity={hud.hitFlash}>
                  <line x1="154" y1="154" x2="163" y2="163" />
                  <line x1="186" y1="154" x2="177" y2="163" />
                  <line x1="154" y1="186" x2="163" y2="177" />
                  <line x1="186" y1="186" x2="177" y2="177" />
                </g>
              )}
            </svg>

            {/* Right Vertical Altitude Ladder + DLZ */}
            <div className="absolute right-0 top-1/2 -translate-y-1/2 w-28 h-64 overflow-hidden">
              <svg viewBox="0 0 112 256" className="w-full h-full">
                <line x1="20" y1="16" x2="20" y2="240" stroke={hudColor} strokeWidth="1.2" strokeOpacity="0.7" />
                {altTicks.map((t) => {
                  const y = 128 + t.dy;
                  if (y < 14 || y > 242) return null;
                  return (
                    <g key={t.val}>
                      <line
                        x1="20"
                        y1={y}
                        x2={t.major ? 34 : 28}
                        y2={y}
                        stroke={hudColor}
                        strokeWidth={t.major ? 1.4 : 1}
                        strokeOpacity="0.78"
                      />
                      {t.major && Math.abs(y - 128) > 16 && (
                        <text
                          x="38"
                          y={y + 3}
                          fill={hudColor}
                          fillOpacity="0.78"
                          fontSize="9.5"
                          textAnchor="start"
                        >
                          {t.val}
                        </text>
                      )}
                    </g>
                  );
                })}
                <polygon
                  points="22,128 30,116 92,116 92,140 30,140"
                  fill="rgba(9,17,26,0.72)"
                  stroke={hudColor}
                  strokeWidth="1.5"
                />
                <text x="86" y="132" fill={hudColor} fontSize="13" fontWeight="700" textAnchor="end">
                  {hud.altitudeMeters}
                </text>

                {hud.dlz && (
                  <g transform="translate(97, 52)">
                    <line x1="6" y1="0" x2="6" y2="120" stroke={hudColor} strokeOpacity="0.45" strokeWidth="1.4" />
                    <line x1="0" y1="4" x2="12" y2="4" stroke={hudColor} strokeWidth="1.6" />
                    <rect
                      x="3"
                      y={120 - (hud.dlz.rNe / Math.max(1, hud.dlz.rMax)) * 116}
                      width="6"
                      height={Math.max(4, ((hud.dlz.rNe - hud.dlz.rMin) / Math.max(1, hud.dlz.rMax)) * 116)}
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="1.3"
                    />
                    {(() => {
                      const norm = Math.max(0, Math.min(1, hud.dlz.range / Math.max(1, hud.dlz.rMax)));
                      const cy = 120 - norm * 116;
                      return (
                        <polygon
                          points={`0,${cy} -7,${cy - 4} -7,${cy + 4}`}
                          fill={hud.dlz.inRange ? '#fbbf24' : '#94a3b8'}
                        />
                      );
                    })()}
                  </g>
                )}
              </svg>
              <div className="absolute bottom-0 right-1 text-right text-[10px] leading-tight">
                <div className={hud.stealthLowAlt ? 'text-cyan-300 font-bold' : 'text-[#39ff88]'}>
                  AGL {hud.aglMeters}M
                </div>
                <div>VSI {hud.vsiMps >= 0 ? `+${hud.vsiMps}` : hud.vsiMps}</div>
                {hud.dlz && (
                  <div className={hud.dlz.inRange ? 'text-amber-300 font-bold' : 'text-slate-300'}>
                    Vc {hud.dlz.closureKt >= 0 ? `+${hud.dlz.closureKt}` : hud.dlz.closureKt} · {hud.dlz.aspect}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Centered Hit / Critical / Kill Banner */}
      {hud.combatBanner && (
        <div
          className="absolute top-[64%] left-1/2 -translate-x-1/2 text-center font-mono-hud pointer-events-none"
          style={{ opacity: Math.min(1, hud.combatBanner.alpha), ...hudShadow }}
        >
          <div
            className={`text-sm font-bold tracking-[0.2em] ${
              hud.combatBanner.tone === 'kill'
                ? 'text-rose-400'
                : hud.combatBanner.tone === 'base'
                  ? 'text-amber-300'
                  : 'text-emerald-300'
            }`}
          >
            {hud.combatBanner.text}
          </div>
          {hud.combatBanner.subtext && (
            <div className="text-[11px] text-slate-100 tracking-wider mt-0.5">
              {hud.combatBanner.subtext}
            </div>
          )}
        </div>
      )}

      {/* Top-Left Pilot, Flight & Special Systems Status */}
      <div
        className={`absolute flex flex-col gap-0.5 font-mono-hud tabular-nums ${
          touchMode ? 'text-[10px] max-w-[44vw]' : 'top-3 left-4 gap-1'
        }`}
        style={{
          ...hudShadow,
          ...(touchMode
            ? {
                top: 'calc(env(safe-area-inset-top, 0px) + 6px)',
                left: 'calc(env(safe-area-inset-left, 0px) + 10px)',
              }
            : {}),
        }}
      >
        <div className={`flex items-center gap-1.5 flex-wrap ${touchMode ? 'text-[10px]' : 'gap-2 text-xs'}`}>
          <span className={hud.team === 'BLUE' ? 'text-sky-400 font-bold' : 'text-rose-400 font-bold'}>
            {hud.callsign}
          </span>
          <span className="text-slate-100 font-semibold">[{getUnitShortKo(hud.unitType)}]</span>
          {!touchMode && (
            <span className="text-cyan-300 text-[10px] font-bold">
              · {hud.tacticalRoleKo || specs.classLabelKo}
            </span>
          )}
          <span className={`text-slate-300 ${touchMode ? 'text-[9.5px]' : 'text-[11px]'}`}>
            {hud.kills}K/{hud.deaths}D
          </span>
        </div>

        {!isAa ? (
          <div className={`flex flex-col font-bold tracking-wide mt-0.5 ${touchMode ? 'text-[9.5px] leading-[1.25]' : 'text-[11px] leading-[1.35]'}`}>
            <div>
              <span className="text-slate-300 mr-1.5">추력</span>
              <span className={hud.engineFlameout ? 'text-rose-400' : hud.afterburner ? 'text-rose-400' : 'text-[#39ff88]'}>
                {hud.engineFlameout
                  ? 'OUT'
                  : hud.vtolHover
                    ? `VTOL ${thrPct}%`
                    : hud.afterburner
                      ? 'WEP (AB)'
                      : `${thrPct}%`}
              </span>
              {!touchMode && (
                <span className="text-slate-400 text-[10px] ml-2">
                  EGT {Math.round(hud.engineTemp)}°C
                </span>
              )}
            </div>
            <div>
              <span className="text-slate-300 mr-1.5">{touchMode ? '속도' : '대기속'}</span>
              <span className="text-cyan-300">
                {touchMode
                  ? `${hud.iasSpeedKmh} km/h · ${hud.altitudeMeters}m`
                  : `IAS ${hud.iasSpeedKnots} KTS (${hud.iasSpeedKmh} km/h)`}
              </span>
              {!touchMode && (
                <span className={`ml-2 text-[10px] ${hud.gStamina < 35 ? 'text-rose-400' : hud.gStamina < 65 ? 'text-amber-300' : 'text-emerald-300'}`}>
                  G-체력 {Math.round(hud.gStamina)}%
                </span>
              )}
            </div>
            <div>
              <span className="text-slate-300 mr-1.5">연료</span>
              <span className={hud.bingoFuel ? 'text-rose-400' : hud.fuelPct <= 40 ? 'text-amber-300' : 'text-[#39ff88]'}>
                {touchMode ? `${hud.fuelPct}%` : `${hud.fuelPct}% (${hud.fuelKg}/${hud.maxFuelKg} kg)`}
              </span>
              <span className="text-slate-300 ml-2">HP</span>
              <span className={hpPct <= 40 ? 'text-rose-400 ml-1' : 'text-emerald-300 ml-1'}>{hpPct}%</span>
              {hud.fuelLeaking && (
                <span className="ml-1.5 text-rose-400 text-[9.5px]">누출!</span>
              )}
            </div>

            {/* Subsystem Component Integrity SVG & Part Percentages (desktop full view) */}
            {!touchMode && (
            <div className="mt-1 flex items-center gap-2 bg-[#09111a]/75 border border-slate-700/70 rounded px-2 py-1 w-fit">
              <svg width="64" height="52" viewBox="0 0 64 52" className="shrink-0">
                {/* Fuselage / Fuel Tank */}
                <polygon
                  points="32,3 36,15 36,41 32,46 28,41 28,15"
                  fill={partStatusColor(hud.parts.fuelTank)}
                  fillOpacity="0.26"
                  stroke={partStatusColor(hud.parts.fuelTank)}
                  strokeWidth="1.3"
                />
                {/* Main Wings */}
                <polygon
                  points="28,18 4,31 4,35 28,29"
                  fill={partStatusColor(hud.parts.wing)}
                  fillOpacity="0.32"
                  stroke={partStatusColor(hud.parts.wing)}
                  strokeWidth="1.3"
                />
                <polygon
                  points="36,18 60,31 60,35 36,29"
                  fill={partStatusColor(hud.parts.wing)}
                  fillOpacity="0.32"
                  stroke={partStatusColor(hud.parts.wing)}
                  strokeWidth="1.3"
                />
                {/* Control Surfaces (Ailerons / Elevons highlight) */}
                <line x1="8" y1="34" x2="25" y2="30" stroke={partStatusColor(hud.parts.controls)} strokeWidth="2.1" />
                <line x1="56" y1="34" x2="39" y2="30" stroke={partStatusColor(hud.parts.controls)} strokeWidth="2.1" />
                {/* Tailplanes */}
                <polygon
                  points="29,39 17,48 17,50 29,45"
                  fill={partStatusColor(hud.parts.tail)}
                  fillOpacity="0.32"
                  stroke={partStatusColor(hud.parts.tail)}
                  strokeWidth="1.2"
                />
                <polygon
                  points="35,39 47,48 47,50 35,45"
                  fill={partStatusColor(hud.parts.tail)}
                  fillOpacity="0.32"
                  stroke={partStatusColor(hud.parts.tail)}
                  strokeWidth="1.2"
                />
                {/* Engine Exhaust Core */}
                <rect
                  x="29"
                  y="43"
                  width="6"
                  height="6"
                  rx="1"
                  fill={partStatusColor(hud.parts.engine)}
                />
                {/* Landing Gear Nodes */}
                <circle cx="32" cy="11" r="2" fill={partStatusColor(hud.parts.gear)} />
                <circle cx="23" cy="29" r="2" fill={partStatusColor(hud.parts.gear)} />
                <circle cx="41" cy="29" r="2" fill={partStatusColor(hud.parts.gear)} />
              </svg>
              <div className="grid grid-cols-2 gap-x-2.5 gap-y-0.5 text-[9.5px] leading-tight">
                {ALL_AIRCRAFT_PARTS.map((part) => {
                  const val = Math.round(hud.parts[part] ?? 100);
                  return (
                    <div key={part} className="flex items-center justify-between gap-1.5">
                      <span className="text-slate-400">{PART_LABELS_KO[part]}</span>
                      <span
                        className="font-bold"
                        style={{ color: partStatusColor(val) }}
                      >
                        {val}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
            )}

            {!touchMode && (
            <>
            <div className="flex flex-col text-[10.5px] mt-0.5">
              <span>
                <span className="text-slate-300 mr-1.5">기관포:</span>
                <span className="text-[#39ff88]">{cannonLabel}</span>
              </span>
              {hud.maxMissiles > 0 && (
                <span>
                  <span className="text-slate-300 mr-1.5">{getWeaponShortKo(hud.irMissileKind)}:</span>
                  <span className="text-amber-200">{hud.missiles}/{hud.maxMissiles}발</span>
                </span>
              )}
              {hasBvrRadar && hud.radarMissileKind && (
                <span>
                  <span className="text-slate-300 mr-1.5">{getWeaponShortKo(hud.radarMissileKind)}:</span>
                  <span className="text-sky-300">{hud.radarMissiles}/{hud.maxRadarMissiles}발</span>
                </span>
              )}
              {hasBombs && hud.bombKind && (
                <span>
                  <span className="text-slate-300 mr-1.5">{getWeaponShortKo(hud.bombKind)}:</span>
                  <span className="text-amber-300">{hud.bombs}/{hud.maxBombs}발</span>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] mt-0.5">
              <span className={hud.gearDown ? 'text-sky-300' : 'text-slate-400'}>
                [G] {hud.gearDown ? '착륙장치 하강' : '착륙장치 격납'}
              </span>
              {hud.vtolCapable && (
                <span className={hud.vtolHover ? 'text-emerald-300' : 'text-amber-300'}>
                  [H] {hud.vtolHover ? 'VTOL 활성' : 'VTOL 대기'}
                </span>
              )}
              {specs.swingWing && (
                <span className="text-cyan-300">가변익 {Math.round(hud.wingSweep * 100)}%</span>
              )}
              <span className="text-slate-400">[T] 공중 · [V] 지상표적</span>
            </div>

            {hud.awacsLinked && (
              <div className="flex items-center gap-1 text-[10.5px] text-sky-300 mt-0.5">
                <Radar className="w-3 h-3" />
                <span>AWACS 전구 레이더 데이터링크 활성</span>
              </div>
            )}
            {hud.carrierArrested && (
              <div className="text-[10.5px] text-amber-300 mt-0.5">
                항공모함 어레스팅 와이어 착함 정지
              </div>
            )}
            {hud.stealthLowAlt && (
              <div className="text-[10px] text-cyan-300 tracking-wider mt-0.5">
                [초저고도 레이더 스텔스 활성]
              </div>
            )}
            </>
            )}
          </div>
        ) : (
          <div className="flex flex-col text-[12px] leading-[1.35] font-bold tracking-wide mt-0.5">
            <div>
              <span className="text-slate-300 mr-2">속도</span>
              <span className="text-[#39ff88]">{hud.speedMph} mph</span>
            </div>
            <div>
              <span className="text-slate-300 mr-2">포탑</span>
              <span className="text-[#39ff88]">
                방위 {String(hud.turretAzimuthDeg).padStart(3, '0')}° · 고각 {hud.turretElevationDeg}°
              </span>
            </div>
            <div>
              <span className="text-slate-300 mr-2">{getWeaponShortKo('SAM')}</span>
              <span className="text-amber-200">{hud.missiles}/{hud.maxMissiles}발</span>
              <span className="text-slate-300 ml-2">{hud.aaZoom ? '2.5배율 조준' : '1.0배율 광각'}</span>
            </div>
          </div>
        )}

        <div className="mt-0.5 flex items-center gap-2 text-[10px] tracking-wider">
          <span className="flex items-center gap-1 text-amber-300 font-bold">
            <Coins className="w-3 h-3" />
            <span>{hud.pilotCredits.toLocaleString()} CR</span>
          </span>
          {hud.sessionCreditsEarned > 0 && (
            <span className="text-emerald-300 font-bold">
              (+{hud.sessionCreditsEarned.toLocaleString()})
            </span>
          )}
        </div>

        {!touchMode && (
          <div className={`mt-0.5 text-[10px] tracking-wider ${hud.pointerLocked ? 'text-emerald-300' : 'text-amber-300'}`}>
            {hud.pointerLocked ? '마우스 고정됨 · ESC 해제' : '화면 클릭 시 마우스 조종 잠금'}
          </div>
        )}
      </div>

      {/* Top-Center Compass Tape, War Progression, Sectors & Facilities */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 flex flex-col items-center font-mono-hud ${
          touchMode ? 'gap-0.5 max-w-[44vw]' : 'top-2 gap-1 max-w-[560px]'
        }`}
        style={
          touchMode
            ? { top: 'calc(env(safe-area-inset-top, 0px) + 34px)' }
            : undefined
        }
      >
        {!touchMode && (
        <div className="relative w-72 h-6 overflow-hidden border-b border-[#39ff88]/50" style={hudShadow}>
          <div className="absolute left-1/2 top-0 -translate-x-1/2 text-[9px] text-amber-300 font-bold">
            ▼ {String(compassCenter).padStart(3, '0')}°
          </div>
          {compassTicks.map((tick) => (
            <div
              key={tick.deg}
              className="absolute bottom-0 flex flex-col items-center -translate-x-1/2"
              style={{ left: `calc(50% + ${tick.offsetPx.toFixed(1)}px)` }}
            >
              {tick.label && (
                <span className="text-[9px] font-bold text-[#39ff88] leading-none mb-0.5">
                  {tick.label}
                </span>
              )}
              <div className={`w-px bg-[#39ff88]/75 ${tick.label ? 'h-2' : 'h-1'}`} />
            </div>
          ))}
        </div>
        )}

        {/* Score & War Progress Tug-of-War Bar */}
        <div
          className={`bg-[#09111a]/86 border border-slate-700/75 rounded flex flex-col tabular-nums ${
            touchMode ? 'px-2 py-0.5 gap-0.5 w-full min-w-[168px]' : 'px-3 py-1 gap-1 w-full min-w-[380px]'
          }`}
        >
          <div className={`flex items-center justify-between whitespace-nowrap ${touchMode ? 'gap-2 text-[9.5px]' : 'gap-3 text-[11px]'}`}>
            <span className="text-sky-400 font-bold">
              B {hud.blueScore}{touchMode ? '' : `/${hud.scoreLimit}`}
            </span>
            <span className={`text-slate-200 tracking-wider truncate ${touchMode ? 'text-[9px]' : 'text-[10px]'}`}>
              {touchMode
                ? `${String(compassCenter).padStart(3, '0')}° · ${modeMeta.shortKo}`
                : `${modeMeta.shortKo} · ${mapSpec.nameKo} · ${weatherLabelKo(hud.weather)}/${timeOfDayLabelKo(hud.timeOfDay)} · AI:${aiDifficultyLabelKo(hud.aiDifficulty)} · ${hud.connectionStatus === 'connected' ? `${hud.pingMs}MS` : hud.connectionStatus.toUpperCase()}`}
            </span>
            <span className="text-rose-400 font-bold">
              R {hud.redScore}{touchMode ? '' : `/${hud.scoreLimit}`}
            </span>
          </div>
          {hud.gameMode === 'SURVIVAL' && (
            <div className="flex items-center justify-center gap-2 text-[10px] bg-amber-950/75 border border-amber-500/50 text-amber-200 px-2 py-0.5 rounded font-bold">
              <span>SURVIVAL · WAVE {Math.max(1, hud.survivalWave)} / 5</span>
              <span>·</span>
              <span>잔여 적기 {hud.survivalEnemiesLeft}기</span>
            </div>
          )}
          <div className="flex items-center gap-2 text-[9.5px]">
            <span className="text-sky-300 font-bold w-12 text-right">{hud.warStatus.blueWarPoints}</span>
            <div className="flex-1 h-1.5 bg-rose-900/70 rounded overflow-hidden border border-slate-700/60">
              <div
                className="h-full bg-sky-400 transition-[width] duration-200"
                style={{ width: `${Math.max(4, Math.min(96, warProgressPct))}%` }}
              />
            </div>
            <span className="text-rose-300 font-bold w-12">{hud.warStatus.redWarPoints}</span>
          </div>
        </div>

        {/* Capture Sectors & Strategic Facility Status Row */}
        {!touchMode && (hud.sectors.length > 0 || facilityBadges.length > 0) && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 bg-[#09111a]/84 border border-slate-700/70 px-2.5 py-1 rounded text-[10px] tabular-nums">
            {hud.sectors.map((sec) => (
              <span
                key={sec.id}
                className={`px-1.5 py-0.5 rounded border font-bold whitespace-nowrap ${
                  sec.owner === 'BLUE'
                    ? 'bg-sky-950/80 border-sky-400/70 text-sky-200'
                    : sec.owner === 'RED'
                      ? 'bg-rose-950/80 border-rose-400/70 text-rose-200'
                      : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                {sec.label} {sec.owner === 'BLUE' ? '아군' : sec.owner === 'RED' ? '적군' : '중립'}
              </span>
            ))}
            {facilityBadges.map((fb) => (
              <span
                key={fb.label}
                className={`px-1.5 py-0.5 rounded border whitespace-nowrap ${
                  fb.ok
                    ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
                    : 'bg-rose-950/80 border-rose-500/70 text-rose-300 line-through'
                }`}
              >
                {fb.label}
              </span>
            ))}
          </div>
        )}

        {!touchMode && hud.runways.length > 0 && (
          <div className="flex items-center gap-2 bg-[#09111a]/82 border border-slate-700/70 px-2.5 py-0.5 rounded text-[9.5px] tabular-nums whitespace-nowrap">
            <span className="text-slate-400 font-bold">기지 파괴율</span>
            {hud.runways.map((rw) => (
              <div key={rw.id} className="flex items-center gap-1 whitespace-nowrap">
                <span className={rw.team === 'BLUE' ? 'text-sky-300' : 'text-rose-300'}>
                  {rw.team === 'BLUE' ? 'B' : 'R'}-{rw.isCarrier ? '항모' : rw.isMain ? '본' : '전진'}
                </span>
                <div className="w-8 h-1.5 bg-slate-800 rounded overflow-hidden">
                  <div
                    className={
                      rw.destructionPct >= 75
                        ? 'h-full bg-rose-500'
                        : rw.destructionPct >= 35
                          ? 'h-full bg-amber-400'
                          : 'h-full bg-emerald-400'
                    }
                    style={{ width: `${rw.destructionPct}%` }}
                  />
                </div>
                <span className={rw.destructionPct >= 100 ? 'text-rose-400 font-bold' : 'text-slate-200'}>
                  {rw.destructionPct}%
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Top-Right Live Shootdown Feed */}
      <div
        className={`absolute flex flex-col items-end gap-1 font-mono-hud ${
          touchMode ? 'text-[9px] top-12 right-2' : 'top-3 right-4 text-[11px]'
        }`}
      >
        {hud.killFeed.slice(0, touchMode ? 2 : 5).map((k) => (
          <div
            key={k.id}
            className="bg-[#09111a]/82 border border-slate-700/70 px-2 py-0.5 rounded flex items-center gap-1"
          >
            <span className={k.killerTeam === 'BLUE' ? 'text-sky-400' : 'text-rose-400'}>
              {k.killerCallsign}
            </span>
            <span className="text-amber-300 text-[9px]">[{getWeaponShortKo(k.weapon)}]</span>
            <span className={k.victimTeam === 'BLUE' ? 'text-sky-400' : 'text-rose-400'}>
              {k.victimCallsign}
            </span>
            {!touchMode && k.victimUnitType && (
              <span className="text-slate-400 text-[10px]">({getUnitShortKo(k.victimUnitType)})</span>
            )}
          </div>
        ))}
      </div>

      {/* Center-Top Alerts */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 font-mono-hud ${
          touchMode ? 'top-[76px] max-w-[78vw] text-center' : 'top-32'
        }`}
      >
        {!isAa && hud.refueling && hud.alive && (
          <div className="flex items-center gap-2 bg-emerald-950/92 border border-emerald-400 text-emerald-100 px-3.5 py-1 rounded text-xs font-bold tracking-wider">
            <Fuel className="w-3.5 h-3.5 text-emerald-300" />
            <span>
              {hud.onGround
                ? `활주로·갑판 보급 중 · 연료 ${hud.fuelPct}% · 기체 ${hpPct}% · 무장 재장전`
                : `KC-135 공중 급유 중 · 연료 ${hud.fuelPct}%`}
            </span>
          </div>
        )}

        {!isAa && hud.onGround && hud.takeoffBlocked && hud.alive && (
          <div className="bg-rose-950/95 border border-rose-500 text-rose-100 px-3.5 py-1 rounded text-xs font-bold tracking-wider">
            {hud.vtolCapable
              ? '활주로 파괴됨 — [H] 키로 VTOL 수직 이륙 가능 · 또는 [ESC] 기지 변경'
              : '활주로 파괴됨 — 이륙 및 보급 불가! [ESC]에서 타 활주로 또는 대공 차량으로 전환'}
          </div>
        )}

        {!isAa && hud.onGround && !hud.takeoffBlocked && !hud.refueling && hud.alive && (
          <div className={`bg-[#09111a]/88 border border-sky-400/70 text-sky-200 px-3 py-1 rounded font-bold tracking-wider ${touchMode ? 'text-[10px]' : 'text-xs'}`}>
            {touchMode
              ? hud.vtolCapable
                ? '이륙 대기 — 쓰로틀 상승 또는 상단 VTOL 버튼'
                : hud.speedKnots < rotateTargetKts
                  ? `활주 이륙 — 좌측 쓰로틀을 올리세요 (${hud.speedKnots}/${rotateTargetKts + 5} KTS)`
                  : '이륙 속도 도달 — 조종간을 움직여 이륙'
              : hud.vtolCapable
                ? '이륙 대기 — [W/Shift] 활주 이륙 또는 [H] VTOL 수직 이착륙'
                : hud.speedKnots < rotateTargetKts
                  ? `활주로 이륙 — Shift 추력 유지 가속 (${hud.speedKnots}/${rotateTargetKts + 5} KTS) · Ctrl 추력 감소(정지 시 보급)`
                  : '이륙 속도 도달 — S 키로 기수를 드세요'}
          </div>
        )}

        {!isAa && hud.alive && (hud.stallWarning || hud.stalled) && (
          <div className="flex items-center gap-1.5 bg-rose-950/95 border border-rose-400 text-rose-100 px-3.5 py-1 rounded text-xs font-bold tracking-widest">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-300" />
            <span>
              {touchMode
                ? 'STALL · 실속 경보 — 쓰로틀 ↑ / 기수 하강'
                : `STALL · 실속 경보 — 추력 유지 증가(Shift) / 기수 하강${hud.vtolCapable ? ' · [H] VTOL' : ''}`}
            </span>
          </div>
        )}

        {!isAa && hud.alive && hud.gStamina < 25 && (
          <div className="bg-rose-950/95 border border-rose-500 text-rose-100 px-3.5 py-1 rounded text-xs font-bold tracking-widest">
            G-LOC 임박 (고중력 기동 한계) — 조종간 완화 필요
          </div>
        )}

        {!isAa && hud.alive && !hud.onGround && hud.gearDown && hud.aglMeters > 45 && !hud.vtolHover && (
          <div className="bg-sky-950/90 border border-sky-400/70 text-sky-200 px-3 py-1 rounded text-[11px] font-bold tracking-wider">
            {touchMode ? 'GEAR 버튼으로 착륙장치 격납' : '[G] 착륙장치 격납 — 항력 감소'}
          </div>
        )}

        {!isAa && hud.alive && hud.engineFlameout && (
          <div className="bg-rose-950/95 border border-rose-500 text-rose-100 px-3.5 py-1 rounded text-xs font-bold tracking-widest">
            엔진 정지 (연료 고갈) — {touchMode ? 'GEAR 하강 후' : '[G] 착륙장치 하강 후'} 아군 활주로 비상 착륙
          </div>
        )}

        {!isAa && hud.alive && !hud.engineFlameout && hud.bingoFuel && !hud.refueling && (
          <div className="flex items-center gap-1.5 bg-amber-950/92 border border-amber-400 text-amber-100 px-3.5 py-1 rounded text-xs font-bold tracking-wider">
            <PlaneLanding className="w-3.5 h-3.5 text-amber-300" />
            <span>BINGO FUEL ({hud.fuelPct}%) — 아군 활주로 착륙 또는 KC-135 공중급유 권장</span>
          </div>
        )}

        {!touchMode && hasBombs && !hud.onGround && hud.alive && showBaseObjective && (
          <div className="bg-[#09111a]/78 border border-amber-500/50 text-amber-200 px-3 py-1 rounded text-[11px] tracking-wider">
            [V] 지상표적 전환 · [{bombButtonKey}] {getWeaponShortKo(hud.bombKind!)} 투하 ({hud.bombs}발)
          </div>
        )}

        {!touchMode && isAa && hud.alive && (
          <div className="bg-[#09111a]/78 border border-emerald-500/40 text-emerald-200 px-3 py-1 rounded text-[11px] tracking-wider">
            WASD 주행 · 마우스 조준 · Space {cannonLabel} · F {getWeaponShortKo('SAM')} · Shift 줌
          </div>
        )}

        {hud.missileWarning ? (
          <div
            className={`flex items-center gap-1.5 px-3 py-1 rounded font-bold tracking-widest border ${
              touchMode ? 'text-[10.5px]' : 'text-xs'
            } ${
              hud.incomingSeeker === 'RADAR'
                ? 'bg-rose-950/92 border-sky-400 text-sky-100'
                : 'bg-rose-950/92 border-rose-500 text-rose-100'
            }`}
          >
            <ShieldAlert className="w-4 h-4 text-rose-400" />
            {hud.incomingSeeker === 'RADAR'
              ? touchMode
                ? 'RWR 미사일 접근 — CHF / ECM'
                : 'RWR [LAUNCH] 레이더 미사일 접근 — [Z] 채프 · [J] ECM · 급기동 회피'
              : touchMode
                ? 'MWS 미사일 접근 — FLR / 급기동'
                : 'MWS [LAUNCH] 적외선 미사일 접근 — [X] 플레어 투하 · 급기동 회피'}
          </div>
        ) : hud.rwrThreats.length > 0 && hud.rwrWarningKind === 'TRACK' ? (
          <div className="flex items-center gap-1.5 px-3.5 py-1 rounded text-xs font-bold tracking-widest border bg-amber-950/90 border-amber-400 text-amber-100">
            <Radio className="w-3.5 h-3.5 text-amber-300" />
            RWR [TRACK] 적 화력관제 레이더 조준 추적 중 — [J] ECM 재밍 / 빔 기동 권장
          </div>
        ) : hud.rwrThreats.length > 0 && hud.rwrWarningKind === 'SCAN' ? (
          <div className="flex items-center gap-1.5 px-3 py-0.5 rounded text-[11px] font-bold tracking-wider border bg-cyan-950/85 border-cyan-500/70 text-cyan-200">
            <Radar className="w-3.5 h-3.5 text-cyan-300" />
            RWR [SCAN] 원거리 적 탐색 레이더 조사 감지
          </div>
        ) : null}

        {hud.terrainWarning && (
          <div className="bg-amber-950/90 border border-amber-500 text-amber-200 px-3 py-1 rounded text-xs font-bold tracking-widest">
            지형 경보 — 기수를 올리세요
          </div>
        )}

        {(isIrLocked || isRadarLocked) && (
          <div className="flex items-center gap-2">
            {isIrLocked && hud.lockedTargetCallsign && (
              <div className="flex items-center gap-1.5 bg-emerald-950/90 border border-emerald-400 text-emerald-200 px-3 py-1 rounded text-xs font-bold tracking-widest">
                <Crosshair className="w-3.5 h-3.5" />
                {getWeaponShortKo(hud.irMissileKind)} 락온 [{hud.lockedTargetCallsign}] — {irKey} 발사
              </div>
            )}
            {isRadarLocked && hud.radarMissileKind && (
              <div className="flex items-center gap-1.5 bg-sky-950/90 border border-sky-400 text-sky-200 px-3 py-1 rounded text-xs font-bold tracking-widest">
                <Radio className="w-3.5 h-3.5" />
                레이더 락온 · {getWeaponShortKo(hud.radarMissileKind)} — R 발사
              </div>
            )}
          </div>
        )}
      </div>

      {/* Respawn & Killer-Tracking Camera Overlay */}
      {!hud.alive && (
        hud.killCamActive && hud.killerCallsign ? (
          <div className="absolute bottom-24 left-1/2 -translate-x-1/2 pointer-events-none z-20">
            <div className="bg-[#09111a]/88 border border-rose-500/80 px-5 py-2.5 rounded text-center font-mono-hud shadow-lg">
              <div className="flex items-center justify-center gap-2 text-rose-400 text-xs font-bold tracking-widest">
                <span className="inline-block w-2 h-2 rounded-full bg-rose-500" />
                <span>KILL CAM · 격추 전력 추적 중</span>
              </div>
              <div className="text-slate-100 text-sm font-bold mt-1">
                {hud.killerCallsign}
                {hud.killerUnitType ? (
                  <span className="text-amber-300 ml-1.5 font-normal text-xs">
                    ({getUnitNameKo(hud.killerUnitType)})
                  </span>
                ) : null}
                {hud.killerWeapon ? (
                  <span className="text-sky-300 ml-1.5 font-normal text-xs">
                    · {getWeaponShortKo(hud.killerWeapon)}
                  </span>
                ) : null}
              </div>
              <div className="text-slate-300 text-[11px] mt-0.5 tabular-nums">
                {Math.max(0.1, hud.respawnTimer).toFixed(1)}초 후 재출격
                {!isFacOperational('TOWER') && ' (관제탑 파괴 · 지연 적용)'}
              </div>
            </div>
          </div>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="bg-[#09111a]/90 border border-rose-500/70 px-6 py-4 rounded text-center font-mono-hud">
              <div className="text-rose-400 text-sm font-bold tracking-widest">
                {isAa ? '대공 차량 격파됨' : '기체 격추됨'}
              </div>
              <div className="text-slate-200 text-xs mt-1">
                {Math.max(0.1, hud.respawnTimer).toFixed(1)}초 후 재출격
                {!isFacOperational('TOWER') && ' (관제탑 파괴 · 지연 적용)'}
              </div>
            </div>
          </div>
        )
      )}

      {/* Bottom-Left Realistic AN/APG Fire-Control Radar MFD + Circular RWR (desktop only) */}
      {!touchMode && (
      <div className="absolute bottom-4 left-4 flex items-end gap-3">
        {(() => {
          const activeTargetId = hud.radarLockedTargetId || hud.lockedTargetId || hud.selectedTargetId;
          const activeBlip = hud.radarBlips.find((b) => b.id === activeTargetId);
          const sweepClamped = Math.max(-60, Math.min(60, hud.radarSweepDeg));
          const sweepRad = (hud.radarSweepDeg * Math.PI) / 180;
          const sweepPpiX = Math.sin(sweepRad) * 92;
          const sweepPpiY = -Math.cos(sweepRad) * 92;
          const rangeKm = Math.round(hud.radarRangeMeters / 1000);
          const maxBScopeRange = Math.max(1000, hud.radarRangeMeters);

          return (
            <div className="w-56 bg-[#071119]/92 border border-[#39ff88]/55 rounded shadow-xl pointer-events-auto overflow-hidden font-mono-hud">
              {/* FCR Mode & Range Control Bar */}
              <div className="flex items-center justify-between gap-1 px-2 py-1 bg-[#0b1824] border-b border-[#39ff88]/30 text-[10px]">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCycleRadarMode();
                    }}
                    title="레이더 모드 전환 [Y]: TWS / RWS / STT / GMT"
                    className={`px-1.5 py-0.5 rounded font-bold cursor-pointer border ${
                      hud.radarMode === 'STT'
                        ? 'bg-rose-950/90 border-rose-400 text-rose-200'
                        : hud.radarMode === 'GMT'
                          ? 'bg-amber-950/90 border-amber-400 text-amber-200'
                          : 'bg-emerald-950/90 border-[#39ff88]/60 text-[#39ff88]'
                    }`}
                  >
                    {hud.radarMode} [Y]
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleRadarDisplay();
                    }}
                    title="레이더 화면 형식 전환 [U]: B-SCOPE / PPI"
                    className="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 font-bold cursor-pointer"
                  >
                    {hud.radarDisplayMode === 'BSCOPE' ? 'B-SCP' : 'PPI'} [U]
                  </button>
                </div>
                <div className="flex items-center gap-1 tabular-nums">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAdjustRadarRange(-1);
                    }}
                    title="탐지 거리 축소 ([)"
                    className="px-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
                  >
                    -
                  </button>
                  <span className="text-[#39ff88] font-bold min-w-[30px] text-center">{rangeKm}K</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAdjustRadarRange(1);
                    }}
                    title="탐지 거리 확대 (])"
                    className="px-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Radar Tactical Scope */}
              <div className="relative w-full h-40 bg-[#050d14]">
                {hud.radarDisplayMode === 'BSCOPE' ? (
                  <svg viewBox="0 0 190 150" className="w-full h-full">
                    <defs>
                      <linearGradient id="fcrSweepGrad" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#39ff88" stopOpacity="0" />
                        <stop offset="100%" stopColor="#39ff88" stopOpacity="0.22" />
                      </linearGradient>
                    </defs>

                    {/* Range horizontal gridlines */}
                    {[0.25, 0.5, 0.75, 1].map((frac) => {
                      const gy = 140 - frac * 126;
                      return (
                        <g key={frac}>
                          <line x1="14" y1={gy} x2="168" y2={gy} stroke="#39ff88" strokeOpacity="0.2" strokeWidth="0.8" />
                          <text x="2" y={gy + 2.5} fill="#39ff88" fillOpacity="0.55" fontSize="7">
                            {Math.round(rangeKm * frac)}
                          </text>
                        </g>
                      );
                    })}

                    {/* Azimuth vertical gridlines (-60, -30, 0, +30, +60 deg) */}
                    {[-60, -30, 0, 30, 60].map((deg) => {
                      const gx = 91 + (deg / 60) * 76;
                      return (
                        <line
                          key={deg}
                          x1={gx}
                          y1="14"
                          x2={gx}
                          y2="140"
                          stroke="#39ff88"
                          strokeOpacity={deg === 0 ? 0.35 : 0.16}
                          strokeDasharray={deg === 0 ? undefined : '2 3'}
                          strokeWidth="0.8"
                        />
                      );
                    })}

                    {/* Sweeping FCR Beam */}
                    {(() => {
                      const sx = 91 + (sweepClamped / 60) * 76;
                      return (
                        <g>
                          <rect x={Math.max(15, sx - 16)} y="14" width={Math.min(16, Math.max(0, sx - 15))} height="126" fill="url(#fcrSweepGrad)" />
                          <line x1={sx} y1="14" x2={sx} y2="140" stroke="#39ff88" strokeOpacity="0.85" strokeWidth="1.2" />
                        </g>
                      );
                    })()}

                    {/* DLZ Right Margin Scale */}
                    <line x1="176" y1="16" x2="176" y2="138" stroke="#39ff88" strokeOpacity="0.35" strokeWidth="1" />
                    {hud.dlz && (() => {
                      const rMaxClamped = Math.max(1, hud.dlz.rMax);
                      const rNeY = 138 - Math.min(1, hud.dlz.rNe / rMaxClamped) * 122;
                      const rMinY = 138 - Math.min(1, hud.dlz.rMin / rMaxClamped) * 122;
                      const tgtY = 138 - Math.min(1, hud.dlz.range / rMaxClamped) * 122;
                      return (
                        <g>
                          <rect x="174" y={rNeY} width="4" height={Math.max(2, rMinY - rNeY)} fill="#39ff88" fillOpacity="0.5" />
                          <polygon points={`181,${tgtY} 186,${tgtY - 3.5} 186,${tgtY + 3.5}`} fill={hud.dlz.inRange ? '#fbbf24' : '#38bdf8'} />
                        </g>
                      );
                    })()}

                    {/* Ownship bottom-center symbol */}
                    <polygon points="91,141 95,148 87,148" fill="#39ff88" />

                    {/* Contacts within FCR cone or locked */}
                    {hud.radarBlips
                      .filter((b) => Math.abs(b.relAzimuthDeg) <= 64 || b.isLocked || b.id === activeTargetId)
                      .map((b) => {
                        const clampedAz = Math.max(-60, Math.min(60, b.relAzimuthDeg));
                        const fracR = Math.max(0.03, Math.min(1, b.rangeMeters / maxBScopeRange));
                        const bx = 91 + (clampedAz / 60) * 76;
                        const by = 140 - fracR * 126;
                        const isFocused = b.isLocked || b.id === activeTargetId;
                        const isFriendly = b.team === hud.team;
                        const hRad = (b.headingRelDeg * Math.PI) / 180;
                        const vx = Math.sin(hRad) * 9;
                        const vy = -Math.cos(hRad) * 9;
                        const color = isFriendly ? '#38bdf8' : b.kind === 'JET' ? '#f43f5e' : '#fbbf24';
                        const altFl = Math.max(0, Math.round(b.altMeters / 100));

                        return (
                          <g
                            key={b.id}
                            className="cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectRadarTarget(b.id);
                            }}
                          >
                            {b.kind === 'JET' && (
                              <line x1={bx} y1={by} x2={bx + vx} y2={by + vy} stroke={color} strokeWidth="1.2" strokeOpacity="0.85" />
                            )}
                            {b.kind === 'RUNWAY' || b.kind === 'CARRIER' ? (
                              <rect x={bx - 5} y={by - 1.8} width="10" height="3.6" fill={color} fillOpacity="0.85" />
                            ) : isFriendly ? (
                              <circle cx={bx} cy={by} r={isFocused ? 4.2 : 3} fill="none" stroke={color} strokeWidth="1.5" />
                            ) : (
                              <rect
                                x={bx - 3.2}
                                y={by - 3.2}
                                width="6.4"
                                height="6.4"
                                fill={b.viaAwacs ? 'none' : color}
                                stroke={color}
                                strokeWidth="1.4"
                              />
                            )}
                            {isFocused && (
                              <polygon
                                points={`${bx},${by - 7} ${bx + 7},${by} ${bx},${by + 7} ${bx - 7},${by}`}
                                fill="none"
                                stroke="#fbbf24"
                                strokeWidth="1.2"
                              />
                            )}
                            {b.kind === 'JET' && (
                              <text x={bx + 5} y={by + 3} fill={color} fontSize="6.5" fontFamily="JetBrains Mono, monospace">
                                {String(altFl).padStart(2, '0')}
                              </text>
                            )}
                          </g>
                        );
                      })}
                  </svg>
                ) : (
                  <svg viewBox="-100 -100 200 200" className="w-full h-full">
                    <circle cx="0" cy="0" r="94" fill="none" stroke="#39ff88" strokeOpacity="0.28" strokeWidth="1" />
                    <circle cx="0" cy="0" r="63" fill="none" stroke="#39ff88" strokeOpacity="0.2" strokeWidth="1" />
                    <circle cx="0" cy="0" r="32" fill="none" stroke="#39ff88" strokeOpacity="0.2" strokeWidth="1" />
                    <line x1="0" y1="-94" x2="0" y2="94" stroke="#39ff88" strokeOpacity="0.16" strokeWidth="0.8" />
                    <line x1="-94" y1="0" x2="94" y2="0" stroke="#39ff88" strokeOpacity="0.16" strokeWidth="0.8" />

                    {/* ±60° FCR Scan Cone Sector */}
                    <path
                      d="M 0 0 L -81.4 -47 A 94 94 0 0 1 81.4 -47 Z"
                      fill="#39ff88"
                      fillOpacity="0.06"
                      stroke="#39ff88"
                      strokeOpacity="0.3"
                      strokeWidth="0.9"
                    />
                    {/* Sweeping Radar Beam */}
                    <line x1="0" y1="0" x2={sweepPpiX} y2={sweepPpiY} stroke="#39ff88" strokeOpacity="0.8" strokeWidth="1.3" />

                    {hud.radarBlips
                      .filter((b) => b.kind === 'RUNWAY' || b.kind === 'CARRIER')
                      .map((b) => (
                        <rect
                          key={b.id}
                          x={b.dx * 88 - (b.kind === 'CARRIER' ? 6 : 5)}
                          y={b.dz * 88 - 2}
                          width={b.kind === 'CARRIER' ? 12 : 10}
                          height={b.kind === 'CARRIER' ? 4 : 3.6}
                          fill={b.team === hud.team ? '#38bdf8' : '#f43f5e'}
                          fillOpacity="0.8"
                          className="cursor-pointer"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectRadarTarget(b.id);
                          }}
                        />
                      ))}

                    <polygon points="0,-7 5,5 -5,5" fill="#39ff88" />

                    {hud.enemyBase && showBaseObjective && (
                      <polygon
                        points={`${hud.enemyBase.radarDx * 88},${hud.enemyBase.radarDz * 88 - 6} ${hud.enemyBase.radarDx * 88 + 6},${hud.enemyBase.radarDz * 88} ${hud.enemyBase.radarDx * 88},${hud.enemyBase.radarDz * 88 + 6} ${hud.enemyBase.radarDx * 88 - 6},${hud.enemyBase.radarDz * 88}`}
                        fill="#fbbf24"
                        stroke="#f43f5e"
                        strokeWidth="1.3"
                      />
                    )}

                    {hud.radarBlips
                      .filter((b) => b.kind !== 'RUNWAY' && b.kind !== 'CARRIER')
                      .map((b) => {
                        const px = b.dx * 88;
                        const py = b.dz * 88;
                        const isFocused = b.isLocked || b.id === activeTargetId;
                        const color =
                          b.team === hud.team
                            ? '#38bdf8'
                            : b.kind === 'AA' || b.kind === 'SAM'
                              ? '#fb923c'
                              : b.kind === 'FACILITY'
                                ? '#facc15'
                                : '#f43f5e';
                        const hRad = (b.headingRelDeg * Math.PI) / 180;
                        const vx = Math.sin(hRad) * 9;
                        const vy = -Math.cos(hRad) * 9;

                        return (
                          <g
                            key={b.id}
                            className="cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectRadarTarget(b.id);
                            }}
                          >
                            {b.kind === 'JET' && (
                              <line x1={px} y1={py} x2={px + vx} y2={py + vy} stroke={color} strokeWidth="1.2" strokeOpacity="0.85" />
                            )}
                            {b.kind === 'AA' || b.kind === 'FACILITY' ? (
                              <rect x={px - 3} y={py - 3} width="6" height="6" fill={color} stroke={isFocused ? '#fbbf24' : 'none'} strokeWidth="1.4" />
                            ) : b.kind === 'SAM' ? (
                              <polygon points={`${px},${py - 4.5} ${px + 4},${py + 3.5} ${px - 4},${py + 3.5}`} fill="#fb923c" stroke={isFocused ? '#fbbf24' : '#fff'} strokeWidth="1" />
                            ) : (
                              <circle
                                cx={px}
                                cy={py}
                                r={isFocused ? 4.5 : 3.2}
                                fill={b.viaAwacs ? 'none' : color}
                                stroke={isFocused ? '#fbbf24' : color}
                                strokeWidth="1.4"
                              />
                            )}
                          </g>
                        );
                      })}
                  </svg>
                )}
              </div>

              {/* Selected Contact Telemetry Strip */}
              <div className="px-2 py-1 bg-[#08131d] border-t border-[#39ff88]/25 text-[9.5px] text-slate-300 truncate tabular-nums">
                {activeBlip ? (
                  <span className={activeBlip.team === hud.team ? 'text-sky-300' : 'text-amber-300'}>
                    {activeBlip.callsign || activeBlip.kind} · {Math.round(activeBlip.rangeMeters)}M · ALT{' '}
                    {Math.round(activeBlip.altMeters)}M · Vc {activeBlip.closureKts >= 0 ? `+${activeBlip.closureKts}` : activeBlip.closureKts}KT
                  </span>
                ) : (
                  <span className="text-slate-400">
                    [T] 공중 · [V] 지상 · 레이더 접촉점 클릭 시 지목
                  </span>
                )}
              </div>
            </div>
          );
        })()}

        {!isAa && (
          <div className="flex flex-col gap-1.5 pointer-events-auto font-mono-hud">
            {/* AI Wingman Quick-Command Bar */}
            <div className="flex items-center gap-1 bg-[#09111a]/88 border border-slate-700/80 px-2 py-1 rounded text-[10px]">
              <span className="text-sky-300 font-bold mr-1 whitespace-nowrap">
                편대({hud.wingmanCount})
              </span>
              {WINGMAN_BUTTONS.map((btn) => {
                const active = hud.wingmanOrder === btn.order;
                return (
                  <button
                    key={btn.order}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onIssueWingmanCommand(btn.order);
                    }}
                    title={`편대 명령 [${btn.keyLabel}]: ${btn.label}`}
                    className={`px-1.5 py-0.5 rounded border cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-sky-600 border-sky-300 text-slate-950 font-bold'
                        : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
                    }`}
                  >
                    [{btn.keyLabel}]{btn.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-end gap-2.5">
              {/* EW & Flight Surface Control Cluster */}
              <div className="grid grid-cols-2 gap-1 bg-[#09111a]/88 border border-slate-700/80 p-1.5 rounded text-[10px]">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleEcm();
                  }}
                  title="전자전 재밍 토글 [J]"
                  className={`px-1.5 py-1 rounded border font-bold cursor-pointer whitespace-nowrap ${
                    hud.ecmActive
                      ? 'bg-indigo-950 border-indigo-400 text-indigo-200'
                      : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-400'
                  }`}
                >
                  ECM [J]
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleRadarEmitting();
                  }}
                  title="레이더 침묵(EMCON) 토글 [O]"
                  className={`px-1.5 py-1 rounded border font-bold cursor-pointer whitespace-nowrap ${
                    hud.radarEmitting
                      ? 'bg-emerald-950 border-emerald-500 text-emerald-200'
                      : 'bg-amber-950 border-amber-500 text-amber-200'
                  }`}
                >
                  {hud.radarEmitting ? 'RDR [O]' : 'EMCON [O]'}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCycleFlaps();
                  }}
                  title="플랩 단계 순환 [L]"
                  className={`px-1.5 py-1 rounded border font-bold cursor-pointer whitespace-nowrap ${
                    hud.flapsLevel > 0
                      ? 'bg-cyan-950 border-cyan-400 text-cyan-200'
                      : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-400'
                  }`}
                >
                  FLP:{hud.flapsLevel === 0 ? 'UP' : hud.flapsLevel === 1 ? 'CMB' : 'LND'} [L]
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleAirbrake();
                  }}
                  title="에어브레이크 토글 [K]"
                  className={`px-1.5 py-1 rounded border font-bold cursor-pointer whitespace-nowrap ${
                    hud.airbrake
                      ? 'bg-amber-950 border-amber-400 text-amber-200'
                      : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-400'
                  }`}
                >
                  BRK [K]
                </button>
              </div>

              {/* Circular RWR Indicator */}
              <div className="flex flex-col items-center gap-0.5">
                <div className={`w-24 h-24 rounded-full bg-[#09111a]/88 border-2 ${rwrState.borderClass} relative overflow-hidden`}>
                  <svg viewBox="-100 -100 200 200" className="w-full h-full">
                    <circle cx="0" cy="0" r="95" fill="none" stroke="#39ff88" strokeOpacity="0.3" strokeWidth="1.2" />
                    <circle cx="0" cy="0" r="55" fill="none" stroke="#39ff88" strokeOpacity="0.2" strokeWidth="1" />
                    <line x1="0" y1="-95" x2="0" y2="-75" stroke="#39ff88" strokeOpacity="0.55" strokeWidth="1.5" />
                    <line x1="0" y1="75" x2="0" y2="95" stroke="#39ff88" strokeOpacity="0.55" strokeWidth="1.5" />
                    <line x1="-95" y1="0" x2="-75" y2="0" stroke="#39ff88" strokeOpacity="0.55" strokeWidth="1.5" />
                    <line x1="75" y1="0" x2="95" y2="0" stroke="#39ff88" strokeOpacity="0.55" strokeWidth="1.5" />
                    <line x1="0" y1="-10" x2="0" y2="10" stroke="#39ff88" strokeWidth="1.5" />
                    <line x1="-10" y1="0" x2="10" y2="0" stroke="#39ff88" strokeWidth="1.5" />
                    <text
                      x="0"
                      y="34"
                      textAnchor="middle"
                      fill="#39ff88"
                      fillOpacity="0.65"
                      fontSize="16"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {hud.ecmActive ? 'ECM' : 'RWR'}
                    </text>

                    {hud.rwrThreats.map((threat) => {
                      const rad = (threat.relAngleDeg * Math.PI) / 180;
                      const radius = threat.incoming ? 62 : 76;
                      const tx = Math.sin(rad) * radius;
                      const ty = -Math.cos(rad) * radius;
                      const color = threat.seeker === 'RADAR' ? '#38bdf8' : '#fbbf24';
                      return (
                        <g key={threat.id}>
                          <line
                            x1="0"
                            y1="0"
                            x2={tx}
                            y2={ty}
                            stroke={threat.incoming ? '#f43f5e' : color}
                            strokeWidth={threat.incoming ? '2' : '1.2'}
                            strokeDasharray={threat.incoming ? undefined : '4 4'}
                            strokeOpacity="0.75"
                          />
                          <circle cx={tx} cy={ty} r={threat.incoming ? 9 : 6} fill={threat.incoming ? '#f43f5e' : color} />
                          <text
                            x={tx}
                            y={ty + 4}
                            textAnchor="middle"
                            fill="#09111a"
                            fontSize="11"
                            fontWeight="700"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {threat.seeker === 'RADAR' ? 'R' : 'I'}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
                <span className={`text-[9px] font-bold tracking-wider ${rwrState.textClass}`}>
                  {hud.missileWarning || hud.rwrThreats.length > 0
                    ? rwrState.label
                    : hud.radarEmitting
                      ? 'RWR STBY'
                      : 'EMCON'}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
      )}

      {/* Mobile Compact Bottom-Center Radar/RWR Pill between left stick & right combat pad */}
      {touchMode && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1 pointer-events-auto font-mono-hud"
          style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)' }}
        >
          {mobileRadarOpen && (
            <div className="w-36 bg-[#071119]/92 border border-[#39ff88]/55 rounded overflow-hidden shadow-lg">
              <div className="flex items-center justify-between px-1.5 py-0.5 bg-[#0b1824] border-b border-[#39ff88]/30 text-[8.5px]">
                <button
                  type="button"
                  onClick={onCycleRadarMode}
                  className="text-[#39ff88] font-bold cursor-pointer"
                >
                  {hud.radarMode}
                </button>
                <button
                  type="button"
                  onClick={onToggleRadarDisplay}
                  className="text-cyan-300 font-bold cursor-pointer"
                >
                  {hud.radarDisplayMode === 'BSCOPE' ? 'B' : 'P'}
                </button>
                <span className="text-slate-300">{Math.round(hud.radarRangeMeters / 1000)}K</span>
              </div>
              <svg viewBox="-100 -100 200 200" className="w-full h-24 bg-[#050d14]">
                <circle cx="0" cy="0" r="90" fill="none" stroke="#39ff88" strokeOpacity="0.28" strokeWidth="1.2" />
                <circle cx="0" cy="0" r="52" fill="none" stroke="#39ff88" strokeOpacity="0.18" strokeWidth="1" />
                <polygon points="0,-7 5,5 -5,5" fill="#39ff88" />
                {hud.radarBlips.slice(0, 24).map((b) => {
                  const px = b.dx * 86;
                  const py = b.dz * 86;
                  const color =
                    b.team === hud.team
                      ? '#38bdf8'
                      : b.kind === 'AA' || b.kind === 'SAM'
                        ? '#fb923c'
                        : b.kind === 'FACILITY'
                          ? '#facc15'
                          : '#f43f5e';
                  return (
                    <circle
                      key={b.id}
                      cx={px}
                      cy={py}
                      r={b.isLocked ? 5.5 : 3.5}
                      fill={color}
                      onClick={() => onSelectRadarTarget(b.id)}
                    />
                  );
                })}
              </svg>
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMobileRadarOpen((v) => !v)}
              className="px-2 py-1 rounded border border-[#39ff88]/55 text-[9.5px] font-bold text-[#39ff88] flex items-center gap-1 cursor-pointer"
              style={{ backgroundColor: 'rgba(7, 17, 25, 0.86)' }}
            >
              <Radar className="w-3 h-3" />
              <span>{mobileRadarOpen ? '레이더 닫기' : `RDR (${hud.radarBlips.filter((b) => b.team !== hud.team).length})`}</span>
            </button>
            <button
              type="button"
              onClick={() => setRosterPinned((v) => !v)}
              className="px-2 py-1 rounded border border-slate-600/80 text-[9.5px] font-bold text-slate-200 cursor-pointer"
              style={{ backgroundColor: 'rgba(7, 17, 25, 0.86)' }}
            >
              기록
            </button>
            {(hud.missileWarning || hud.rwrThreats.length > 0) && (
              <span
                className={`px-2 py-1 rounded border text-[9px] font-bold ${rwrState.borderClass} ${rwrState.textClass}`}
                style={{ backgroundColor: 'rgba(20, 10, 16, 0.9)' }}
              >
                {rwrState.label}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Bottom-Center Combat Status, Fuel, Weapon Dock & Actions (desktop only) */}
      {!touchMode && (
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2.5 bg-[#09111a]/88 border border-slate-700/80 px-3.5 py-2 rounded font-mono-hud text-xs pointer-events-auto tabular-nums">
        <div className="flex flex-col gap-1 min-w-[56px]">
          <div className="flex justify-between text-[10px] text-slate-400">
            <span>{isAa ? '장갑' : '내구도'}</span>
            <span>{hpPct}%</span>
          </div>
          <div className="h-1.5 bg-slate-800 rounded overflow-hidden">
            <div className={`h-full ${hpPct > 40 ? 'bg-emerald-400' : 'bg-rose-500'}`} style={{ width: `${hpPct}%` }} />
          </div>
        </div>

        {!isAa && (
          <div className="flex flex-col gap-1 min-w-[56px]">
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>연료</span>
              <span className={hud.bingoFuel ? 'text-rose-400 font-bold' : ''}>{hud.fuelPct}%</span>
            </div>
            <div className="h-1.5 bg-slate-800 rounded overflow-hidden">
              <div
                className={`h-full ${hud.bingoFuel ? 'bg-rose-500' : hud.fuelPct <= 45 ? 'bg-amber-400' : 'bg-sky-400'}`}
                style={{ width: `${hud.fuelPct}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex flex-col gap-1 min-w-[78px]">
          <div className="flex justify-between text-[10px] text-slate-400">
            <span className="truncate max-w-[54px]">{cannonLabel}</span>
            <span>{hud.cannonOverheated ? '과열' : `${Math.round(hud.cannonHeat * 100)}%`}</span>
          </div>
          <div className="h-1.5 bg-slate-800 rounded overflow-hidden">
            <div
              className={`h-full ${hud.cannonOverheated ? 'bg-rose-500' : 'bg-amber-400'}`}
              style={{ width: `${Math.round(hud.cannonHeat * 100)}%` }}
            />
          </div>
        </div>

        {hasBombs && hud.bombKind && (
          <div className="px-2 border-l border-slate-700/70 whitespace-nowrap">
            <div className="text-[10px] text-amber-300">
              {getWeaponShortKo(hud.bombKind)} [{bombButtonKey}]
            </div>
            <div className="font-bold text-amber-200">
              {hud.bombs}/{hud.maxBombs}
            </div>
          </div>
        )}

        {hud.maxMissiles > 0 && (
          <div className="px-2 border-l border-slate-700/70 whitespace-nowrap">
            <div className="text-[10px] text-slate-400">
              {getWeaponShortKo(hud.irMissileKind)} [{irKey}]
            </div>
            <div className="font-bold text-slate-100">
              {hud.missiles}/{hud.maxMissiles}
            </div>
          </div>
        )}

        {hasBvrRadar && hud.radarMissileKind && (
          <div className="px-2 border-l border-slate-700/70 whitespace-nowrap">
            <div className="text-[10px] text-sky-300">{getWeaponShortKo(hud.radarMissileKind)} [R]</div>
            <div className="font-bold text-sky-200">
              {hud.radarMissiles}/{hud.maxRadarMissiles}
            </div>
          </div>
        )}

        {!isAa && (
          <div className="flex items-center gap-2 pl-2 border-l border-slate-700/70 whitespace-nowrap">
            <div>
              <div className="text-[10px] text-amber-300">플레어 [X]</div>
              <div className="font-bold text-slate-100">
                {hud.flares}/{hud.maxFlares}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-sky-300">채프 [Z]</div>
              <div className="font-bold text-slate-100">
                {hud.chaff}/{hud.maxChaff}
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center gap-1.5 pl-2 border-l border-slate-700/70">
          <button
            type="button"
            onClick={() => setRosterPinned((v) => !v)}
            className={`flex items-center gap-1 px-2 py-1 rounded cursor-pointer whitespace-nowrap ${
              rosterPinned ? 'bg-sky-600 text-slate-950 font-bold' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
            }`}
            title="전황판 및 격추 기체 기록 (Tab)"
          >
            <ListChecks className="w-3.5 h-3.5" />
            <span>기록 ({hud.shootdownLog.length})</span>
          </button>
          <button
            type="button"
            onClick={onOpenMap}
            className={`flex items-center gap-1 px-2 py-1 rounded cursor-pointer whitespace-nowrap ${
              hud.mapOpen ? 'bg-emerald-500 text-slate-950 font-bold' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
            }`}
            title="전구 전술 지도 (M)"
          >
            <MapIcon className="w-3.5 h-3.5 text-[#39ff88]" />
            <span>지도 [M]</span>
          </button>
          <button
            type="button"
            onClick={() => onCycleCamera()}
            className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer whitespace-nowrap"
            title="시점 전환 (C)"
          >
            <Camera className="w-3.5 h-3.5 text-sky-400" />
            <span>
              {hud.cameraMode === 'COCKPIT' ? (isAa ? '조준경' : '조종석') : hud.cameraMode}
            </span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            title="음소거 (N)"
          >
            {hud.muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
          </button>
          {onToggleTouchControls && (
            <button
              type="button"
              onClick={onToggleTouchControls}
              className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 cursor-pointer"
              title="모바일 터치 컨트롤 켜기"
            >
              <Smartphone className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onPause}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            title="일시정지 (Esc)"
          >
            <Pause className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      )}

      {/* Bottom-Right Live Tactical Minimap (desktop only) */}
      {!touchMode && (
        <div className="absolute bottom-4 right-4 hidden lg:block">
          <Minimap hud={hud} />
        </div>
      )}

      {/* Tab / Button Scoreboard & Aircraft Shootdown Log Modal */}
      {showScoreboard && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#09111a]/82 pointer-events-auto p-4">
          <div className="w-full max-w-4xl bg-[#0d1722] border border-slate-700 rounded p-4 font-mono-hud text-xs text-slate-200 flex flex-col gap-3">
            <div className="flex justify-between items-center pb-2 border-b border-slate-700">
              <span className="font-bold tracking-widest text-sky-400">
                {modeMeta.labelKo} · {mapSpec.nameKo} · {hud.roomId}
              </span>
              <div className="flex items-center gap-3 tabular-nums">
                <span className="text-slate-300">
                  격추 {hud.blueScore}:{hud.redScore} · 전쟁 기여도 {hud.warStatus.blueWarPoints}:{hud.warStatus.redWarPoints}
                </span>
                {rosterPinned && (
                  <button
                    type="button"
                    onClick={() => setRosterPinned(false)}
                    className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  >
                    닫기
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="text-[11px] font-bold text-slate-300 mb-1.5">편대 전력 현황</div>
                <div className="grid grid-cols-12 text-[10px] text-slate-400 pb-1">
                  <div className="col-span-4">콜사인</div>
                  <div className="col-span-3">기종</div>
                  <div className="col-span-2">임무</div>
                  <div className="col-span-1 text-right">격추</div>
                  <div className="col-span-2 text-right">점수</div>
                </div>
                <div className="flex flex-col gap-1 max-h-64 overflow-y-auto tabular-nums">
                  {[...hud.players]
                    .sort((a, b) => b.score - a.score)
                    .map((p) => (
                      <div
                        key={p.id}
                        className={`grid grid-cols-12 py-1 px-1.5 rounded items-center ${
                          p.id === hud.playerId ? 'bg-sky-950/60 border border-sky-500/40' : ''
                        }`}
                      >
                        <div className={`col-span-4 font-semibold truncate ${p.team === 'BLUE' ? 'text-sky-300' : 'text-rose-300'}`}>
                          {p.callsign} {p.isBot ? <span className="text-slate-500">[AI]</span> : ''}
                        </div>
                        <div className="col-span-3 text-slate-300 truncate">
                          {getUnitShortKo(p.unitType)}
                        </div>
                        <div className="col-span-2 text-[10px] text-slate-400 truncate">
                          {p.unitType === 'AA_VEHICLE'
                            ? '지상방공'
                            : `${getAircraftFlightSpecs(p.unitType).classLabelKo.split(' ')[0]} · ${aiRoleLabelKo(p.aiRole)}`}
                        </div>
                        <div className="col-span-1 text-right">{p.kills}</div>
                        <div className="col-span-2 text-right font-bold">{p.score}</div>
                      </div>
                    ))}
                </div>
              </div>

              <div className="border-t md:border-t-0 md:border-l border-slate-800 pt-2 md:pt-0 md:pl-4">
                <div className="text-[11px] font-bold text-amber-300 mb-1.5">
                  격추 항공기 기록 ({hud.shootdownLog.length}건)
                </div>
                {shootdownByType.size > 0 && (
                  <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-[10px] text-slate-300 pb-2 mb-2 border-b border-slate-800">
                    {Array.from(shootdownByType.entries()).map(([uType, count]) => (
                      <span key={uType} className="bg-slate-900/90 px-1.5 py-0.5 rounded border border-slate-800">
                        {getUnitShortKo(uType)}: {count}대
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex flex-col gap-1 max-h-52 overflow-y-auto text-[11px]">
                  {hud.shootdownLog.length === 0 ? (
                    <div className="text-slate-500 py-4 text-center">아직 격추된 항공기가 없습니다.</div>
                  ) : (
                    hud.shootdownLog.map((ev) => (
                      <div key={ev.id} className="flex items-center justify-between gap-2 py-1 px-1.5 rounded bg-slate-900/60">
                        <div className="truncate">
                          <span className={ev.victimTeam === 'BLUE' ? 'text-sky-400 font-bold' : 'text-rose-400 font-bold'}>
                            {ev.victimCallsign}
                          </span>
                          <span className="text-slate-300 ml-1">
                            ({ev.victimUnitType ? getUnitNameKo(ev.victimUnitType) : '목표'})
                          </span>
                        </div>
                        <div className="text-right shrink-0 text-[10px]">
                          <span className="text-amber-300">{getWeaponShortKo(ev.weapon)}</span>
                          <span className="text-slate-500 ml-1.5">by {ev.killerCallsign}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
