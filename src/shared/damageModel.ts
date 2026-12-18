import type {
  AircraftPartHealth,
  AircraftPartName,
  Quat,
  Vec3,
  WeaponName,
} from './protocol';
import { clamp, rotateVecByQuat } from './simMath';

export const ALL_AIRCRAFT_PARTS: AircraftPartName[] = [
  'wing',
  'tail',
  'engine',
  'controls',
  'fuelTank',
  'gear',
];

export const PART_LABELS_KO: Record<AircraftPartName, string> = {
  wing: '주익',
  tail: '미익',
  engine: '엔진',
  controls: '조종면',
  fuelTank: '연료탱크',
  gear: '랜딩기어',
};

export interface PartFlightEffects {
  liftMult: number;
  rollAuthority: number;
  pitchAuthority: number;
  yawAuthority: number;
  rollAsymmetry: number; // rad/s^2 unintended roll bias when wing damaged
  pitchDamping: number;
  thrustMult: number;
  overheatTempBias: number; // Celsius added to nominal EGT
  fuelLeakKgPerSec: number;
  gearJammed: boolean;
  gearCollapsed: boolean;
  structuralRatio: number; // 0..1 average health
  criticalCount: number;
}

export function createFullPartHealth(): AircraftPartHealth {
  return {
    wing: 100,
    tail: 100,
    engine: 100,
    controls: 100,
    fuelTank: 100,
    gear: 100,
  };
}

export function clonePartHealth(parts?: Partial<AircraftPartHealth> | null): AircraftPartHealth {
  return {
    wing: clamp(Math.round((parts?.wing ?? 100) * 10) / 10, 0, 100),
    tail: clamp(Math.round((parts?.tail ?? 100) * 10) / 10, 0, 100),
    engine: clamp(Math.round((parts?.engine ?? 100) * 10) / 10, 0, 100),
    controls: clamp(Math.round((parts?.controls ?? 100) * 10) / 10, 0, 100),
    fuelTank: clamp(Math.round((parts?.fuelTank ?? 100) * 10) / 10, 0, 100),
    gear: clamp(Math.round((parts?.gear ?? 100) * 10) / 10, 0, 100),
  };
}

function conjugateQuat(q: Quat): Quat {
  return { x: -q.x, y: -q.y, z: -q.z, w: q.w };
}

/**
 * Determines which airframe subsystem absorbs the primary impact based on
 * world hit position relative to the victim's airframe orientation & weapon type.
 */
export function computePartHitFromWorldPos(
  hitPos: Vec3,
  victimPos: Vec3,
  victimQuat: Quat,
  gearDown: boolean,
  weapon: WeaponName,
  seed = 0,
): AircraftPartName {
  const worldOffset: Vec3 = {
    x: hitPos.x - victimPos.x,
    y: hitPos.y - victimPos.y,
    z: hitPos.z - victimPos.z,
  };
  const local = rotateVecByQuat(worldOffset, conjugateQuat(victimQuat));
  const absX = Math.abs(local.x);

  // Lower fuselage / undercarriage flak or belly hit when landing gear extended
  if (gearDown && local.y < -0.95 && absX < 2.6 && local.z < 3.2) {
    return 'gear';
  }

  // Outer or mid wing impact (in Three.js aircraft coords, wings span +-X)
  if (absX > 2.35) {
    if (local.z > 0.75) {
      return 'controls'; // aileron / trailing edge control surfaces
    }
    return 'wing';
  }

  // Empennage & aft engine bay (+Z is tailward, -Z is noseward)
  if (local.z > 2.4) {
    if (absX < 1.35 && local.y < 0.75 && Math.abs(seed % 10) < 6) {
      return 'engine';
    }
    return 'tail';
  }

  // Central fuselage: internal fuel tanks, hydraulic lines, or engine intakes
  if (weapon === 'FLAK_35MM' || weapon === 'SAM') {
    const roll = Math.abs(Math.floor(seed * 17)) % 5;
    if (roll === 0) return 'wing';
    if (roll === 1) return 'tail';
    if (roll === 2) return 'engine';
    if (roll === 3) return 'controls';
    return 'fuelTank';
  }

  if (local.y < -0.6 && gearDown) {
    return 'gear';
  }
  if (local.z > 0.5) {
    return Math.abs(Math.floor(seed * 13)) % 2 === 0 ? 'engine' : 'fuelTank';
  }
  if (local.y > 0.35) {
    return 'controls';
  }
  return 'fuelTank';
}

const ADJACENT_SPLASH_WEIGHTS: Record<AircraftPartName, Partial<Record<AircraftPartName, number>>> = {
  wing: { controls: 0.38, fuelTank: 0.32, gear: 0.14 },
  tail: { controls: 0.42, engine: 0.24 },
  engine: { fuelTank: 0.35, tail: 0.25, controls: 0.16 },
  controls: { wing: 0.26, tail: 0.26 },
  fuelTank: { engine: 0.3, wing: 0.22 },
  gear: { wing: 0.22, fuelTank: 0.15 },
};

