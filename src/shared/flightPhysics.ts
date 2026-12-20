import type {
  AircraftFlightSpec,
  AircraftPartHealth,
  Quat,
  Vec3,
  WeatherMode,
} from './protocol';
import { clamp, rotateVecByQuat, vecDot, vecLen, vecNorm } from './simMath';
import { derivePartFlightEffects } from './damageModel';

export const GRAVITY_ACCEL = 9.81; // Real Earth gravity (m/s^2)

export interface AerodynamicInput {
  pitchCmd: number; // -1..1
  rollCmd: number; // -1..1
  yawCmd: number; // -1..1
  throttle: number; // 0..1
  afterburner: boolean;
  gearDown: boolean;
  flapsLevel: 0 | 1 | 2;
  airbrake: boolean;
  vtolHover: boolean;
  wheelBrake: boolean;
}

export interface FlightEnvInput {
  groundHeightM: number;
  onRunway: boolean;
  onCarrierDeck: boolean;
  weather: WeatherMode;
  timeSec: number;
  arenaRadius: number;
}

export interface FlightPhysicsState {
  pos: Vec3;
  quat: Quat;
  vel: Vec3;
  speed: number;
  iasSpeed: number;
  mach: number;
  aoaDeg: number;
  airDensityRatio: number;
  gLoad: number;
  gStamina: number; // 0..100
  engineTemp: number; // Celsius
  fuel: number;
  onGround: boolean;
  vtolHover: boolean;
  gearDown: boolean;
  flapsLevel: 0 | 1 | 2;
  airbrake: boolean;
  wingSweep: number;
  carrierArrested: boolean;
  stalled: boolean;
  stallIntensity: number; // 0..1
  overGEventDamage: number;
  hardLandingGearDamage: number;
  crashed: boolean;
}

export interface AerodynamicCoefficients {
  stallAoaDeg: number;
  serviceCeilingM: number;
  cd0: number;
  inducedDragK: number;
  clSlope: number;
  wingLoadingFactor: number;
}

export function getAerodynamicCoefficients(spec: AircraftFlightSpec): AerodynamicCoefficients {
  const stallAoaDeg =
    spec.stallAoaDeg ??
    (spec.thrustVectoring ? 34 : spec.swingWing ? 24 : spec.role === 'BOMBER' ? 16 : 21);
  const serviceCeilingM =
    spec.serviceCeilingM ??
    (spec.role === 'INTERCEPTOR'
      ? 9200
      : spec.role === 'AWACS' || spec.role === 'TANKER'
        ? 7600
        : spec.role === 'BOMBER'
          ? 7400
          : spec.role === 'ATTACKER'
            ? 5600
            : 7800);
  const cd0 = spec.cd0 ?? (spec.role === 'BOMBER' ? 0.024 : spec.role === 'ATTACKER' ? 0.022 : 0.0155);
  const inducedDragK =
    spec.inducedDragK ?? (spec.thrustVectoring ? 0.042 : spec.role === 'INTERCEPTOR' ? 0.056 : 0.048);
  const wingLoadingFactor = spec.wingLoadingFactor ?? 1.0;

  return {
    stallAoaDeg,
    serviceCeilingM,
    cd0,
    inducedDragK,
    clSlope: 0.095,
    wingLoadingFactor,
  };
}

/**
 * Exponential ISA-like density lapse curve: sea level = 1.0, drops smoothly with altitude.
 */
export function computeAirDensityRatio(altitudeM: number): number {
  const alt = clamp(altitudeM, 0, 26000);
  return clamp(Math.exp(-alt / 8400), 0.14, 1.0);
}

/**
 * Acoustic speed drops gently in the troposphere.
 */
export function computeSpeedOfSound(altitudeM: number): number {
  return Math.max(295, 340.3 - clamp(altitudeM, 0, 11000) * 0.004);
}

export function computeIasSpeed(tasMs: number, densityRatio: number): number {
  return tasMs * Math.sqrt(Math.max(0.14, densityRatio));
}

function mulQuat(a: Quat, b: Quat): Quat {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  };
}

function normalizeQuat(q: Quat): Quat {
  const len = Math.hypot(q.x, q.y, q.z, q.w) || 1;
  return { x: q.x / len, y: q.y / len, z: q.z / len, w: q.w / len };
}

