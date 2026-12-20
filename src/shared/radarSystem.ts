import type { MissileSeekerKind, RwrWarningKind, TeamId } from './protocol';

export type RadarFcrMode = 'TWS' | 'RWS' | 'STT' | 'GMT';

export const RADAR_SCALE_STEPS_KM = [6, 12, 20, 36] as const;

export const RADAR_TRACK_MEMORY_SEC = 1.85;

export interface RadarDetectionInput {
  radarRangeM: number;
  radarEmitting: boolean;
  awacsLinked: boolean;
  radarMode: RadarFcrMode;
  targetKind: 'JET' | 'AA' | 'SAM' | 'FACILITY';
  targetRcs: number;
  targetEcmActive: boolean;
  targetStealthLowAlt: boolean;
  terrainMasked: boolean;
  distM: number;
  relAzDeg: number;
  closureMps: number;
  targetSpeedMps: number;
  targetAltM: number;
  ownAltM: number;
  isPreferredOrLocked: boolean;
}

export interface RadarDetectionResult {
  detected: boolean;
  viaAwacs: boolean;
  effectiveRangeM: number;
  signalStrength: number; // 0..1
  notched: boolean;
  jammed: boolean;
  inScanCone: boolean;
}

export function getRadarScanHalfAngleDeg(mode: RadarFcrMode): number {
  switch (mode) {
    case 'RWS':
      return 65;
    case 'TWS':
      return 50;
    case 'STT':
      return 60;
    case 'GMT':
      return 60;
  }
}

/**
 * Evaluates whether a radar contact is detected by ownship radar or AWACS datalink,
 * modeling RCS, ECM jamming, low-altitude stealth, terrain masking, look-down clutter,
 * and Doppler beam notching.
 */
export function computeRadarDetection(input: RadarDetectionInput): RadarDetectionResult {
  const {
    radarRangeM,
    radarEmitting,
    awacsLinked,
    radarMode,
    targetKind,
    targetRcs,
    targetEcmActive,
    targetStealthLowAlt,
    terrainMasked,
    distM,
    relAzDeg,
    closureMps,
    targetSpeedMps,
    targetAltM,
    ownAltM,
    isPreferredOrLocked,
  } = input;

  const scanHalf = getRadarScanHalfAngleDeg(radarMode);
  const inScanCone = Math.abs(relAzDeg) <= scanHalf || distM <= 1500 || isPreferredOrLocked;

  const rcsMult =
    targetKind === 'JET' ? Math.min(1.48, Math.max(0.42, Math.pow(Math.max(0.05, targetRcs), 0.36))) : 1.0;

  // Mode range gain: STT concentrates RF energy, RWS gives wide search, TWS balances multi-track
  const modeGain = radarMode === 'STT' ? 1.22 : radarMode === 'RWS' ? 1.08 : radarMode === 'TWS' ? 1.0 : 0.92;
  const ecmFactor = targetEcmActive ? 0.66 : 1.0;

  // Look-down Doppler notch: targets well below ownship beaming perpendicularly lose return energy
  const lookDown = targetKind === 'JET' && targetAltM + 260 < ownAltM && targetAltM < 1800;
  const lowClosure = Math.abs(closureMps) < 38 && targetSpeedMps > 55;
  const notched = radarMode !== 'STT' && lookDown && lowClosure && distM > 1400;
  const notchFactor = notched ? 0.62 : 1.0;

  const baseRange =
    radarRangeM * (radarEmitting ? (awacsLinked ? 1.22 : 1.0) * modeGain : awacsLinked ? 0.95 : 0.22);
  const effectiveRangeM = Math.max(400, baseRange * rcsMult * ecmFactor * notchFactor);

  // GMT prioritizes ground/naval returns; air modes still see SAMs/AA up close
  const modeEligible =
    radarMode === 'GMT' ? targetKind !== 'JET' || distM <= 2600 : targetKind !== 'FACILITY' || isPreferredOrLocked;

  const withinOwnRadar =
    radarEmitting &&
    inScanCone &&
    !terrainMasked &&
    !targetStealthLowAlt &&
    distM <= effectiveRangeM &&
    modeEligible;

  // Visual / ultra-short-range burn-through regardless of EMCON/ECM
  const burnThrough = distM <= 950 && !terrainMasked;

  // AWACS datalink fills blind spots (behind cone, stealth low-alt, masked beyond ridge)
  const viaAwacs =
    !withinOwnRadar &&
    !burnThrough &&
    awacsLinked &&
    modeEligible &&
    distM <= Math.max(effectiveRangeM * 1.15, radarRangeM * 1.1);

  const detected = withinOwnRadar || burnThrough || viaAwacs;
  const signalStrength = detected
    ? Math.max(0.25, Math.min(1, 1.15 - distM / Math.max(1, effectiveRangeM * 1.2)))
    : 0;

  return {
    detected,
    viaAwacs,
    effectiveRangeM,
    signalStrength,
    notched,
    jammed: targetEcmActive && detected && distM > 1200,
    inScanCone,
  };
}

