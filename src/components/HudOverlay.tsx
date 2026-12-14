import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX, Camera, Pause, Crosshair, ShieldAlert, Radio, ListChecks, Fuel, PlaneLanding, Map as MapIcon } from 'lucide-react';
import type { CameraMode, HudTelemetry } from '../game/engine';
import {
  getUnitNameKo,
  getWeaponShortKo,
  type GameMode,
  type HudMasterMode,
  type UnitType,
} from '../shared/protocol';

interface HudOverlayProps {
  hud: HudTelemetry;
  onCycleCamera: (mode?: CameraMode) => void;
  onToggleMute: () => void;
  onOpenMap: () => void;
  onPause: () => void;
}

function unitShortLabel(unitType: UnitType): string {
  switch (unitType) {
    case 'FA18':
      return 'F/A-18C';
    case 'F15C':
      return 'F-15C';
    case 'RAFALE':
      return '라팔';
    case 'TYPHOON':
      return '타이푼';
    case 'KF21':
      return 'KF-21';
    case 'A10':
      return 'A-10C';
    case 'SU27':
      return 'SU-27';
    case 'MIG31':
      return 'MIG-31';
    case 'B52':
      return 'B-52';
    case 'AA_VEHICLE':
      return '대공장갑차';
    case 'F16':
    default:
      return 'F-16C';
  }
}

