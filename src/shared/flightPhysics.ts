import type {
  AircraftFlightSpec,
  AircraftPartHealth,
  Quat,
  Vec3,
  WeatherMode,
} from './protocol';
import { clamp, rotateVecByQuat, vecDot, vecLen, vecNorm } from './simMath';
import { derivePartFlightEffects } from './damageModel';

export const GRAVITY_ACCEL = 19.6; // Tuned for game world spatial scale (m/s^2)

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

  // Dynamic pressure Q scaling for aerodynamic control authority
  const refSpeed = Math.max(55, spec.cruiseSpeed);
  const dynamicAuthority = clamp(
    (iasSpeed / Math.max(48, spec.minSpeed * 1.15 + 32)) * (0.45 + 0.55 * densityRatio),
    vtolActive ? 0.65 : 0.16,
    1.18,
  );
  // Subtle high-Mach control stiffening (aircraft feel weightier at top speed)
  const highSpeedStiff = mach > 1.35 ? clamp(1.12 - (mach - 1.35) * 0.28, 0.72, 1.0) : 1.0;

  const pitchRate =
    spec.pitchRate * effects.pitchAuthority * dynamicAuthority * highSpeedStiff * (stalled ? 0.55 : 1.0);
  const rollRate =
    spec.rollRate * effects.rollAuthority * dynamicAuthority * (stalled ? 0.5 : 1.0);
  const yawRate = spec.yawRate * effects.yawAuthority * dynamicAuthority;

  // G-blackout degrades pilot input precision when gStamina gets very low
  const pilotEfficiency = prev.gStamina < 22 ? clamp(0.45 + (prev.gStamina / 22) * 0.55, 0.45, 1) : 1.0;

  let dPitch = input.pitchCmd * pitchRate * pilotEfficiency * dt;
  let dRoll = -input.rollCmd * rollRate * pilotEfficiency * dt;
  let dYaw = -input.yawCmd * yawRate * dt;

  // Stall nose-drop & asymmetric wing drop physics
  if (stalled && !prev.onGround) {
    dPitch -= stallIntensity * 0.68 * dt; // Aerodynamic nose drop helps recovery
    dRoll += (Math.sin(env.timeSec * 3.1) > 0 ? 1 : -1) * stallIntensity * 0.85 * dt;
  }

  // Wing damage asymmetry & weather turbulence in flight
  if (!prev.onGround) {
    dRoll += (effects.rollAsymmetry + turbRoll) * dt;
    dPitch += turbPitch * dt;
  }

  // Ground steering restrictions
  if (prev.onGround) {
    dRoll = 0;
    const minRotateSpeed = Math.max(38, spec.minSpeed * 0.62);
    if (airSpeed < minRotateSpeed && !vtolActive) {
      dPitch = Math.min(dPitch, 0);
    } else if (input.pitchCmd > 0.05) {
      // Allow rotation at takeoff speed while nose cannot slam into ground
      dPitch = Math.max(0, dPitch);
    } else {
      dPitch = 0;
    }
    dYaw = -input.yawCmd * Math.max(0.55, spec.yawRate * 0.72) * dt * clamp(airSpeed / 18, 0.2, 1.0);
  }

  // Apply local rotations smoothly
  const qYaw = axisAngleQuat({ x: 0, y: 1, z: 0 }, dYaw);
  const qPitch = axisAngleQuat({ x: 1, y: 0, z: 0 }, dPitch);
  const qRoll = axisAngleQuat({ x: 0, y: 0, z: 1 }, dRoll);
  quat = normalizeQuat(mulQuat(quat, mulQuat(mulQuat(qYaw, qPitch), qRoll)));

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
  const speedRatioToBurner = airSpeed / Math.max(80, spec.burnerSpeed);
  const topSpeedFactor = clamp(1.18 - speedRatioToBurner * 0.35, 0.35, 1.15);

  const rawThrustMag = canBurn
    ? (15 + throttle * 39) *
      spec.accelRate *
      (afterburner ? 1.48 : 1.0) *
      effects.thrustMult *
      thrustDensityFactor *
      topSpeedFactor
    : 0;

  // Lift & Drag forces
  // Nominal level flight weight = GRAVITY_ACCEL
  const flapLiftBonus = flapsLevel === 2 ? 0.46 : flapsLevel === 1 ? 0.24 : 0;
  const clBase = clamp((aoaDeg + 2.2) * aero.clSlope, -1.1, 1.45) + flapLiftBonus;
  const clEffective = isAoaStall ? clBase * (0.48 + 0.52 * (1 - aoaStallFactor)) : clBase;

  // Wings generate lift proportional to q = rho * IAS^2
  const stallCruiseRef = Math.max(58, spec.cruiseSpeed * 0.64);
  const liftNormSpeed = (iasSpeed / stallCruiseRef) * (iasSpeed / stallCruiseRef);
  const wingLiftMag =
    (prev.onGround && airSpeed < 34) || vtolActive
      ? 0
      : clamp(liftNormSpeed * (0.62 + 0.52 * Math.max(0, clEffective)), 0, 6.2) *
        GRAVITY_ACCEL *
        effects.liftMult *
        aero.wingLoadingFactor;

  // Induced & parasitic drag
  const flapDrag = flapsLevel === 2 ? 0.032 : flapsLevel === 1 ? 0.015 : 0;
  const gearDrag = gearDown ? 0.022 : 0;
  const brakeDrag = airbrake ? 0.055 : 0;
  const waveDrag = mach > 0.96 ? clamp((mach - 0.96) * 0.045, 0, 0.04) : 0;
  const totalCd =
    aero.cd0 +
    aero.inducedDragK * clEffective * clEffective +
    flapDrag +
    gearDrag +
    brakeDrag +
    waveDrag;

  // Calibrated drag keeps top speed aligned cleanly with spec.maxSpeed / spec.burnerSpeed
  const dragScale = (totalCd / Math.max(0.01, aero.cd0)) * 0.095 * densityRatio * (airSpeed / Math.max(85, refSpeed));
  const dragAccelMag = airSpeed * clamp(dragScale, 0.01, 1.85);

  // Decompose velocity toward aircraft flight path (weathercock stability aligns flight path smoothly with nose unless stalling)
  const flowDir = airSpeed > 6 ? vecNorm(airVel) : fwd;
  const alignRate = prev.onGround
    ? 12.0
    : (stalled ? 0.75 : 2.35 + spec.climbRate * 0.45) * effects.pitchDamping * clamp(densityRatio * 1.15, 0.35, 1.0);

  // Force accumulation
  let ax = fwd.x * rawThrustMag - flowDir.x * dragAccelMag;
  let ay = fwd.y * rawThrustMag - flowDir.y * dragAccelMag - GRAVITY_ACCEL;
  let az = fwd.z * rawThrustMag - flowDir.z * dragAccelMag;

  // Wing lift along local aircraft up vector + level flight lift assist so pitch holds nose/attitude predictably
  const desiredSpeedAlongFwd = vecDot(vel, fwd);
  if (!vtolActive && !prev.onGround) {
    // Redirect velocity smoothly toward forward vector (simulating aerodynamic angle-of-attack weathercocking + lift)
    const targetVx = fwd.x * airSpeed + windX;
    const targetVy = fwd.y * airSpeed;
    const targetVz = fwd.z * airSpeed + windZ;
    const kAlign = clamp(alignRate * dt, 0, 0.32);
    vel.x += (targetVx - vel.x) * kAlign;
    vel.y += (targetVy - vel.y) * kAlign;
    vel.z += (targetVz - vel.z) * kAlign;

    // Net vertical wing support vs gravity based on bank angle and airspeed
    const speedLiftAuthority = clamp((iasSpeed - Math.max(35, effectiveStallSpeed * 0.78)) / Math.max(32, effectiveStallSpeed * 0.45 + 32), 0, 1);
    const bankCos = clamp(up.y, -0.3, 1);
    const wingSupport =
      (1 - stallIntensity * 0.65) *
      speedLiftAuthority *
      effects.liftMult *
      clamp(0.75 + 0.35 * densityRatio, 0.4, 1.1) *
      GRAVITY_ACCEL *
      Math.max(0.15, bankCos);
    ay += wingSupport;
    // Slight wing lift contribution when banking hard (pulling turns)
    const bankLiftSide = Math.max(0, 1 - Math.abs(up.y)) * wingLiftMag * 0.12;
    ax += up.x * bankLiftSide;
    az += up.z * bankLiftSide;
  } else if (vtolActive) {
    // Harrier VTOL vertical vectored thrust counteracts gravity cleanly
    const hoverThrust = GRAVITY_ACCEL * (0.62 + throttle * 0.85) * effects.thrustMult;
    ay += hoverThrust + input.pitchCmd * 7.5;
    ax += fwd.x * (throttle * 14 - airVel.x * 0.65);
    az += fwd.z * (throttle * 14 - airVel.z * 0.65);
    vel.y *= Math.max(0, 1 - 1.2 * dt);
  }

  // Carrier catapult launch assist
  if (prev.onGround && env.onCarrierDeck && throttle > 0.78 && canBurn && airSpeed < 95) {
    ax += fwd.x * 46;
    az += fwd.z * 46;
  }

  // Ground roll, wheel braking, arresting hook
  if (prev.onGround) {
    ay = Math.max(0, ay);
    const brakeDecel = input.wheelBrake || (throttle < 0.08 && airbrake) ? 26 : 4.2;
    const rollVelMag = Math.hypot(vel.x, vel.z);
    if (rollVelMag > 0.1) {
      const decel = Math.min(rollVelMag, brakeDecel * dt);
      vel.x -= (vel.x / rollVelMag) * decel;
      vel.z -= (vel.z / rollVelMag) * decel;
    }
    // Align ground velocity with nosewheel heading
    vel.x = fwd.x * Math.max(0, desiredSpeedAlongFwd);
    vel.z = fwd.z * Math.max(0, desiredSpeedAlongFwd);
  }

  vel.x += ax * dt;
  vel.y += ay * dt;
  vel.z += az * dt;

  // Enforce physical aircraft speed ceiling gently via aerodynamic envelope
  const maxTrueSpeed = spec.maxSpeed * (afterburner ? 1.04 : 0.88) * (effects.thrustMult * 0.4 + 0.6);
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
  const turnAccel = Math.abs(input.pitchCmd * pitchRate) * airSpeed;
  const rawG = onGround
    ? 1.0
    : clamp(up.y + (input.pitchCmd >= 0 ? 1 : -1) * (turnAccel / GRAVITY_ACCEL) * 0.92, spec.maxNegG - 1.2, spec.maxPosG + 2.5);
  const gLoad = prev.gLoad + (rawG - prev.gLoad) * clamp(dt * 8, 0, 1);

  let gStamina = prev.gStamina;
  if (gLoad > 5.4 || gLoad < -1.8) {
    const excess = gLoad > 5.4 ? gLoad - 5.4 : Math.abs(gLoad + 1.8) * 1.4;
    gStamina = clamp(gStamina - excess * 8.5 * dt, 0, 100);
  } else {
    gStamina = clamp(gStamina + 14.5 * dt, 0, 100);
  }

  // Structural Over-G wing stress when pulling past aircraft's structural limit
  let overGEventDamage = 0;
  if (!onGround && (gLoad > spec.maxPosG * 1.15 || gLoad < spec.maxNegG * 1.22)) {
    overGEventDamage = clamp((Math.abs(gLoad) - spec.maxPosG) * 14 * dt, 1, 18);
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