export interface DlzResult {
  rMax: number;
  rNe: number;
  rMin: number;
  range: number;
  closureKt: number;
  aspect: 'HOT' | 'FLANK' | 'COLD';
  inRange: boolean;
}

export function computeDlzMetrics(
  ownPos: { x: number; y: number; z: number },
  ownVel: { x: number; y: number; z: number },
  tgtPos: { x: number; y: number; z: number },
  tgtVel: { x: number; y: number; z: number },
  usingRadarMissile: boolean,
  longRangeRadarMissile: boolean,
): DlzResult {
  const dx = tgtPos.x - ownPos.x;
  const dy = tgtPos.y - ownPos.y;
  const dz = tgtPos.z - ownPos.z;
  const range = Math.max(1, Math.hypot(dx, dy, dz));
  const losX = dx / range;
  const losY = dy / range;
  const losZ = dz / range;

  const relVx = tgtVel.x - ownVel.x;
  const relVy = tgtVel.y - ownVel.y;
  const relVz = tgtVel.z - ownVel.z;
  const vcMps = -(relVx * losX + relVy * losY + relVz * losZ);
  const closureKt = Math.round(vcMps * 1.94384);

  const tSpd = Math.hypot(tgtVel.x, tgtVel.y, tgtVel.z);
  const aspectDot = tSpd > 8 ? (tgtVel.x * -losX + tgtVel.y * -losY + tgtVel.z * -losZ) / tSpd : 0;
  const aspect: 'HOT' | 'FLANK' | 'COLD' = aspectDot > 0.52 ? 'HOT' : aspectDot < -0.45 ? 'COLD' : 'FLANK';

  const baseRMax = usingRadarMissile ? (longRangeRadarMissile ? 6800 : 4800) : 2750;
  const aspectMult = aspect === 'HOT' ? 1.16 : aspect === 'COLD' ? 0.72 : 0.94;
  const rMax = Math.round(baseRMax * aspectMult);
  const rNe = Math.round(rMax * 0.58);
  const rMin = usingRadarMissile ? 420 : 280;

  return {
    rMax,
    rNe,
    rMin,
    range: Math.round(range),
    closureKt,
    aspect,
    inRange: range >= rMin && range <= rMax,
  };
}

export interface RwrEmitterInput {
  id: string;
  team: TeamId;
  pos: { x: number; y: number; z: number };
  forward?: { x: number; z: number };
  kind: 'AIR' | 'SAM_SITE' | 'AA_VEHICLE';
  emitting: boolean;
  radarRangeM: number;
  trackingPlayer: boolean;
}

export interface RwrMissileInput {
  id: string;
  team: TeamId;
  pos: { x: number; y: number; z: number };
  targetId: string | null;
  seeker: MissileSeekerKind;
}

export interface RwrThreatItem {
  id: string;
  relAngleDeg: number;
  seeker: MissileSeekerKind;
  incoming: boolean;
  warningKind: RwrWarningKind;
  emitterLabel: 'R' | 'I' | 'S' | 'A';
}

export interface RwrAnalysis {
  threats: RwrThreatItem[];
  warningKind: RwrWarningKind;
  incomingSeeker: MissileSeekerKind;
  hasActiveLaunch: boolean;
}

const WARN_PRIORITY: Record<RwrWarningKind, number> = {
  SCAN: 1,
  TRACK: 2,
  LAUNCH: 3,
};