function modeLabel(mode: GameMode): string {
  switch (mode) {
    case 'GROUND_BATTLE':
      return '지상전';
    case 'AIR_COMBAT':
      return '공중전';
    case 'FULL_WARFARE':
    default:
      return '전면전';
  }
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

function cannonNameKo(unitType: UnitType): string {
  switch (unitType) {
    case 'AA_VEHICLE':
      return getWeaponShortKo('FLAK_35MM');
    case 'A10':
      return getWeaponShortKo('GAU-8');
    case 'SU27':
      return getWeaponShortKo('GSH-30-1');
    case 'MIG31':
      return getWeaponShortKo('GSH-6-23');
    case 'TYPHOON':
      return getWeaponShortKo('BK-27');
    case 'RAFALE':
      return getWeaponShortKo('GIAT-30');
    case 'FA18':
    case 'F15C':
    case 'KF21':
    case 'B52':
    case 'F16':
    default:
      return getWeaponShortKo('CANNON');
  }
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  onCycleCamera,
  onToggleMute,
  onOpenMap,
  onPause,
}) => {
  const [tabHeld, setTabHeld] = useState(false);
  const [rosterPinned, setRosterPinned] = useState(false);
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

  const isAa = hud.unitType === 'AA_VEHICLE';
  const hasBombs = hud.maxBombs > 0 && hud.bombKind !== null;
  const hasBvrRadar = hud.maxRadarMissiles > 0 && hud.radarMissileKind !== null;
  const lockThreshold = isAa ? 0.7 : 0.85;
  const isIrLocked = hud.lockProgress >= lockThreshold && !!hud.lockedTargetId;
  const isRadarLocked = hud.radarLockProgress >= 0.85 && !!hud.radarLockedTargetId;
  const hpPct = Math.round((hud.hp / Math.max(1, hud.maxHp)) * 100);
  const rotateTargetKts =
    hud.unitType === 'A10'
      ? 120
      : hud.unitType === 'B52'
        ? 140
        : hud.unitType === 'MIG31'
          ? 160
          : hud.unitType === 'RAFALE' || hud.unitType === 'TYPHOON'
            ? 135
            : 142;
  const thrPct = Math.round(hud.throttle * 100);
  const hudColor = '#39ff88';
  const hudShadow = { textShadow: '0 1px 2px rgba(0,0,0,0.95), 0 0 8px rgba(0,0,0,0.7)' };

  const enemyMainRw = hud.runways.find((r) => r.team !== hud.team && r.isMain);
  const enemyBaseDestructionPct =
    enemyMainRw?.destructionPct ??
    Math.round(((hud.maxBaseHp - (hud.team === 'BLUE' ? hud.redBaseHp : hud.blueBaseHp)) / Math.max(1, hud.maxBaseHp)) * 100);

  const shootdownByType: Record<UnitType, number> = {
    F16: 0,
    FA18: 0,
    F15C: 0,
    RAFALE: 0,
    TYPHOON: 0,
    KF21: 0,
    A10: 0,
    SU27: 0,
    MIG31: 0,
    B52: 0,
    AA_VEHICLE: 0,
  };
  for (const item of hud.shootdownLog) {
    if (item.victimUnitType && shootdownByType[item.victimUnitType] !== undefined) {
      shootdownByType[item.victimUnitType] += 1;
    }
  }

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

  const bombButtonKey = hud.unitType === 'A10' || hud.unitType === 'B52' ? 'F/B' : 'B';
  const irKey = hud.unitType === 'A10' ? 'R' : 'F';

  return (
    <div className="fixed inset-0 pointer-events-none select-none overflow-hidden text-[#39ff88]">

      {/* Friendly Runway ILS Approach Marker */}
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
          <div
            className="font-mono-hud text-[10px] leading-tight text-center mt-0.5 bg-[#09111a]/80 px-1.5 py-0.5 rounded border border-sky-400/50 text-sky-300 whitespace-nowrap tabular-nums"
          >
            ILS · {hud.friendlyRunway.labelKo} · {hud.friendlyRunway.distance}M
          </div>
        </div>
      )}

      {/* Enemy Airbase Objective Marker */}
      {hud.enemyBase && hud.gameMode !== 'AIR_COMBAT' && (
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
          <div className="font-mono-hud text-[10px] leading-tight text-center mt-0.5 bg-[#09111a]/78 px-1.5 py-0.5 rounded border border-amber-400/50 text-amber-300 whitespace-nowrap tabular-nums">
            <div className="font-bold tracking-wider">
              적 기지 · {hud.enemyBase.distance}M · 파괴율 {enemyBaseDestructionPct}%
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

      {/* Target Designator (TD) Boxes & Lead Pippers */}
      {hud.targets.map((t) => {
        const isRadarTarget = t.id === hud.radarLockedTargetId;
        const isSelected = t.id === hud.selectedTargetId;
        const isSam = t.kind === 'SAM';
        const distLabel = t.distance >= 1000 ? `${(t.distance / 1000).toFixed(1)}KM` : `${t.distance}M`;
        const strokeColor = t.isLocked
          ? '#ff4d4f'
          : isRadarTarget
            ? '#38bdf8'
            : isSelected
              ? '#39ff88'
              : isSam
                ? '#fb923c'
                : t.onScreen
                  ? '#fbbf24'
                  : '#f97316';
        return (
          <React.Fragment key={t.id}>
            <div
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: t.x, top: t.y }}
            >
              <svg width="42" height="42" viewBox="0 0 42 42" className="overflow-visible">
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
                  isSam ? 'text-orange-300' : 'text-amber-300'
                }`}
                style={hudShadow}
              >
                <div className="font-bold tracking-wider">
                  {isSam ? `${t.callsign} · SAM 요격` : `${t.callsign} · ${unitShortLabel(t.unitType)}`}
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

      {/* Center Collimated Fighter HUD Glass: Airspeed Tape, Pitch Ladder, Bank Arc, Altitude Tape & DLZ */}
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
                {/* Current Speed Caret Box */}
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
              {/* Lower-Left HUD Avionics Block (Mach, AoA, G, Max G, Mode, Fuel) */}
              <div className="absolute bottom-0 left-2 text-[10px] leading-tight text-[#39ff88]">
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
                  <rect x="44" y="54" width="252" height="232" />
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
                      <g key={deg} stroke={hudColor} strokeOpacity={isZero ? 0.85 : 0.56}>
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

              {/* Fixed Aircraft Waterline (-v-) & Gun Boresight Cross */}
              <polyline
                points="154,170 163,170 170,177 177,170 186,170"
                fill="none"
                stroke={hudColor}
                strokeWidth="1.6"
              />
              <circle cx="170" cy="170" r="2.2" fill="none" stroke={hudColor} strokeWidth="1.4" />

              {/* IR Seeker Cage */}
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

              {/* Radar BVR Seeker Ring */}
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

            {/* Right Vertical Altitude Ladder (MSL / AGL / VSI) + DLZ */}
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
                {/* Current Altitude Caret Box */}
                <polygon
                  points="22,128 30,116 92,116 92,140 30,140"
                  fill="rgba(9,17,26,0.72)"
                  stroke={hudColor}
                  strokeWidth="1.5"
                />
                <text x="86" y="132" fill={hudColor} fontSize="13" fontWeight="700" textAnchor="end">
                  {hud.altitudeMeters}
                </text>

                {/* Dynamic Launch Zone (DLZ) Bar when target locked/selected */}
                {hud.dlz && (
                  <g transform="translate(97, 52)">
                    <line x1="6" y1="0" x2="6" y2="120" stroke={hudColor} strokeOpacity="0.45" strokeWidth="1.4" />
                    {/* Rmax tick */}
                    <line x1="0" y1="4" x2="12" y2="4" stroke={hudColor} strokeWidth="1.6" />
                    {/* Rne No-Escape Zone bracket */}
                    <rect
                      x="3"
                      y={120 - (hud.dlz.rNe / Math.max(1, hud.dlz.rMax)) * 116}
                      width="6"
                      height={Math.max(4, ((hud.dlz.rNe - hud.dlz.rMin) / Math.max(1, hud.dlz.rMax)) * 116)}
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="1.3"
                    />
                    {/* Target Range Caret */}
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

      {/* Top-Left Crisp Pilot, Flight & Loadout Status */}
      <div className="absolute top-3 left-4 flex flex-col gap-1 font-mono-hud tabular-nums" style={hudShadow}>
        <div className="flex items-center gap-2 text-xs">
          <span className={hud.team === 'BLUE' ? 'text-sky-400 font-bold' : 'text-rose-400 font-bold'}>
            {hud.callsign}
          </span>
          <span className="text-slate-200 font-semibold">[{getUnitNameKo(hud.unitType)}]</span>
          <span className="text-slate-300 text-[11px]">격추:{hud.kills} 피격:{hud.deaths}</span>
        </div>

        {!isAa ? (
          <div className="flex flex-col text-[11.5px] leading-[1.35] font-bold tracking-wide mt-0.5">
            <div>
              <span className="text-slate-300 mr-2">추력</span>
              <span className={hud.engineFlameout ? 'text-rose-400' : hud.afterburner ? 'text-rose-400' : 'text-[#39ff88]'}>
                {hud.engineFlameout ? 'FLAMEOUT (연료 고갈)' : hud.afterburner ? 'WEP (애프터버너)' : `${thrPct}%`}
              </span>
            </div>
            <div>
              <span className="text-slate-300 mr-2">연료</span>
              <span className={hud.bingoFuel ? 'text-rose-400' : hud.fuelPct <= 40 ? 'text-amber-300' : 'text-[#39ff88]'}>
                {hud.fuelPct}% ({hud.fuelKg}/{hud.maxFuelKg} kg)
              </span>
            </div>
            <div className="flex flex-col text-[11px] mt-0.5">
              <span>
                <span className="text-slate-300 mr-1.5">기관포:</span>
                <span className="text-[#39ff88]">{cannonNameKo(hud.unitType)}</span>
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
            <div className="flex items-center gap-2.5 text-[10.5px] mt-0.5">
              <span className={hud.gearDown ? 'text-sky-300' : 'text-slate-400'}>
                [G] {hud.gearDown ? '착륙장치 하강' : '착륙장치 격납'}
              </span>
              <span className="text-slate-400">[T] 표적전환(기체·SAM)</span>
            </div>
            {hud.stealthLowAlt && (
              <div className="text-[11px] text-cyan-300 tracking-wider mt-0.5">
                [초저고도 레이더 스텔스 활성]
              </div>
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

        <div className={`mt-0.5 text-[10px] tracking-wider ${hud.pointerLocked ? 'text-emerald-300' : 'text-amber-300'}`}>
          {hud.pointerLocked ? '마우스 고정됨 · ESC 해제' : '화면 클릭 시 마우스 조종 잠금'}
        </div>
      </div>

      {/* Top-Center Scrolling Compass Tape, Score Bar & Runway Destruction Rate */}
      <div className="absolute top-2 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 font-mono-hud">
        <div className="relative w-72 h-7 overflow-hidden border-b border-[#39ff88]/50" style={hudShadow}>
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

        <div className="flex items-center gap-3 bg-[#09111a]/82 border border-slate-700/70 px-3.5 py-1 rounded text-[11px] tabular-nums">
          <span className="text-sky-400 font-bold">
            BLUE {hud.blueScore}/{hud.scoreLimit}
          </span>
          <span className="text-slate-500">|</span>
          <span className="text-slate-200 tracking-wider">
            {modeLabel(hud.gameMode)} · {hud.roomId} · {hud.connectionStatus === 'connected' ? `${hud.pingMs}MS` : hud.connectionStatus.toUpperCase()}
          </span>
          <span className="text-slate-500">|</span>
          <span className="text-rose-400 font-bold">
            RED {hud.redScore}/{hud.scoreLimit}
          </span>
        </div>

        {hud.runways.length > 0 && (
          <div className="flex items-center gap-2.5 bg-[#09111a]/82 border border-slate-700/70 px-3 py-1 rounded text-[10px] tabular-nums">
            <span className="text-slate-400 font-bold">활주로 파괴율</span>
            {hud.runways.map((rw) => (
              <div key={rw.id} className="flex items-center gap-1.5">
                <span className={rw.team === 'BLUE' ? 'text-sky-300' : 'text-rose-300'}>
                  {rw.team === 'BLUE' ? 'B' : 'R'}-{rw.isMain ? '본' : '전진'}
                </span>
                <div className="w-10 h-1.5 bg-slate-800 rounded overflow-hidden">
                  <div
                    className={rw.destructionPct >= 75 ? 'h-full bg-rose-500' : rw.destructionPct >= 35 ? 'h-full bg-amber-400' : 'h-full bg-emerald-400'}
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
      <div className="absolute top-3 right-4 flex flex-col items-end gap-1 font-mono-hud text-[11px]">
        {hud.killFeed.slice(0, 5).map((k) => (
          <div
            key={k.id}
            className="bg-[#09111a]/82 border border-slate-700/70 px-2.5 py-1 rounded flex items-center gap-1.5"
          >
            <span className={k.killerTeam === 'BLUE' ? 'text-sky-400' : 'text-rose-400'}>
              {k.killerCallsign}
            </span>
            <span className="text-amber-300 text-[10px]">[{getWeaponShortKo(k.weapon)}]</span>
            <span className={k.victimTeam === 'BLUE' ? 'text-sky-400' : 'text-rose-400'}>
              {k.victimCallsign}
            </span>
            {k.victimUnitType && (
              <span className="text-slate-400 text-[10px]">({unitShortLabel(k.victimUnitType)})</span>
            )}
          </div>
        ))}
      </div>

      {/* Center-Top Alerts: Refueling, Fuel, Gear, Takeoff, Missile, Terrain & Lock */}
      <div className="absolute top-28 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 font-mono-hud">
        {!isAa && hud.refueling && hud.alive && (
          <div className="flex items-center gap-2 bg-emerald-950/92 border border-emerald-400 text-emerald-100 px-3.5 py-1 rounded text-xs font-bold tracking-wider">
            <Fuel className="w-3.5 h-3.5 text-emerald-300" />
            <span>
              활주로 보급 중 · 연료 {hud.fuelPct}% · 기체 {hpPct}% · 무장 재장전
            </span>
          </div>
        )}

        {!isAa && hud.onGround && hud.takeoffBlocked && hud.alive && (
          <div className="bg-rose-950/95 border border-rose-500 text-rose-100 px-3.5 py-1 rounded text-xs font-bold tracking-wider">
            활주로 파괴됨 — 이륙 및 보급 불가! [ESC]에서 타 활주로 또는 자주대공포로 전환하세요
          </div>
        )}

        {!isAa && hud.onGround && !hud.takeoffBlocked && !hud.refueling && hud.alive && (
          <div className="bg-[#09111a]/88 border border-sky-400/70 text-sky-200 px-3.5 py-1 rounded text-xs font-bold tracking-wider">
            {hud.speedKnots < rotateTargetKts
              ? `활주로 이륙 — W/Shift 가속 (${hud.speedKnots}/${rotateTargetKts + 5} KTS) · Ctrl 정지 시 보급`
              : '이륙 속도 도달 — S 키로 기수를 드세요'}
          </div>
        )}

        {!isAa && hud.alive && !hud.onGround && hud.gearDown && hud.aglMeters > 45 && (
          <div className="bg-sky-950/90 border border-sky-400/70 text-sky-200 px-3 py-1 rounded text-[11px] font-bold tracking-wider">
            [G] 착륙장치 격납 — 항력 감소
          </div>
        )}

        {!isAa && hud.alive && hud.engineFlameout && (
          <div className="bg-rose-950/95 border border-rose-500 text-rose-100 px-3.5 py-1 rounded text-xs font-bold tracking-widest">
            엔진 정지 (연료 고갈) — [G] 착륙장치 하강 후 아군 활주로 비상 착륙
          </div>
        )}

        {!isAa && hud.alive && !hud.engineFlameout && hud.bingoFuel && !hud.refueling && (
          <div className="flex items-center gap-1.5 bg-amber-950/92 border border-amber-400 text-amber-100 px-3.5 py-1 rounded text-xs font-bold tracking-wider">
            <PlaneLanding className="w-3.5 h-3.5 text-amber-300" />
            <span>BINGO FUEL ({hud.fuelPct}%) — 아군 활주로 착륙 재급유 권장 ([G] 착륙장치)</span>
          </div>
        )}

        {hasBombs && !hud.onGround && hud.alive && hud.gameMode !== 'AIR_COMBAT' && (
          <div className="bg-[#09111a]/78 border border-amber-500/50 text-amber-200 px-3 py-1 rounded text-[11px] tracking-wider">
            목표: 적 기지/활주로 폭격 [{bombButtonKey}] · {getWeaponShortKo(hud.bombKind!)} ({hud.bombs}발)
          </div>
        )}

        {isAa && hud.alive && (
          <div className="bg-[#09111a]/78 border border-emerald-500/40 text-emerald-200 px-3 py-1 rounded text-[11px] tracking-wider">
            WASD 주행 · 마우스 조준 · Space {cannonNameKo('AA_VEHICLE')} · F {getWeaponShortKo('SAM')} · Shift 줌
          </div>
        )}

        {hud.missileWarning && (
          <div
            className={`flex items-center gap-1.5 px-3.5 py-1 rounded text-xs font-bold tracking-widest border ${
              hud.incomingSeeker === 'RADAR'
                ? 'bg-rose-950/92 border-sky-400 text-sky-100'
                : 'bg-rose-950/92 border-rose-500 text-rose-100'
            }`}
          >
            <ShieldAlert className="w-4 h-4 text-rose-400" />
            {hud.incomingSeeker === 'RADAR'
              ? '레이더 미사일 접근 — [Z] 채프 투하 · 급기동 회피'
              : '적외선 미사일 접근 — [X] 플레어 투하 · 급기동 회피'}
          </div>
        )}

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

      {/* Respawn Overlay */}
      {!hud.alive && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="bg-[#09111a]/90 border border-rose-500/70 px-6 py-4 rounded text-center font-mono-hud">
            <div className="text-rose-400 text-sm font-bold tracking-widest">
              {isAa ? '대공 차량 격파됨' : '기체 격추됨'}
            </div>
            <div className="text-slate-200 text-xs mt-1">
              {Math.max(0.1, hud.respawnTimer).toFixed(1)}초 후 재출격
            </div>
          </div>
        </div>
      )}

      {/* Bottom-Left Tactical Radar + Circular RWR */}
      <div className="absolute bottom-4 left-4 flex items-end gap-3">
        <div className="w-32 h-32 rounded-full bg-[#09111a]/82 border border-[#39ff88]/45 relative overflow-hidden">
          <svg viewBox="-100 -100 200 200" className="w-full h-full">
            <circle cx="0" cy="0" r="98" fill="none" stroke="#39ff88" strokeOpacity="0.25" strokeWidth="1" />
            <circle cx="0" cy="0" r="62" fill="none" stroke="#39ff88" strokeOpacity="0.2" strokeWidth="1" />
            <circle cx="0" cy="0" r="28" fill="none" stroke="#39ff88" strokeOpacity="0.2" strokeWidth="1" />
            <line x1="0" y1="0" x2="-48" y2="-86" stroke="#39ff88" strokeOpacity="0.22" strokeWidth="1" />
            <line x1="0" y1="0" x2="48" y2="-86" stroke="#39ff88" strokeOpacity="0.22" strokeWidth="1" />

            {hud.radarBlips
              .filter((b) => b.kind === 'RUNWAY')
              .map((b) => (
                <rect
                  key={b.id}
                  x={b.dx * 88 - 5}
                  y={b.dz * 88 - 1.8}
                  width="10"
                  height="3.6"
                  fill={b.team === hud.team ? '#38bdf8' : '#f43f5e'}
                  fillOpacity="0.7"
                />
              ))}

            <polygon points="0,-7 5,5 -5,5" fill="#39ff88" />

            {hud.enemyBase && hud.gameMode !== 'AIR_COMBAT' && (
              <polygon
                points={`${hud.enemyBase.radarDx * 88},${hud.enemyBase.radarDz * 88 - 6} ${hud.enemyBase.radarDx * 88 + 6},${hud.enemyBase.radarDz * 88} ${hud.enemyBase.radarDx * 88},${hud.enemyBase.radarDz * 88 + 6} ${hud.enemyBase.radarDx * 88 - 6},${hud.enemyBase.radarDz * 88}`}
                fill="#fbbf24"
                stroke="#f43f5e"
                strokeWidth="1.4"
              />
            )}

            {hud.radarBlips
              .filter((b) => b.kind !== 'RUNWAY')
              .map((b) =>
                b.kind === 'AA' ? (
                  <rect
                    key={b.id}
                    x={b.dx * 88 - 3}
                    y={b.dz * 88 - 3}
                    width="6"
                    height="6"
                    fill={b.team === hud.team ? '#38bdf8' : '#fb923c'}
                    stroke={b.isLocked ? '#fbbf24' : 'none'}
                    strokeWidth="1.5"
                  />
                ) : b.kind === 'SAM' ? (
                  <polygon
                    key={b.id}
                    points={`${b.dx * 88},${b.dz * 88 - 4.5} ${b.dx * 88 + 4},${b.dz * 88 + 3.5} ${b.dx * 88 - 4},${b.dz * 88 + 3.5}`}
                    fill="#fb923c"
                    stroke={b.isLocked ? '#fbbf24' : '#fff'}
                    strokeWidth="1"
                  />
                ) : (
                  <circle
                    key={b.id}
                    cx={b.dx * 88}
                    cy={b.dz * 88}
                    r={b.isLocked ? 5 : 3.5}
                    fill={b.team === hud.team ? '#38bdf8' : '#f43f5e'}
                    stroke={b.isLocked ? '#fbbf24' : 'none'}
                    strokeWidth="1.5"
                  />
                ),
              )}
          </svg>
        </div>

        {!isAa && (
          <div className="w-24 h-24 rounded-full bg-[#09111a]/82 border border-emerald-400/45 relative overflow-hidden">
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
                fontSize="17"
                fontFamily="JetBrains Mono, monospace"
              >
                RWR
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
        )}
      </div>

      {/* Bottom-Center Combat Status, Fuel, Weapon Dock & Shootdown Record */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3 bg-[#09111a]/88 border border-slate-700/80 px-4 py-2 rounded font-mono-hud text-xs pointer-events-auto tabular-nums">
        <div className="flex flex-col gap-1 min-w-[62px]">
          <div className="flex justify-between text-[10px] text-slate-400">
            <span>{isAa ? '장갑' : '내구도'}</span>
            <span>{hpPct}%</span>
          </div>
          <div className="h-1.5 bg-slate-800 rounded overflow-hidden">
            <div className={`h-full ${hpPct > 40 ? 'bg-emerald-400' : 'bg-rose-500'}`} style={{ width: `${hpPct}%` }} />
          </div>
        </div>

        {!isAa && (
          <div className="flex flex-col gap-1 min-w-[62px]">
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

        <div className="flex flex-col gap-1 min-w-[84px]">
          <div className="flex justify-between text-[10px] text-slate-400">
            <span>{cannonNameKo(hud.unitType)}</span>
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
          <div className="flex items-center gap-2.5 pl-2 border-l border-slate-700/70 whitespace-nowrap">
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
            <span>격추기록 ({hud.shootdownLog.length})</span>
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
              {hud.cameraMode === 'COCKPIT' ? (isAa ? '조준경' : '1인칭 조종석') : hud.cameraMode}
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

      {/* Tab / Button Scoreboard & Aircraft Shootdown Log Modal */}
      {showScoreboard && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#09111a]/78 pointer-events-auto">
          <div className="w-full max-w-3xl bg-[#0d1722] border border-slate-700 rounded p-4 font-mono-hud text-xs text-slate-200 flex flex-col gap-3">
            <div className="flex justify-between items-center pb-2 border-b border-slate-700">
              <span className="font-bold tracking-widest text-sky-400">
                {modeLabel(hud.gameMode)} 전황판 · {hud.roomId}
              </span>
              <div className="flex items-center gap-3">
                <span className="text-slate-300">
                  BLUE {hud.blueScore} : {hud.redScore} RED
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
                  <div className="col-span-2">진영</div>
                  <div className="col-span-1 text-right">격추</div>
                  <div className="col-span-2 text-right">점수</div>
                </div>
                <div className="flex flex-col gap-1 max-h-60 overflow-y-auto">
                  {[...hud.players]
                    .sort((a, b) => b.score - a.score)
                    .map((p) => (
                      <div
                        key={p.id}
                        className={`grid grid-cols-12 py-1 px-1.5 rounded ${
                          p.id === hud.playerId ? 'bg-sky-950/60 border border-sky-500/40' : ''
                        }`}
                      >
                        <div className="col-span-4 font-semibold truncate">
                          {p.callsign} {p.isBot ? <span className="text-slate-500">[AI]</span> : ''}
                        </div>
                        <div className="col-span-3 text-slate-300">{unitShortLabel(p.unitType)}</div>
                        <div className={`col-span-2 ${p.team === 'BLUE' ? 'text-sky-400' : 'text-rose-400'}`}>
                          {p.team}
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
                <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-[10px] text-slate-300 pb-2 mb-2 border-b border-slate-800">
                  <span>F-16C: {shootdownByType.F16}대</span>
                  <span>F/A-18C: {shootdownByType.FA18}대</span>
                  <span>F-15C: {shootdownByType.F15C}대</span>
                  <span>라팔: {shootdownByType.RAFALE}대</span>
                  <span>타이푼: {shootdownByType.TYPHOON}대</span>
                  <span>KF-21: {shootdownByType.KF21}대</span>
                  <span>A-10C: {shootdownByType.A10}대</span>
                  <span>Su-27: {shootdownByType.SU27}대</span>
                  <span>MiG-31: {shootdownByType.MIG31}대</span>
                  <span>B-52: {shootdownByType.B52}대</span>
                  <span>대공포: {shootdownByType.AA_VEHICLE}대</span>
                </div>
                <div className="flex flex-col gap-1 max-h-48 overflow-y-auto text-[11px]">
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