/**
 * Applies damage to the primary subsystem + adjacent systems, and computes
 * corresponding scalar HP loss so airframe integrity and modular parts remain synchronized.
 */
export function applyComponentDamage(
  parts: AircraftPartHealth,
  primaryPart: AircraftPartName,
  rawDamage: number,
  maxHp: number,
  splashFactor = 0.32,
): { updated: AircraftPartHealth; hpLoss: number; primaryPart: AircraftPartName } {
  const safeMaxHp = Math.max(40, maxHp);
  const basePctLoss = (rawDamage / safeMaxHp) * 128;
  const next = clonePartHealth(parts);

  next[primaryPart] = clamp(next[primaryPart] - basePctLoss, 0, 100);

  const splashMap = ADJACENT_SPLASH_WEIGHTS[primaryPart];
  for (const partKey of ALL_AIRCRAFT_PARTS) {
    const w = splashMap[partKey];
    if (w && w > 0) {
      next[partKey] = clamp(next[partKey] - basePctLoss * splashFactor * w * 2.1, 0, 100);
    }
  }

  // Round to 1 decimal place for compact clean state sync
  for (const k of ALL_AIRCRAFT_PARTS) {
    next[k] = Math.round(next[k] * 10) / 10;
  }

  // Slight critical multiplier if engine or wing already destroyed
  const criticalMult =
    next.wing <= 10 || next.engine <= 10 ? 1.12 : 1.0;

  return {
    updated: next,
    hpLoss: Math.max(0.5, rawDamage * criticalMult),
    primaryPart,
  };
}

export function repairPartsStep(parts: AircraftPartHealth, repairPct: number): AircraftPartHealth {
  const next = clonePartHealth(parts);
  for (const k of ALL_AIRCRAFT_PARTS) {
    next[k] = clamp(Math.round((next[k] + repairPct) * 10) / 10, 0, 100);
  }
  return next;
}

/**
 * Translates current part health (0..100) into continuous flight-physics degradation multipliers.
 */
export function derivePartFlightEffects(parts: AircraftPartHealth | undefined): PartFlightEffects {
  if (!parts) {
    return {
      liftMult: 1,
      rollAuthority: 1,
      pitchAuthority: 1,
      yawAuthority: 1,
      rollAsymmetry: 0,
      pitchDamping: 1,
      thrustMult: 1,
      overheatTempBias: 0,
      fuelLeakKgPerSec: 0,
      gearJammed: false,
      gearCollapsed: false,
      structuralRatio: 1,
      criticalCount: 0,
    };
  }

  const wing = clamp(parts.wing, 0, 100) / 100;
  const tail = clamp(parts.tail, 0, 100) / 100;
  const engine = clamp(parts.engine, 0, 100) / 100;
  const controls = clamp(parts.controls, 0, 100) / 100;
  const fuelTank = clamp(parts.fuelTank, 0, 100) / 100;
  const gear = clamp(parts.gear, 0, 100) / 100;

  const wingLoss = 1 - wing;
  const engineLoss = 1 - engine;

  // Lift degrades down to ~50% when wing is destroyed
  const liftMult = 0.5 + 0.5 * wing;
  const controlMult = 0.34 + 0.66 * controls;

  const rollAuthority = controlMult * (0.45 + 0.55 * wing);
  const pitchAuthority = controlMult * (0.42 + 0.58 * tail);
  const yawAuthority = controlMult * (0.28 + 0.72 * tail);
  const pitchDamping = 0.38 + 0.62 * tail;

  // Damaged wing pulls roll asymmetrically
  const rollAsymmetry = wingLoss > 0.14 ? wingLoss * 0.42 : 0;

  // Engine damage limits thrust & increases exhaust gas temp
  const thrustMult = engine < 0.08 ? 0.18 : 0.28 + 0.72 * Math.pow(engine, 0.85);
  const overheatTempBias = engineLoss * 320;

  // Fuel tank puncture leaks fuel proportionally below 75% integrity
  const fuelLeakKgPerSec = fuelTank < 0.75 ? ((0.75 - fuelTank) / 0.75) * 16.5 : 0;

  const gearJammed = gear < 0.36;
  const gearCollapsed = gear <= 0.12;

  const structuralRatio = (wing + tail + engine + controls + fuelTank + gear) / 6;
  let criticalCount = 0;
  for (const k of ALL_AIRCRAFT_PARTS) {
    if (parts[k] < 45) criticalCount++;
  }

  return {
    liftMult,
    rollAuthority,
    pitchAuthority,
    yawAuthority,
    rollAsymmetry,
    pitchDamping,
    thrustMult,
    overheatTempBias,
    fuelLeakKgPerSec,
    gearJammed,
    gearCollapsed,
    structuralRatio,
    criticalCount,
  };
}