export function analyzeRwrEnvironment(
  ownId: string,
  ownTeam: TeamId,
  ownPos: { x: number; y: number; z: number },
  cosH: number,
  sinH: number,
  missiles: RwrMissileInput[],
  emitters: RwrEmitterInput[],
  serverWarning: {
    active: boolean;
    kind: RwrWarningKind;
    seeker: MissileSeekerKind;
    pos: { x: number; y: number; z: number } | null;
  },
): RwrAnalysis {
  const threats: RwrThreatItem[] = [];
  let maxPriority = 0;
  let warningKind: RwrWarningKind = 'SCAN';
  let incomingSeeker: MissileSeekerKind = 'RADAR';
  let hasActiveLaunch = false;

  const angleTo = (pos: { x: number; z: number }): number => {
    const rx = pos.x - ownPos.x;
    const rz = pos.z - ownPos.z;
    const localX = rx * cosH - rz * sinH;
    const localZ = rx * sinH + rz * cosH;
    return (Math.atan2(localX, -localZ) * 180) / Math.PI;
  };

  // 1. Incoming Missiles (LAUNCH)
  for (const m of missiles) {
    if (m.team === ownTeam || m.targetId !== ownId) continue;
    threats.push({
      id: m.id,
      relAngleDeg: angleTo(m.pos),
      seeker: m.seeker,
      incoming: true,
      warningKind: 'LAUNCH',
      emitterLabel: m.seeker === 'RADAR' ? 'R' : 'I',
    });
    hasActiveLaunch = true;
    if (WARN_PRIORITY.LAUNCH > maxPriority) {
      maxPriority = WARN_PRIORITY.LAUNCH;
      warningKind = 'LAUNCH';
      incomingSeeker = m.seeker;
    }
  }

  // 2. Server lock warning pulse fallback / enrichment
  if (serverWarning.active && serverWarning.pos) {
    const alreadyLaunch = serverWarning.kind === 'LAUNCH' && hasActiveLaunch;
    if (!alreadyLaunch) {
      threats.push({
        id: 'srv-rwr-warn',
        relAngleDeg: angleTo(serverWarning.pos),
        seeker: serverWarning.seeker,
        incoming: serverWarning.kind === 'LAUNCH',
        warningKind: serverWarning.kind,
        emitterLabel: serverWarning.seeker === 'RADAR' ? 'R' : 'I',
      });
    }
    if (serverWarning.kind === 'LAUNCH') hasActiveLaunch = true;
    if (WARN_PRIORITY[serverWarning.kind] > maxPriority) {
      maxPriority = WARN_PRIORITY[serverWarning.kind];
      warningKind = serverWarning.kind;
      incomingSeeker = serverWarning.seeker;
    }
  }

  // 3. Real-time emitter scan / track detections (hostile fighters, SAM/Radar sites, AA)
  const seenCountMax = 10;
  for (const em of emitters) {
    if (threats.length >= seenCountMax) break;
    if (em.team === ownTeam || !em.emitting) continue;
    const dx = ownPos.x - em.pos.x;
    const dz = ownPos.z - em.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > em.radarRangeM || dist < 60) continue;

    let kind: RwrWarningKind = 'SCAN';
    if (em.trackingPlayer) {
      kind = 'TRACK';
    } else if (em.kind === 'AIR' && em.forward) {
      const fLen = Math.hypot(em.forward.x, em.forward.z) || 1;
      const dot = ((dx / dist) * em.forward.x + (dz / dist) * em.forward.z) / fLen;
      if (dot < 0.42) continue; // Outside enemy's ~65° forward radar cone
      if (dot > 0.92 && dist < em.radarRangeM * 0.65) {
        kind = 'TRACK';
      }
    } else if (em.kind === 'SAM_SITE' && dist < em.radarRangeM * 0.62) {
      kind = 'TRACK';
    } else if (em.kind === 'AA_VEHICLE' && dist < 2400) {
      kind = 'TRACK';
    }

    threats.push({
      id: `em-${em.id}`,
      relAngleDeg: angleTo(em.pos),
      seeker: 'RADAR',
      incoming: false,
      warningKind: kind,
      emitterLabel: em.kind === 'SAM_SITE' ? 'S' : em.kind === 'AA_VEHICLE' ? 'A' : 'R',
    });
    if (WARN_PRIORITY[kind] > maxPriority) {
      maxPriority = WARN_PRIORITY[kind];
      warningKind = kind;
      incomingSeeker = 'RADAR';
    }
  }

  return {
    threats,
    warningKind: maxPriority === 0 ? 'SCAN' : warningKind,
    incomingSeeker,
    hasActiveLaunch,
  };
}