function axisAngleQuat(axis: Vec3, angleRad: number): Quat {
  const half = angleRad * 0.5;
  const s = Math.sin(half);
  return {
    x: axis.x * s,
    y: axis.y * s,
    z: axis.z * s,
    w: Math.cos(half),
  };
}

/**
 * Pure TypeScript 6-DOF aerodynamic fixed-wing solver decoupled from Three.js.
 * Computes lift, parasitic & induced drag, stall & recovery, altitude air density,
 * speed-dependent control authority, G-load/stamina, modular damage degradation,
 * takeoff/landing roll, carrier catapult/arresting hook, and weather gusts.
 */
export function stepFixedWingFlight(
  prev: FlightPhysicsState,
  input: AerodynamicInput,
  spec: AircraftFlightSpec,
  parts: AircraftPartHealth | undefined,
  env: FlightEnvInput,
  dtRaw: number,
): FlightPhysicsState {
  const dt = clamp(dtRaw, 0.001, 0.05);
  const effects = derivePartFlightEffects(parts);
  const aero = getAerodynamicCoefficients(spec);

  const pos = { ...prev.pos };
  let quat = normalizeQuat(prev.quat);
  let vel = { ...prev.vel };

  // Check gear jam from battle damage
  const gearDown = effects.gearJammed ? prev.gearDown : input.gearDown;
  const flapsLevel = input.flapsLevel;
  const airbrake = input.airbrake;

  // Airframe axes in world coordinates (Three.js aircraft convention: nose = -Z, up = +Y, right = +X)
  let fwd = vecNorm(rotateVecByQuat({ x: 0, y: 0, z: -1 }, quat));
  let right = vecNorm(rotateVecByQuat({ x: 1, y: 0, z: 0 }, quat));
  let up = vecNorm(rotateVecByQuat({ x: 0, y: 1, z: 0 }, quat));

  const densityRatio = computeAirDensityRatio(pos.y);
  const soundSpeed = computeSpeedOfSound(pos.y);

  // Weather wind & turbulence
  let windX = 0;
  let windZ = 0;
  let turbRoll = 0;
  let turbPitch = 0;
  if (env.weather === 'OVERCAST') {
    windX = 4.5;
    windZ = -2.2;
    turbRoll = Math.sin(env.timeSec * 2.1 + pos.x * 0.01) * 0.03;
  } else if (env.weather === 'STORM') {
    windX = 11.5 + Math.sin(env.timeSec * 0.35) * 4.0;
    windZ = -6.5 + Math.cos(env.timeSec * 0.28) * 3.0;
    turbRoll = Math.sin(env.timeSec * 4.3 + pos.z * 0.02) * 0.14;
    turbPitch = Math.cos(env.timeSec * 3.7 + pos.x * 0.02) * 0.09;
  }

  const airVel: Vec3 = prev.onGround
    ? { ...vel }
    : { x: vel.x - windX, y: vel.y, z: vel.z - windZ };
  const airSpeed = vecLen(airVel);
  const iasSpeed = computeIasSpeed(airSpeed, densityRatio);
  const mach = airSpeed / Math.max(250, soundSpeed);

  // Angle of attack (degrees) between nose vector and airflow velocity
  const vFwd = vecDot(airVel, fwd);
  const vUp = vecDot(airVel, up);
  const aoaRad = airSpeed > 8 ? Math.atan2(-vUp, Math.max(4, vFwd)) : 0;
  const aoaDeg = clamp((aoaRad * 180) / Math.PI, -45, 55);

  // Stall calculation (IAS-based, delayed by flaps and thrust vectoring)
  const flapStallOffset = flapsLevel === 2 ? -10 : flapsLevel === 1 ? -5 : 0;
  const effectiveStallSpeed = Math.max(0, spec.minSpeed + flapStallOffset);
  const vtolActive = spec.vtolCapable && input.vtolHover;

  const isSpeedStall = !prev.onGround && !vtolActive && spec.minSpeed > 0 && iasSpeed < effectiveStallSpeed;
  const isAoaStall = !prev.onGround && !vtolActive && Math.abs(aoaDeg) > aero.stallAoaDeg && airSpeed > 18;
  const stalled = isSpeedStall || isAoaStall;

  const speedStallFactor =
    effectiveStallSpeed > 1 ? clamp((effectiveStallSpeed - iasSpeed) / Math.max(12, effectiveStallSpeed * 0.45), 0, 1) : 0;
  const aoaStallFactor = clamp((Math.abs(aoaDeg) - aero.stallAoaDeg) / 14, 0, 1);
  const stallIntensity = stalled ? clamp(Math.max(speedStallFactor, aoaStallFactor), 0.08, 1) : 0;

  // Dynamic pressure Q scaling for aerodynamic control authority (agile and responsive)
  const dynamicAuthority = clamp(
    (iasSpeed / Math.max(44, spec.minSpeed * 0.98 + 22)) * (0.62 + 0.38 * densityRatio),
    vtolActive ? 0.72 : 0.48,
    1.08,
  );
  // Subtle high-Mach control stiffening (aircraft feel weightier at top speed)
  const highSpeedStiff = mach > 1.35 ? clamp(1.12 - (mach - 1.35) * 0.2, 0.78, 1.0) : 1.0;

  // Responsive, well-balanced angular rates: crisp dogfight turns & effortless Q/E left-right yaw
  const pitchRate =
    spec.pitchRate * 0.78 * effects.pitchAuthority * dynamicAuthority * highSpeedStiff * (stalled ? 0.65 : 1.0);
  const rollRate =
    spec.rollRate * 0.74 * effects.rollAuthority * dynamicAuthority * (stalled ? 0.62 : 1.0);
  const yawRate = spec.yawRate * 1.08 * effects.yawAuthority * dynamicAuthority;

  // Smooth progressive curve: fine precision near center, full authority on hold
  const curveCmd = (v: number) => {
    const c = clamp(v, -1, 1);
    return 0.82 * c + 0.18 * Math.sign(c) * c * c;
  };

  // G-load control authority degradation: minimal (keeps high responsiveness even under G-strain)
  const pilotEfficiency = prev.gStamina < 15 ? clamp(0.84 + (prev.gStamina / 15) * 0.16, 0.84, 1) : 1.0;

  let dPitch = curveCmd(input.pitchCmd) * pitchRate * pilotEfficiency * dt;
  let dRoll = -curveCmd(input.rollCmd) * rollRate * pilotEfficiency * dt;
  let dYaw = -curveCmd(input.yawCmd) * yawRate * dt;
  let dWorldTurnYaw = 0;

  // Fly-by-wire (FBW) stability augmentation — strong coordinated left/right bank-to-turn around WORLD Y axis
  if (!prev.onGround && !vtolActive) {
    // 1. Coordinated Turn around WORLD up-axis so banking left/right carves a crisp left/right turn
    const bankMagnitude = -right.y; // + when right wing down (banking right)
    dWorldTurnYaw = -bankMagnitude * clamp(30.0 / Math.max(58, airSpeed), 0.18, 0.56) * dt;

    // 2. Gentle wing-leveler ONLY when nearly wings-level AND hands completely off
    if (Math.abs(input.rollCmd) < 0.03 && Math.abs(input.pitchCmd) < 0.03 && Math.abs(right.y) < 0.2) {
      dRoll += -right.y * 0.34 * dt;
    }
  }

  // Smooth aerodynamic stall nose-drop (predictable recovery, no chaotic jerk)
  if (stalled && !prev.onGround) {
    dPitch -= stallIntensity * 0.42 * dt;
  }

  // Wing damage asymmetry & weather turbulence in flight
  if (!prev.onGround) {
    dRoll += (effects.rollAsymmetry + turbRoll) * dt;
    dPitch += turbPitch * dt;
  }

  // Ground steering: zero rotation when stationary, smooth progressive nosewheel authority on roll, wings-level stabilization
  if (prev.onGround) {
    const groundSpeed = Math.hypot(vel.x, vel.z);
    dRoll = -clamp(right.y, -0.5, 0.5) * 6.0 * dt;
    const minRotateSpeed = Math.max(38, spec.minSpeed * 0.62);
    if (airSpeed < minRotateSpeed && !vtolActive) {
      dPitch = Math.min(dPitch, 0) - clamp(fwd.y, -0.45, 0.45) * 4.5 * dt;
    } else if (input.pitchCmd > 0.05) {
      dPitch = Math.max(0, dPitch);
    } else {
      dPitch = -clamp(fwd.y, -0.45, 0.45) * 3.5 * dt;
    }
    const combinedSteer = clamp(input.yawCmd + input.rollCmd * 0.85, -1, 1);
    const groundSpeedSteer =
      groundSpeed < 1.2
        ? 0
        : clamp((groundSpeed - 1.2) / 14, 0, 1.0) * clamp(1.15 - groundSpeed / 130, 0.4, 1.0);
    dYaw = -combinedSteer * Math.max(0.75, spec.yawRate * 0.9) * dt * groundSpeedSteer;
  }

  // Apply local body rotations (yaw, pitch, roll), then world-Y coordinated turn
  const qYaw = axisAngleQuat({ x: 0, y: 1, z: 0 }, dYaw);
  const qPitch = axisAngleQuat({ x: 1, y: 0, z: 0 }, dPitch);
  const qRoll = axisAngleQuat({ x: 0, y: 0, z: 1 }, dRoll);
  quat = normalizeQuat(mulQuat(quat, mulQuat(mulQuat(qYaw, qPitch), qRoll)));
  if (Math.abs(dWorldTurnYaw) > 1e-6) {
    const qWorldTurn = axisAngleQuat({ x: 0, y: 1, z: 0 }, dWorldTurnYaw);
    quat = normalizeQuat(mulQuat(qWorldTurn, quat));
  }

  // Recompute body frame vectors after rotation
  fwd = vecNorm(rotateVecByQuat({ x: 0, y: 0, z: -1 }, quat));
  right = vecNorm(rotateVecByQuat({ x: 1, y: 0, z: 0 }, quat));
  up = vecNorm(rotateVecByQuat({ x: 0, y: 1, z: 0 }, quat));

  // Engine fuel consumption & leaks
  const canBurn = prev.fuel > 0.1;
  const throttle = canBurn ? clamp(input.throttle, 0, 1) : 0;
  const hasAb = spec.abFuelBurnPerSec > spec.milFuelBurnPerSec + 1;
  const afterburner = canBurn && hasAb && input.afterburner && throttle > 0.9;

  const burnRate = canBurn
    ? afterburner
      ? spec.abFuelBurnPerSec
      : spec.milFuelBurnPerSec * (0.18 + 0.82 * throttle)
    : 0;
  const nextFuel = Math.max(0, prev.fuel - (burnRate + effects.fuelLeakKgPerSec) * dt);

  // Engine temperature model (C)
  const targetEgt = canBurn
    ? 410 + throttle * 360 + (afterburner ? 240 : 0) + effects.overheatTempBias
    : 120 + effects.overheatTempBias * 0.4;
  const nextEngineTemp = prev.engineTemp + (targetEgt - prev.engineTemp) * clamp(dt * 1.4, 0, 1);

  // Thrust curve: altitude density + service ceiling lapse + engine health
  const ceilingRatio = clamp((pos.y - aero.serviceCeilingM * 0.72) / (aero.serviceCeilingM * 0.45), 0, 1);
  const thrustDensityFactor = (0.38 + 0.62 * densityRatio) * (1 - ceilingRatio * 0.52);

  const targetCruise = Math.max(70, spec.cruiseSpeed);
  const targetBurner = Math.max(targetCruise * 1.15, spec.burnerSpeed);

  // Smooth realistic thrust profile: 0% throttle = zero forward push so aircraft can fully park/stop
  const throttleNorm = throttle <= 0.03 ? 0 : (throttle - 0.03) / 0.97;
  const milMaxAccel = 22 * spec.accelRate * effects.thrustMult * thrustDensityFactor;
  const burnerRatio = clamp((targetBurner * targetBurner) / (targetCruise * targetCruise), 1.0, 2.8);
  const thrustBaseAccel =
    throttleNorm *
    22 *
    spec.accelRate *
    (afterburner ? burnerRatio : 1.0) *
    effects.thrustMult *
    thrustDensityFactor;
  const rawThrustMag = canBurn ? thrustBaseAccel : 0;

  // Lift & Drag forces
  const flapLiftBonus = flapsLevel === 2 ? 0.46 : flapsLevel === 1 ? 0.24 : 0;
  const clBase = clamp((aoaDeg + 2.2) * aero.clSlope, -1.1, 1.45) + flapLiftBonus;
  const clEffective = isAoaStall ? clBase * (0.48 + 0.52 * (1 - aoaStallFactor)) : clBase;

  // Wings generate lift proportional to q = rho * IAS^2 anchored to real stall/approach speed
  const stallCruiseRef = Math.max(60, spec.minSpeed > 0 ? spec.minSpeed * 1.65 : 95);
  const liftNormSpeed = (iasSpeed / stallCruiseRef) * (iasSpeed / stallCruiseRef);
  const wingLiftMag =
    (prev.onGround && airSpeed < 34) || vtolActive
      ? 0
      : clamp(liftNormSpeed * (0.62 + 0.52 * Math.max(0, clEffective)), 0, 5.2) *
        GRAVITY_ACCEL *
        effects.liftMult *
        aero.wingLoadingFactor;

  // Induced & parasitic drag
  const flapDrag = flapsLevel === 2 ? 0.032 : flapsLevel === 1 ? 0.015 : 0;
  const gearDrag = gearDown ? 0.022 : 0;
  const brakeDrag = airbrake ? 0.12 : 0;
  const waveDrag = mach > 0.96 ? clamp((mach - 0.96) * 0.04, 0, 0.035) : 0;
  const totalCd =
    aero.cd0 +
    aero.inducedDragK * clEffective * clEffective +
    flapDrag +
    gearDrag +
    brakeDrag +
    waveDrag;

  // Single continuous quadratic drag anchored permanently to cruiseSpeed (NO jump when toggling afterburner!)
  const cdRatio = totalCd / Math.max(0.01, aero.cd0);
  const kQuad = Math.max(0.00008, milMaxAccel / (targetCruise * targetCruise));
  const baseQuadDrag = kQuad * airSpeed * airSpeed * (0.82 + 0.18 * cdRatio);
  const extraDecelDrag =
    airSpeed * ((airbrake ? 0.34 : 0) + (gearDown ? 0.035 : 0) + flapsLevel * 0.016) +
    (airbrake ? 9.0 : 0);
  const dragAccelMag = clamp(baseQuadDrag + extraDecelDrag, 0, Math.min(airSpeed * 0.42 + 9, 52));

  // Decompose velocity toward aircraft flight path (crisp weathercock stability aligns flight path with nose)
  const flowDir = airSpeed > 6 ? vecNorm(airVel) : fwd;
  const alignRate = prev.onGround
    ? 14.0
    : (stalled ? 1.2 : 5.4 + spec.climbRate * 0.8) * effects.pitchDamping * clamp(densityRatio * 1.15, 0.48, 1.0);

  // Force accumulation
  let ax = vtolActive ? 0 : fwd.x * rawThrustMag - flowDir.x * dragAccelMag;
  let ay = vtolActive ? -GRAVITY_ACCEL : fwd.y * rawThrustMag - flowDir.y * dragAccelMag - GRAVITY_ACCEL;
  let az = vtolActive ? 0 : fwd.z * rawThrustMag - flowDir.z * dragAccelMag;

  // Wing lift along local aircraft up vector + smooth level flight lift across turns
  const desiredSpeedAlongFwd = vecDot(vel, fwd);
  if (!vtolActive && !prev.onGround) {
    const targetVx = fwd.x * airSpeed + windX;
    const targetVy = fwd.y * airSpeed;
    const targetVz = fwd.z * airSpeed + windZ;
    const kAlign = clamp(alignRate * dt, 0, 0.48);
    vel.x += (targetVx - vel.x) * kAlign;
    vel.y += (targetVy - vel.y) * kAlign;
    vel.z += (targetVz - vel.z) * kAlign;

    // Smooth vertical wing support that doesn't plummet wildly during steep banked turns
    const speedLiftAuthority = clamp(
      (iasSpeed - Math.max(32, effectiveStallSpeed * 0.75)) / Math.max(30, effectiveStallSpeed * 0.42 + 28),
      0,
      1,
    );
    const bankFactor = clamp(0.45 + 0.55 * Math.max(0, up.y), 0.35, 1.0);
    const wingSupport =
      (1 - stallIntensity * 0.6) *
      speedLiftAuthority *
      effects.liftMult *
      clamp(0.8 + 0.25 * densityRatio, 0.45, 1.05) *
      GRAVITY_ACCEL *
      bankFactor;
    ay += wingSupport;
    // Gentle turning lift along local wing-up during steep banks
    const bankLiftSide = Math.max(0, 1 - Math.abs(up.y)) * wingLiftMag * 0.08;
    ax += up.x * bankLiftSide;
    az += up.z * bankLiftSide;
  } else if (vtolActive) {
    // Harrier / F-35B VTOL vertical thrust hovers level at idle throttle and stops cleanly in mid-air
    const hoverClimb = input.pitchCmd * 11.5;
    ay += GRAVITY_ACCEL * (canBurn ? 1.0 : 0.4) + hoverClimb;
    const vtolHorizDamp = throttle <= 0.05 ? 2.6 : 1.15;
    ax += fwd.x * (throttleNorm * 26) - airVel.x * vtolHorizDamp;
    az += fwd.z * (throttleNorm * 26) - airVel.z * vtolHorizDamp;
    vel.y *= Math.max(0, 1 - 1.6 * dt);
    if (throttle <= 0.05 && Math.hypot(vel.x, vel.z) < 0.75) {
      vel.x = 0;
      vel.z = 0;
    }
  }

  // Carrier catapult launch assist
  if (prev.onGround && env.onCarrierDeck && throttle > 0.78 && canBurn && airSpeed < 95) {
    ax += fwd.x * 46;
    az += fwd.z * 46;
  }

  // Ground roll, wheel braking, full stop & arresting hook
  if (prev.onGround) {
    ay = Math.max(0, ay);
    const braking = input.wheelBrake || throttle <= 0.04;
    const brakeDecel = input.wheelBrake ? 42 : throttle <= 0.04 ? 18 : 4.2;
    const rollVelMag = Math.hypot(vel.x, vel.z);
    if (braking && rollVelMag < 1.2) {
      vel.x = 0;
      vel.z = 0;
      if (rawThrustMag <= 1.0) {
        ax = 0;
        az = 0;
      }
    } else if (rollVelMag > 0.05) {
      const decel = Math.min(rollVelMag, brakeDecel * dt);
      const nextMag = Math.max(0, desiredSpeedAlongFwd - decel);
      vel.x = fwd.x * nextMag;
      vel.z = fwd.z * nextMag;
    } else {
      vel.x = fwd.x * Math.max(0, desiredSpeedAlongFwd);
      vel.z = fwd.z * Math.max(0, desiredSpeedAlongFwd);
    }
  }

  vel.x += ax * dt;
  vel.y += ay * dt;
  vel.z += az * dt;

  // Enforce structural overspeed envelope gently while letting drag decelerate naturally when AB cuts off
  const maxTrueSpeed = Math.max(spec.maxSpeed * 1.04, spec.burnerSpeed * 1.06);
  const newSpeed = vecLen(vel);
  if (newSpeed > maxTrueSpeed) {
    const scale = maxTrueSpeed / newSpeed;
    vel.x *= scale;
    vel.y *= scale;
    vel.z *= scale;
  }

  // Advance position
  pos.x += vel.x * dt;
  pos.y += vel.y * dt;
  pos.z += vel.z * dt;

  // Soft ceiling drag & arena soft clamp
  if (pos.y > aero.serviceCeilingM * 1.15) {
    vel.y = Math.min(vel.y, -4);
  }

  // Ground & runway collision / landing / takeoff logic
  let onGround = prev.onGround;
  let carrierArrested = false;
  let hardLandingGearDamage = 0;
  let crashed = false;
  const clearance = gearDown && !effects.gearCollapsed ? 2.15 : 1.35;
  const groundTargetY = env.groundHeightM + clearance;

  if (pos.y <= groundTargetY) {
    const descentRate = -vel.y;
    const hasSupportSurface = env.onRunway || env.onCarrierDeck || vtolActive;

    if (!onGround && (!gearDown || effects.gearCollapsed) && descentRate > 4.2) {
      // Belly crash / gear collapsed touchdown
      if (hasSupportSurface && descentRate < 11.5) {
        hardLandingGearDamage = 35;
        pos.y = groundTargetY;
        vel.y = 0;
        onGround = true;
      } else {
        crashed = true;
      }
    } else if (!onGround && descentRate > 12.5 && !vtolActive) {
      // Extremely hard impact crashes or snaps gear
      if (hasSupportSurface && descentRate < 18.5) {
        hardLandingGearDamage = clamp((descentRate - 11.5) * 9, 12, 85);
        pos.y = groundTargetY;
        vel.y = 0;
        onGround = true;
      } else {
        crashed = true;
      }
    } else if (!onGround && !hasSupportSurface && airSpeed > 52 && descentRate > 6.0) {
      crashed = true;
    } else {
      pos.y = groundTargetY;
      vel.y = Math.max(0, vel.y);
      onGround = true;

      // Carrier arresting wire deceleration
      if (env.onCarrierDeck && gearDown && !effects.gearCollapsed && throttle < 0.72 && airSpeed > 14) {
        const wireDecel = Math.min(airSpeed, 62 * dt);
        const hSpeed = Math.hypot(vel.x, vel.z) || 1;
        vel.x -= (vel.x / hSpeed) * wireDecel;
        vel.z -= (vel.z / hSpeed) * wireDecel;
        carrierArrested = true;
      }
    }
  } else if (onGround && pos.y > groundTargetY + 1.4 && (vel.y > 2.2 || iasSpeed > Math.max(46, effectiveStallSpeed * 0.74))) {
    onGround = false;
  }

  // Liftoff condition when pitching up past takeoff speed on runway
  if (onGround && !vtolActive && input.pitchCmd > 0.12 && iasSpeed >= Math.max(46, effectiveStallSpeed * 0.72)) {
    const pitchLift = Math.max(4.5, (iasSpeed - effectiveStallSpeed * 0.65) * 0.24);
    vel.y = Math.max(vel.y, pitchLift);
    pos.y = Math.max(pos.y, groundTargetY + 0.35);
    onGround = false;
  }

  // Automatic variable-sweep wings (F-14, Tornado, Su-24, B-1B, Tu-160)
  const wingSweep = spec.swingWing
    ? clamp((mach - 0.42) / 0.78, 0, 1)
    : 0;

  // G-load & G-stamina simulation
  // Aerodynamic normal G-load felt by pilot along local up-axis
  const normalTurnG = (input.pitchCmd * pitchRate * airSpeed) / GRAVITY_ACCEL;
  // FBW G-limiter prevents pilot from accidentally exceeding aircraft rating in level flight
  const fbwGLimit = spec.maxPosG;
  const rawG = onGround
    ? 1.0
    : clamp(
        up.y + normalTurnG * 0.36,
        spec.maxNegG,
        fbwGLimit + (mach > 1.4 ? 1.0 : 0.4),
      );
  const gLoad = prev.gLoad + (rawG - prev.gLoad) * clamp(dt * 6.5, 0, 1);

  // Modern combat flight suit + pilot stamina
  // Trained fighter pilots sustain 7.0G easily; stamina drains only under extreme sustained >7.2G or <-2.2G
  let gStamina = prev.gStamina;
  if (gLoad > 7.2) {
    const excess = gLoad - 7.2;
    gStamina = clamp(gStamina - excess * 2.2 * dt, 0, 100);
  } else if (gLoad < -2.2) {
    const excess = Math.abs(gLoad + 2.2);
    gStamina = clamp(gStamina - excess * 2.8 * dt, 0, 100);
  } else {
    // Fast stamina recovery when relaxing Gs (<6.0G)
    gStamina = clamp(gStamina + 22.0 * dt, 0, 100);
  }

  // Structural Over-G wing stress: only when pulling > 135% of airframe structural rating
  let overGEventDamage = 0;
  if (!onGround && (gLoad > spec.maxPosG * 1.35 || gLoad < spec.maxNegG * 1.4)) {
    overGEventDamage = clamp((Math.abs(gLoad) - spec.maxPosG * 1.35) * 8.0 * dt, 1, 12);
  }

  return {
    pos,
    quat,
    vel,
    speed: vecLen(vel),
    iasSpeed,
    mach,
    aoaDeg,
    airDensityRatio: densityRatio,
    gLoad,
    gStamina,
    engineTemp: nextEngineTemp,
    fuel: nextFuel,
    onGround,
    vtolHover: vtolActive,
    gearDown,
    flapsLevel,
    airbrake,
    wingSweep,
    carrierArrested,
    stalled,
    stallIntensity,
    overGEventDamage,
    hardLandingGearDamage,
    crashed,
  };
}
