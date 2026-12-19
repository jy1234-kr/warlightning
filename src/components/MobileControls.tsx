import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Map as MapIcon,
  Pause,
  Crosshair,
  Bomb,
  Shield,
  Volume2,
  VolumeX,
  RotateCcw,
  Smartphone,
  X,
  ZoomIn,
} from 'lucide-react';
import type { HudTelemetry, TouchAction, TouchInputState } from '../game/engine';
import { getAircraftFlightSpecs, getWeaponShortKo } from '../shared/protocol';

interface MobileControlsProps {
  hud: HudTelemetry;
  onTouchInput: (partial: Partial<TouchInputState>) => void;
  onTouchAction: (action: TouchAction) => void;
  onAdjustAaTurret: (yawDeltaRad: number, pitchDeltaRad: number) => void;
  onDisableTouchUi: () => void;
}

const NO_AB_UNITS = new Set(['A10', 'B52', 'E3', 'KC135', 'AV8B']);
const STICK_DEADZONE = 0.08;
const STICK_MAX_RADIUS = 44;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  hud,
  onTouchInput,
  onTouchAction,
  onAdjustAaTurret,
  onDisableTouchUi,
}) => {
  const isAa = hud.unitType === 'AA_VEHICLE';
  const hasBombs = hud.maxBombs > 0 && hud.bombKind !== null;
  const hasBvrRadar = hud.maxRadarMissiles > 0 && hud.radarMissileKind !== null;
  const hasAfterburner = !isAa && !NO_AB_UNITS.has(hud.unitType);
  const specs = getAircraftFlightSpecs(hud.unitType);
  const lockThreshold = isAa ? 0.7 : 0.85;
  const isIrLocked = hud.lockProgress >= lockThreshold && Boolean(hud.lockedTargetId);
  const isRadarLocked = hud.radarLockProgress >= 0.85 && Boolean(hud.radarLockedTargetId);

  // Portrait orientation suggestion (non-blocking & dismissible)
  const [isPortrait, setIsPortrait] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth && window.innerWidth <= 900 : false,
  );
  const [portraitDismissed, setPortraitDismissed] = useState(false);

  useEffect(() => {
    const checkOrientation = () => {
      setIsPortrait(window.innerHeight > window.innerWidth && window.innerWidth <= 900);
    };
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  // Virtual Flight Stick state
  const stickRef = useRef<HTMLDivElement | null>(null);
  const stickPointerId = useRef<number | null>(null);
  const [stickOffset, setStickOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [stickActive, setStickActive] = useState(false);

  // Held Continuous Throttle Slider state (0..1.0 MIL, 1.0..1.18 AB zone)
  const throttleTrackRef = useRef<HTMLDivElement | null>(null);
  const throttlePointerId = useRef<number | null>(null);
  const [throttleUi, setThrottleUi] = useState<number>(hud.throttle);
  const [abUi, setAbUi] = useState<boolean>(hud.afterburner);
  const [throttleDragging, setThrottleDragging] = useState(false);

  // Sync throttle UI from engine when not dragging (e.g., reset on respawn/flameout)
  useEffect(() => {
    if (!throttleDragging) {
      setThrottleUi(hud.throttle);
      setAbUi(hud.afterburner);
    }
  }, [hud.throttle, hud.afterburner, throttleDragging]);

  // Cannon / Flak hold state
  const gunPointerId = useRef<number | null>(null);
  const [gunHeld, setGunHeld] = useState(false);

  // Yaw button hold state
  const [yawHeld, setYawHeld] = useState<-1 | 0 | 1>(0);

  // AA Turret drag-to-aim pad
  const turretPointerId = useRef<number | null>(null);
  const lastTurretPos = useRef<{ x: number; y: number } | null>(null);
  const [turretActive, setTurretActive] = useState(false);
  const [aaZoomHeld, setAaZoomHeld] = useState(false);

  // Reset transient inputs if component unmounts
  useEffect(() => {
    return () => {
      onTouchInput({
        active: false,
        pitch: 0,
        roll: 0,
        yaw: 0,
        firingCannon: false,
        brake: false,
        zoom: false,
      });
    };
  }, [onTouchInput]);

  // --- Stick Handlers ---
  const updateStickFromClient = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const rawDx = clientX - cx;
    const rawDy = clientY - cy;
    const dist = Math.hypot(rawDx, rawDy);
    const scale = dist > STICK_MAX_RADIUS ? STICK_MAX_RADIUS / dist : 1;
    const dx = rawDx * scale;
    const dy = rawDy * scale;

    setStickOffset({ x: dx, y: dy });

    const nx = dx / STICK_MAX_RADIUS;
    const ny = dy / STICK_MAX_RADIUS;
    const mag = Math.hypot(nx, ny);
    if (mag < STICK_DEADZONE) {
      onTouchInput({ active: true, pitch: 0, roll: 0 });
      return;
    }
    // Smooth curve with deadzone removed so fine aiming feels natural
    const normFactor = (mag - STICK_DEADZONE) / (1 - STICK_DEADZONE);
    const ux = (nx / mag) * normFactor;
    const uy = (ny / mag) * normFactor;
    // Match desktop mapping: W/Up -> +pitch, A/Left -> +roll, D/Right -> -roll
    onTouchInput({
      active: true,
      pitch: clamp(-uy, -1, 1),
      roll: clamp(-ux, -1, 1),
    });
  };

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (stickPointerId.current !== null) return;
    stickPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setStickActive(true);
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    stickPointerId.current = null;
    setStickActive(false);
    setStickOffset({ x: 0, y: 0 });
    onTouchInput({ active: false, pitch: 0, roll: 0 });
  };

  // --- Held Continuous Throttle Slider Handlers ---
  const updateThrottleFromClient = (clientY: number) => {
    const el = throttleTrackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const frac = clamp(1 - (clientY - rect.top) / Math.max(1, rect.height), 0, 1);

    if (hasAfterburner) {
      // Top 16% engages afterburner (AB); 0..84% maps cleanly to 0..100% MIL
      if (frac >= 0.86) {
        setThrottleUi(1);
        setAbUi(true);
        onTouchInput({ throttleTarget: 1, afterburner: true, brake: false });
      } else {
        const mil = clamp(frac / 0.84, 0, 1);
        setThrottleUi(mil);
        setAbUi(false);
        onTouchInput({ throttleTarget: mil, afterburner: false, brake: mil <= 0.02 });
      }
    } else {
      setThrottleUi(frac);
      setAbUi(false);
      onTouchInput({ throttleTarget: frac, afterburner: false, brake: frac <= 0.02 });
    }
  };

  const handleThrottleDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (throttlePointerId.current !== null) return;
    throttlePointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setThrottleDragging(true);
    updateThrottleFromClient(e.clientY);
  };

  const handleThrottleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (throttlePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateThrottleFromClient(e.clientY);
  };

  const handleThrottleUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (throttlePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    throttlePointerId.current = null;
    setThrottleDragging(false);
    // Intentionally keep throttleTarget held after release!
  };

  // --- Cannon / Flak Hold Handlers ---
  const handleGunDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (gunPointerId.current !== null) return;
    gunPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setGunHeld(true);
    onTouchInput({ firingCannon: true });
  };

  const handleGunUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (gunPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    gunPointerId.current = null;
    setGunHeld(false);
    onTouchInput({ firingCannon: false });
  };

  // --- Yaw Button Hold ---
  const handleYawDown = (dir: -1 | 1) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setYawHeld(dir);
    onTouchInput({ yaw: dir });
  };

  const handleYawUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setYawHeld(0);
    onTouchInput({ yaw: 0 });
  };

  // --- AA Turret Drag-to-Aim Handlers ---
  const handleTurretDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (turretPointerId.current !== null) return;
    turretPointerId.current = e.pointerId;
    lastTurretPos.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
    setTurretActive(true);
  };

  const handleTurretMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (turretPointerId.current !== e.pointerId || !lastTurretPos.current) return;
    e.stopPropagation();
    const dx = e.clientX - lastTurretPos.current.x;
    const dy = e.clientY - lastTurretPos.current.y;
    lastTurretPos.current = { x: e.clientX, y: e.clientY };
    const sens = aaZoomHeld ? 0.003 : 0.0068;
    onAdjustAaTurret(dx * sens, dy * sens);
  };

  const handleTurretUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (turretPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    turretPointerId.current = null;
    lastTurretPos.current = null;
    setTurretActive(false);
  };

  const fireAction = (action: TouchAction) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    onTouchAction(action);
  };

  const throttlePct = Math.round(throttleUi * 100);
  const knobBottomPct = hasAfterburner
    ? abUi
      ? 92
      : clamp(throttleUi * 84, 0, 84)
    : clamp(throttleUi * 100, 0, 100);

  const heatPct = Math.round(hud.cannonHeat * 100);

  const panelBg = { backgroundColor: 'rgba(8, 16, 26, 0.78)' };
  const padBg = { backgroundColor: 'rgba(7, 15, 25, 0.56)' };

  return (
    <div className="pointer-events-none fixed inset-0 z-30 select-none touch-none font-mono-hud">
      {/* Dismissible Non-blocking Portrait Orientation Banner */}
      {isPortrait && !portraitDismissed && (
        <div
          className="pointer-events-auto fixed left-1/2 -translate-x-1/2 flex items-center gap-2 px-3 py-1.5 rounded border border-amber-400/70 text-amber-100 text-[11px] font-bold shadow-lg"
          style={{
            top: 'calc(env(safe-area-inset-top, 0px) + 52px)',
            backgroundColor: 'rgba(26, 18, 6, 0.92)',
          }}
        >
          <RotateCcw className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="whitespace-nowrap">가로 모드 권장 · 화면 회전 시 조종이 편합니다</span>
          <button
            type="button"
            onClick={() => setPortraitDismissed(true)}
            className="p-0.5 text-amber-300 hover:text-amber-100 cursor-pointer"
            aria-label="닫기"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Quick-Action Strip (safe-area aware) */}
      <div
        className="pointer-events-auto fixed right-2 flex items-center gap-1 overflow-x-auto max-w-[96vw]"
        style={{
          top: 'calc(env(safe-area-inset-top, 0px) + 6px)',
          right: 'calc(env(safe-area-inset-right, 0px) + 8px)',
        }}
      >
        {!isAa && (
          <>
            <button
              type="button"
              onPointerDown={fireAction('TOGGLE_GEAR')}
              className={`px-2 py-1.5 rounded border text-[10px] font-bold whitespace-nowrap cursor-pointer ${
                hud.gearDown
                  ? 'border-sky-400 text-sky-200'
                  : 'border-slate-600/80 text-slate-300'
              }`}
              style={{ backgroundColor: hud.gearDown ? 'rgba(12, 54, 82, 0.86)' : 'rgba(8, 16, 26, 0.78)' }}
            >
              GEAR
            </button>
            {hud.vtolCapable && (
              <button
                type="button"
                onPointerDown={fireAction('TOGGLE_VTOL')}
                className={`px-2 py-1.5 rounded border text-[10px] font-bold whitespace-nowrap cursor-pointer ${
                  hud.vtolHover
                    ? 'border-emerald-400 text-emerald-200'
                    : 'border-amber-500/70 text-amber-200'
                }`}
                style={{ backgroundColor: hud.vtolHover ? 'rgba(8, 62, 46, 0.88)' : 'rgba(8, 16, 26, 0.78)' }}
              >
                VTOL
              </button>
            )}
            <button
              type="button"
              onPointerDown={fireAction('CYCLE_FLAPS')}
              className={`px-2 py-1.5 rounded border text-[10px] font-bold whitespace-nowrap cursor-pointer ${
                hud.flapsLevel > 0 ? 'border-cyan-400 text-cyan-200' : 'border-slate-600/80 text-slate-300'
              }`}
              style={{ backgroundColor: hud.flapsLevel > 0 ? 'rgba(12, 58, 72, 0.86)' : 'rgba(8, 16, 26, 0.78)' }}
            >
              FLP:{hud.flapsLevel === 0 ? 'U' : hud.flapsLevel === 1 ? 'C' : 'L'}
            </button>
            <button
              type="button"
              onPointerDown={fireAction('TOGGLE_AIRBRAKE')}
              className={`px-2 py-1.5 rounded border text-[10px] font-bold whitespace-nowrap cursor-pointer ${
                hud.airbrake ? 'border-amber-400 text-amber-200' : 'border-slate-600/80 text-slate-300'
              }`}
              style={{ backgroundColor: hud.airbrake ? 'rgba(78, 48, 8, 0.88)' : 'rgba(8, 16, 26, 0.78)' }}
            >
              BRK
            </button>
            <button
              type="button"
              onPointerDown={fireAction('TOGGLE_ECM')}
              className={`px-2 py-1.5 rounded border text-[10px] font-bold whitespace-nowrap cursor-pointer ${
                hud.ecmActive ? 'border-indigo-400 text-indigo-200' : 'border-slate-600/80 text-slate-300'
              }`}
              style={{ backgroundColor: hud.ecmActive ? 'rgba(38, 30, 88, 0.88)' : 'rgba(8, 16, 26, 0.78)' }}
            >
              ECM
            </button>
            <button
              type="button"
              onPointerDown={fireAction('TOGGLE_RADAR_EMITTING')}
              className={`px-2 py-1.5 rounded border text-[10px] font-bold whitespace-nowrap cursor-pointer ${
                hud.radarEmitting ? 'border-emerald-500/80 text-emerald-200' : 'border-amber-400 text-amber-200'
              }`}
              style={panelBg}
            >
              {hud.radarEmitting ? 'RDR' : 'SIL'}
            </button>
          </>
        )}
        <button
          type="button"
          onPointerDown={fireAction('CYCLE_CAMERA')}
          className="px-2 py-1.5 rounded border border-slate-600/80 text-sky-200 flex items-center gap-1 text-[10px] font-bold cursor-pointer"
          style={panelBg}
          aria-label="시점 전환"
        >
          <Camera className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">
            {hud.cameraMode === 'COCKPIT' ? '1인칭' : hud.cameraMode === 'TACTICAL' ? '전술' : '추적'}
          </span>
        </button>
        <button
          type="button"
          onPointerDown={fireAction('TOGGLE_MAP')}
          className="px-2 py-1.5 rounded border border-slate-600/80 text-emerald-300 flex items-center gap-1 text-[10px] font-bold cursor-pointer"
          style={panelBg}
          aria-label="전술 지도"
        >
          <MapIcon className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onPointerDown={fireAction('TOGGLE_MUTE')}
          className="p-1.5 rounded border border-slate-600/80 text-slate-200 cursor-pointer"
          style={panelBg}
          aria-label="음소거"
        >
          {hud.muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onDisableTouchUi();
          }}
          className="p-1.5 rounded border border-cyan-500/60 text-cyan-300 cursor-pointer"
          style={panelBg}
          aria-label="터치 UI 숨기기"
          title="터치 컨트롤 숨기기"
        >
          <Smartphone className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onPointerDown={fireAction('PAUSE')}
          className="p-1.5 rounded border border-slate-600/80 text-slate-100 cursor-pointer"
          style={panelBg}
          aria-label="일시정지"
        >
          <Pause className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Left Thumb Zone: Held Throttle Slider (Aircraft) + Virtual Joystick + Yaw */}
      <div
        className="pointer-events-auto fixed flex items-end gap-2.5"
        style={{
          left: 'calc(env(safe-area-inset-left, 0px) + 12px)',
          bottom: 'calc(env(safe-area-inset-bottom, 0px) + 14px)',
        }}
      >
        {/* Vertical Held Throttle Slider (Aircraft only) */}
        {!isAa && (
          <div className="flex flex-col items-center gap-1">
            <div className="text-[9.5px] font-bold tracking-wider text-center px-1.5 py-0.5 rounded border border-slate-700/80 tabular-nums"
              style={{
                backgroundColor: abUi ? 'rgba(102, 24, 34, 0.92)' : 'rgba(8, 16, 26, 0.85)',
                color: abUi ? '#fda4af' : '#39ff88',
              }}
            >
              {hud.engineFlameout ? 'OUT' : abUi ? 'AB' : `${throttlePct}%`}
            </div>
            <div
              ref={throttleTrackRef}
              onPointerDown={handleThrottleDown}
              onPointerMove={handleThrottleMove}
              onPointerUp={handleThrottleUp}
              onPointerCancel={handleThrottleUp}
              className="relative w-12 h-36 rounded-lg border border-slate-500/65 touch-none cursor-ns-resize flex items-center justify-center"
              style={padBg}
              aria-label="쓰로틀 조절 (유지)"
            >
              {/* Detent marks */}
              {hasAfterburner && (
                <div className="absolute left-1 right-1 border-t border-rose-400/75 text-[7.5px] text-rose-300 font-bold text-center leading-none pt-0.5" style={{ top: '14%' }}>
                  AB
                </div>
              )}
              <div className="absolute left-1.5 right-1.5 border-t border-[#39ff88]/40" style={{ top: hasAfterburner ? '50%' : '50%' }} />
              <div className="absolute bottom-1 text-[7.5px] text-slate-400 font-bold">IDLE</div>

              {/* Active fill bar */}
              <div
                className="w-2.5 rounded-full absolute bottom-1.5 left-1/2 -translate-x-1/2"
                style={{
                  height: `calc(${knobBottomPct}% - 4px)`,
                  backgroundColor: abUi ? '#f43f5e' : '#39ff88',
                  opacity: 0.72,
                }}
              />

              {/* Draggable Handle */}
              <div
                className={`absolute left-1 right-1 h-5 -translate-y-1/2 rounded border-2 shadow ${
                  abUi
                    ? 'border-rose-300 bg-rose-900/95'
                    : throttleDragging
                      ? 'border-sky-300 bg-sky-900/95'
                      : 'border-[#39ff88] bg-slate-900/95'
                }`}
                style={{ bottom: `calc(${knobBottomPct}% - 10px)` }}
              />
            </div>
            {specs.swingWing && (
              <div className="text-[8.5px] text-cyan-300 font-bold px-1 rounded border border-cyan-500/40" style={panelBg}>
                익 {Math.round(hud.wingSweep * 100)}%
              </div>
            )}
          </div>
        )}

        {/* Virtual Flight Stick + Rudder Yaw */}
        <div className="flex flex-col items-center gap-1.5">
          {!isAa && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onPointerDown={handleYawDown(1)}
                onPointerUp={handleYawUp}
                onPointerCancel={handleYawUp}
                className={`w-12 py-1 rounded border text-[9.5px] font-bold cursor-pointer ${
                  yawHeld === 1 ? 'border-sky-300 text-sky-100' : 'border-slate-600/75 text-slate-300'
                }`}
                style={{ backgroundColor: yawHeld === 1 ? 'rgba(14, 72, 110, 0.9)' : 'rgba(8, 16, 26, 0.72)' }}
              >
                ◀ Y
              </button>
              <button
                type="button"
                onPointerDown={handleYawDown(-1)}
                onPointerUp={handleYawUp}
                onPointerCancel={handleYawUp}
                className={`w-12 py-1 rounded border text-[9.5px] font-bold cursor-pointer ${
                  yawHeld === -1 ? 'border-sky-300 text-sky-100' : 'border-slate-600/75 text-slate-300'
                }`}
                style={{ backgroundColor: yawHeld === -1 ? 'rgba(14, 72, 110, 0.9)' : 'rgba(8, 16, 26, 0.72)' }}
              >
                Y ▶
              </button>
            </div>
          )}

          <div
            ref={stickRef}
            onPointerDown={handleStickDown}
            onPointerMove={handleStickMove}
            onPointerUp={handleStickUp}
            onPointerCancel={handleStickUp}
            className={`relative w-[124px] h-[124px] sm:w-[138px] sm:h-[138px] rounded-full border-2 touch-none flex items-center justify-center ${
              stickActive ? 'border-sky-400/90' : 'border-slate-400/50'
            }`}
            style={padBg}
            aria-label={isAa ? '차량 이동 조이스틱' : '비행 조종간'}
          >
            {/* Crosshair guides */}
            <div className="absolute left-3 right-3 h-px bg-[#39ff88]/25 pointer-events-none" />
            <div className="absolute top-3 bottom-3 w-px bg-[#39ff88]/25 pointer-events-none" />
            <div className="absolute w-14 h-14 rounded-full border border-[#39ff88]/20 pointer-events-none" />
            <span className="absolute top-1.5 text-[8px] text-slate-400 font-bold pointer-events-none">
              {isAa ? 'FWD' : hud.invertPitch ? 'DN' : 'UP'}
            </span>
            <span className="absolute bottom-1.5 text-[8px] text-slate-400 font-bold pointer-events-none">
              {isAa ? 'REV' : hud.invertPitch ? 'UP' : 'DN'}
            </span>

            {/* Thumb puck */}
            <div
              className={`w-12 h-12 rounded-full border-2 pointer-events-none flex items-center justify-center ${
                stickActive
                  ? 'border-sky-300 bg-sky-500/45'
                  : 'border-[#39ff88]/75 bg-slate-800/80'
              }`}
              style={{
                transform: `translate3d(${stickOffset.x.toFixed(1)}px, ${stickOffset.y.toFixed(1)}px, 0)`,
              }}
            >
              <div className="w-3 h-3 rounded-full bg-slate-100/80" />
            </div>
          </div>
        </div>
      </div>

      {/* Right Thumb Zone: Combat Cluster / AA Turret Pad */}
      <div
        className="pointer-events-auto fixed flex flex-col items-end gap-2"
        style={{
          right: 'calc(env(safe-area-inset-right, 0px) + 12px)',
          bottom: 'calc(env(safe-area-inset-bottom, 0px) + 14px)',
        }}
      >
        {isAa ? (
          <>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onPointerDown={fireAction('CYCLE_TARGET')}
                className="px-3 py-2 rounded-lg border border-slate-500/75 text-slate-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                style={panelBg}
              >
                <Crosshair className="w-3.5 h-3.5 text-emerald-300" />
                TGT
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  const next = !aaZoomHeld;
                  setAaZoomHeld(next);
                  onTouchInput({ zoom: next });
                }}
                className={`px-3 py-2 rounded-lg border text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                  aaZoomHeld ? 'border-sky-400 text-sky-200' : 'border-slate-500/75 text-slate-200'
                }`}
                style={{ backgroundColor: aaZoomHeld ? 'rgba(12, 54, 82, 0.9)' : 'rgba(8, 16, 26, 0.78)' }}
              >
                <ZoomIn className="w-3.5 h-3.5" />
                2.5x
              </button>
            </div>

            <div className="flex items-end gap-2.5">
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onPointerDown={fireAction('FIRE_IR')}
                  disabled={hud.missiles <= 0}
                  className={`w-16 h-14 rounded-xl border-2 flex flex-col items-center justify-center font-bold cursor-pointer disabled:opacity-40 ${
                    isIrLocked
                      ? 'border-emerald-400 text-emerald-100'
                      : 'border-amber-400/80 text-amber-200'
                  }`}
                  style={{ backgroundColor: isIrLocked ? 'rgba(6, 78, 59, 0.9)' : 'rgba(20, 20, 24, 0.8)' }}
                >
                  <span className="text-[11px]">SAM</span>
                  <span className="text-[10px] tabular-nums">{hud.missiles}/{hud.maxMissiles}</span>
                </button>
                <button
                  type="button"
                  onPointerDown={handleGunDown}
                  onPointerUp={handleGunUp}
                  onPointerCancel={handleGunUp}
                  className={`w-16 h-16 rounded-full border-2 flex flex-col items-center justify-center font-bold cursor-pointer ${
                    hud.cannonOverheated
                      ? 'border-rose-500 text-rose-200'
                      : gunHeld
                        ? 'border-amber-300 text-amber-100'
                        : 'border-[#39ff88]/80 text-[#39ff88]'
                  }`}
                  style={{ backgroundColor: gunHeld ? 'rgba(120, 62, 12, 0.9)' : 'rgba(8, 22, 18, 0.82)' }}
                >
                  <span className="text-[11px]">FLAK</span>
                  <span className="text-[9px] tabular-nums">{heatPct}%</span>
                </button>
              </div>

              <div
                onPointerDown={handleTurretDown}
                onPointerMove={handleTurretMove}
                onPointerUp={handleTurretUp}
                onPointerCancel={handleTurretUp}
                className={`w-28 h-28 rounded-xl border-2 flex flex-col items-center justify-center text-[10px] text-emerald-200 touch-none ${
                  turretActive ? 'border-emerald-400' : 'border-slate-500/60'
                }`}
                style={padBg}
              >
                <Crosshair className="w-6 h-6 text-emerald-300/75 mb-1" />
                <span className="font-bold">포탑 조준</span>
                <span className="text-[8.5px] text-slate-400">드래그 회전</span>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Upper Utility Row: Target Cycle + Countermeasures */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onPointerDown={fireAction('CYCLE_TARGET')}
                className="px-2.5 py-2 rounded-lg border border-slate-500/75 text-slate-100 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                style={panelBg}
              >
                <Crosshair className="w-3.5 h-3.5 text-[#39ff88]" />
                <span>공중</span>
              </button>
              {hasBombs && (
                <button
                  type="button"
                  onPointerDown={fireAction('CYCLE_GROUND')}
                  className="px-2.5 py-2 rounded-lg border border-amber-500/60 text-amber-200 text-[10px] font-bold cursor-pointer"
                  style={panelBg}
                >
                  지상
                </button>
              )}
              <button
                type="button"
                onPointerDown={fireAction('FLARE')}
                disabled={hud.flares <= 0}
                className={`px-2.5 py-1.5 rounded-lg border text-[9.5px] font-bold tabular-nums cursor-pointer disabled:opacity-40 flex flex-col items-center leading-tight ${
                  hud.missileWarning && hud.incomingSeeker === 'IR'
                    ? 'border-rose-400 text-rose-100'
                    : 'border-amber-400/70 text-amber-200'
                }`}
                style={{
                  backgroundColor:
                    hud.missileWarning && hud.incomingSeeker === 'IR'
                      ? 'rgba(136, 19, 55, 0.92)'
                      : 'rgba(8, 16, 26, 0.8)',
                }}
              >
                <span>FLR</span>
                <span>{hud.flares}</span>
              </button>
              <button
                type="button"
                onPointerDown={fireAction('CHAFF')}
                disabled={hud.chaff <= 0}
                className={`px-2.5 py-1.5 rounded-lg border text-[9.5px] font-bold tabular-nums cursor-pointer disabled:opacity-40 flex flex-col items-center leading-tight ${
                  hud.missileWarning && hud.incomingSeeker === 'RADAR'
                    ? 'border-sky-300 text-sky-100'
                    : 'border-sky-500/70 text-sky-200'
                }`}
                style={{
                  backgroundColor:
                    hud.missileWarning && hud.incomingSeeker === 'RADAR'
                      ? 'rgba(12, 74, 110, 0.92)'
                      : 'rgba(8, 16, 26, 0.8)',
                }}
              >
                <span>CHF</span>
                <span>{hud.chaff}</span>
              </button>
            </div>

            {/* Primary Weapons Cluster */}
            <div className="flex items-end gap-2">
              {hasBombs && hud.bombKind && (
                <button
                  type="button"
                  onPointerDown={fireAction('FIRE_BOMB')}
                  disabled={hud.bombs <= 0 || hud.onGround}
                  className="w-15 h-14 rounded-xl border-2 border-amber-400/80 text-amber-200 flex flex-col items-center justify-center font-bold cursor-pointer disabled:opacity-40"
                  style={{ backgroundColor: 'rgba(42, 26, 8, 0.82)' }}
                >
                  <Bomb className="w-3.5 h-3.5 mb-0.5" />
                  <span className="text-[9px] leading-none truncate max-w-[52px]">
                    {getWeaponShortKo(hud.bombKind)}
                  </span>
                  <span className="text-[9.5px] tabular-nums">{hud.bombs}</span>
                </button>
              )}

              <div className="flex flex-col gap-1.5">
                {hasBvrRadar && hud.radarMissileKind && (
                  <button
                    type="button"
                    onPointerDown={fireAction('FIRE_RADAR')}
                    disabled={hud.radarMissiles <= 0 || hud.onGround}
                    className={`w-16 h-12 rounded-xl border-2 flex flex-col items-center justify-center font-bold cursor-pointer disabled:opacity-40 ${
                      isRadarLocked
                        ? 'border-sky-300 text-sky-100'
                        : 'border-sky-500/75 text-sky-200'
                    }`}
                    style={{
                      backgroundColor: isRadarLocked
                        ? 'rgba(7, 89, 133, 0.92)'
                        : 'rgba(8, 20, 34, 0.82)',
                    }}
                  >
                    <span className="text-[9px] leading-none truncate max-w-[56px]">
                      {getWeaponShortKo(hud.radarMissileKind)}
                    </span>
                    <span className="text-[10px] tabular-nums">
                      {hud.radarMissiles}/{hud.maxRadarMissiles}
                    </span>
                  </button>
                )}

                {hud.maxMissiles > 0 && (
                  <button
                    type="button"
                    onPointerDown={fireAction('FIRE_IR')}
                    disabled={hud.missiles <= 0 || hud.onGround}
                    className={`w-16 h-13 rounded-xl border-2 flex flex-col items-center justify-center font-bold cursor-pointer disabled:opacity-40 ${
                      isIrLocked
                        ? 'border-emerald-300 text-emerald-100'
                        : 'border-amber-400/75 text-amber-100'
                    }`}
                    style={{
                      backgroundColor: isIrLocked
                        ? 'rgba(6, 95, 70, 0.92)'
                        : 'rgba(18, 22, 30, 0.82)',
                    }}
                  >
                    <span className="text-[9px] leading-none truncate max-w-[56px]">
                      {getWeaponShortKo(hud.irMissileKind)}
                    </span>
                    <span className="text-[10px] tabular-nums">
                      {hud.missiles}/{hud.maxMissiles}
                    </span>
                  </button>
                )}
              </div>

              {/* Large GUN Hold Trigger */}
              <button
                type="button"
                onPointerDown={handleGunDown}
                onPointerUp={handleGunUp}
                onPointerCancel={handleGunUp}
                className={`relative w-[76px] h-[76px] sm:w-[84px] sm:h-[84px] rounded-full border-2 flex flex-col items-center justify-center font-bold cursor-pointer overflow-hidden ${
                  hud.cannonOverheated
                    ? 'border-rose-500 text-rose-200'
                    : gunHeld
                      ? 'border-amber-300 text-amber-100'
                      : 'border-[#39ff88]/85 text-[#39ff88]'
                }`}
                style={{
                  backgroundColor: hud.cannonOverheated
                    ? 'rgba(76, 16, 26, 0.88)'
                    : gunHeld
                      ? 'rgba(116, 56, 10, 0.92)'
                      : 'rgba(7, 22, 18, 0.84)',
                }}
              >
                <div
                  className="absolute bottom-0 left-0 right-0 pointer-events-none"
                  style={{
                    height: `${heatPct}%`,
                    backgroundColor: hud.cannonOverheated
                      ? 'rgba(244, 63, 94, 0.35)'
                      : 'rgba(251, 191, 36, 0.22)',
                  }}
                />
                <Shield className="w-4 h-4 mb-0.5 relative z-10" />
                <span className="text-[12px] tracking-wider relative z-10">GUN</span>
                <span className="text-[9px] tabular-nums relative z-10">
                  {hud.cannonOverheated ? '과열' : `${heatPct}%`}
                </span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
