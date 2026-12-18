import {
  ARENA_RADIUS,
  LOW_ALT_STEALTH_AGL,
  MAX_ALTITUDE,
  WATER_LEVEL,
  getAircraftFlightSpecs,
  getLoadoutPreset,
  terrainHeightAt,
  type Vec3,
} from './protocol';
import {
  clamp,
  quatFromForwardAndUp,
  rotateVecByQuat,
  slerpQuat,
  uid,
  vecCross,
  vecDot,
  vecNorm,
} from './simMath';
import { derivePartFlightEffects, repairPartsStep } from './damageModel';
import {
  getCannonKindForUnit,
  getMissileBallistics,
  hasActiveTeamAwacsOrRadar,
  isStandoffBomb,
  pickIntactRunway,
  type RoomState,
  type RoomTransport,
  type ServerFacility,
  type ServerMissile,
  type ServerPlayer,
  type ServerVehicle,
} from './simTypes';

export function updateAiPilot(
  room: RoomState,
  transport: RoomTransport,
  bot: ServerPlayer,
  dt: number,
): void {
  bot.aiManeuverPhase += dt;
  bot.aiFireCooldown -= dt;
  bot.aiMissileCooldown -= dt;
  bot.aiBombCooldown -= dt;
  bot.aiFlareCooldown -= dt;
  bot.aiChaffCooldown -= dt;
  bot.aiStateTimer = Math.max(0, bot.aiStateTimer - dt);

  const difficulty = room.aiDifficulty || 'VETERAN';
  const diffTurnMult = difficulty === 'ACE' ? 1.12 : difficulty === 'RECRUIT' ? 0.72 : 0.96;
  const diffSpread = difficulty === 'ACE' ? 0.011 : difficulty === 'RECRUIT' ? 0.044 : 0.022;
  const diffMissileCdMult = difficulty === 'ACE' ? 0.72 : difficulty === 'RECRUIT' ? 1.48 : 1.0;
  const diffCmCooldown = difficulty === 'ACE' ? 1.35 : difficulty === 'RECRUIT' ? 3.5 : 2.1;

  const flightSpec = getAircraftFlightSpecs(bot.unitType);
  const preset = getLoadoutPreset(bot.unitType, bot.loadoutId);
  const partEffects = derivePartFlightEffects(bot.parts);
  const groundH = Math.max(WATER_LEVEL, terrainHeightAt(bot.pos.x, bot.pos.z, room.mapId));
  const agl = bot.pos.y - groundH;
  bot.stealthLowAlt = !bot.onGround && agl <= LOW_ALT_STEALTH_AGL;
  bot.fuelLeaking = partEffects.fuelLeakKgPerSec > 0;

  const burnRate = bot.afterburner
    ? flightSpec.abFuelBurnPerSec
    : flightSpec.milFuelBurnPerSec * Math.max(0.25, bot.throttle);
  if (!bot.onGround) {
    bot.fuel = Math.max(0, bot.fuel - (burnRate + partEffects.fuelLeakKgPerSec) * dt);
  }
  bot.engineTemp =
    420 + bot.throttle * 340 + (bot.afterburner ? 220 : 0) + partEffects.overheatTempBias;

  const rwChoice = pickIntactRunway(
    bot.team,
    bot.runwayIndex,
    room.runwayHp,
    room.mapId,
    bot.unitType,
  );
  const friendlyRw = rwChoice.runway;
  const canLaunchOffDestroyed = flightSpec.vtolCapable;

  if (bot.onGround) {
    const rwAlive = !rwChoice.allDestroyed && (room.runwayHp[friendlyRw.id] ?? 0) > 0;
    const fuelRate = Array.from(room.facilities.values()).some(
      (f) => f.team === bot.team && f.kind === 'FUEL_DEPOT' && !f.destroyed,
    )
      ? 0.28
      : 0.1;
    const repairRate = Array.from(room.facilities.values()).some(
      (f) => f.team === bot.team && f.kind === 'HANGAR' && !f.destroyed,
    )
      ? 24
      : 10;

    bot.refueling = rwAlive || canLaunchOffDestroyed;
    bot.groundedByRunway = rwChoice.allDestroyed && !canLaunchOffDestroyed;
    bot.speed = 0;
    bot.throttle = 0;
    bot.afterburner = false;
    bot.gearDown = true;
    bot.ecmActive = false;
    bot.vtolHover = flightSpec.vtolCapable;

    if (rwAlive || canLaunchOffDestroyed) {
      bot.fuel = Math.min(bot.maxFuel, bot.fuel + bot.maxFuel * fuelRate * dt);
      bot.hp = Math.min(bot.maxHp, bot.hp + repairRate * dt);
      bot.parts = repairPartsStep(bot.parts, repairRate * 0.55 * dt);
      bot.fuelLeaking = derivePartFlightEffects(bot.parts).fuelLeakKgPerSec > 0;
      bot.missiles = bot.maxMissiles;
      bot.radarMissiles = bot.maxRadarMissiles;
      bot.bombs = bot.maxBombs;
      bot.flares = bot.maxFlares;
      bot.chaff = bot.maxChaff;
      if (bot.fuel >= bot.maxFuel * 0.94 && bot.hp >= bot.maxHp * 0.92) {
        bot.onGround = false;
        bot.refueling = false;
        bot.gearDown = false;
        bot.vtolHover = false;
        bot.pos.y = friendlyRw.y + 95;
        bot.speed = flightSpec.cruiseSpeed;
        bot.aiState = 'CAP_PATROL';
      }
    }
    return;
  }

  bot.refueling = false;
  bot.groundedByRunway = false;
  bot.vtolHover = false;

  // Check incoming missile threat
  let incoming: ServerMissile | null = null;
  let incomingDist = 2900;
  for (const m of room.missiles) {
    if (m.targetId !== bot.id || m.team === bot.team) continue;
    const d = Math.hypot(m.pos.x - bot.pos.x, m.pos.y - bot.pos.y, m.pos.z - bot.pos.z);
    if (d < incomingDist) {
      incomingDist = d;
      incoming = m;
    }
  }

  // EW Pod usage on radar lock
  bot.ecmActive =
    Boolean(incoming && incoming.seeker === 'RADAR' && difficulty !== 'RECRUIT') &&
    (flightSpec.ecmPower ?? 0.4) > 0.25;
  bot.radarEmitting = bot.aiState !== 'DEFENSIVE_NOTCH';

  const teamAwacs = hasActiveTeamAwacsOrRadar(room, bot.team);
  const weatherDetectMult =
    room.weather === 'STORM' ? 0.8 : room.weather === 'OVERCAST' ? 0.92 : 1.0;
  const effectiveDetectionMult =
    (teamAwacs.awacs ? 1.55 : teamAwacs.radar ? 1.2 : 1.0) * weatherDetectMult;

  // Find human squadron leader if this bot is a wingman
  let wingmanLeader: ServerPlayer | null = null;
  if (bot.isWingman) {
    for (const p of room.players.values()) {
      if (!p.isBot && p.alive && p.team === bot.team && p.unitType !== 'AA_VEHICLE') {
        wingmanLeader = p;
        break;
      }
    }
  }
  const activeWingmanOrder = bot.isWingman ? room.wingmanOrder : undefined;

  // Select prioritized enemy aircraft target based on AI role + wingman order
  let airTarget: ServerPlayer | null = null;
  let airScore = Infinity;
  let airDist = Infinity;
  for (const other of room.players.values()) {
    if (!other.alive || other.team === bot.team || other.unitType === 'AA_VEHICLE') continue;
    const d = Math.hypot(other.pos.x - bot.pos.x, other.pos.y - bot.pos.y, other.pos.z - bot.pos.z);
    const otherSpec = getAircraftFlightSpecs(other.unitType);
    const ecmAtten = other.ecmActive ? 1 - (otherSpec.ecmPower ?? 0.4) * 0.35 : 1.0;
    const detectLimit = flightSpec.radarRange * effectiveDetectionMult * otherSpec.rcs * ecmAtten;
    if (other.stealthLowAlt && d > (teamAwacs.awacs ? 1600 : 950)) continue;
    if (d > Math.max(detectLimit, 4200)) continue;

    let priorityWeight = d;
    if (bot.isWingman && activeWingmanOrder === 'ATTACK_TARGET' && room.wingmanTargetId === other.id) {
      priorityWeight *= 0.12;
    } else if (bot.isWingman && activeWingmanOrder === 'COVER_ME' && wingmanLeader) {
      const distToLeader = Math.hypot(
        other.pos.x - wingmanLeader.pos.x,
        other.pos.y - wingmanLeader.pos.y,
        other.pos.z - wingmanLeader.pos.z,
      );
      if (distToLeader < 3200) priorityWeight *= 0.32;
    } else if (bot.aiRole === 'INTERCEPTOR') {
      if (otherSpec.role === 'BOMBER' || otherSpec.role === 'AWACS' || otherSpec.role === 'TANKER') {
        priorityWeight *= 0.42;
      }
    } else if (bot.aiRole === 'FIGHTER') {
      if (otherSpec.role === 'FIGHTER' || otherSpec.role === 'INTERCEPTOR') {
        priorityWeight *= 0.85;
      }
    }
    if (priorityWeight < airScore) {
      airScore = priorityWeight;
      airTarget = other;
      airDist = d;
    }
  }

  // Select hostile facility target based on AI role & game mode
  let facilityTarget: ServerFacility | null = null;
  let facilityScore = Infinity;
  if (room.mode !== 'TEAM_DEATHMATCH') {
    for (const fac of room.facilities.values()) {
      if (fac.destroyed || fac.team === bot.team) continue;
      const d = Math.hypot(fac.x - bot.pos.x, fac.y - bot.pos.y, fac.z - bot.pos.z);
      let weight = d;
      if (bot.isWingman && activeWingmanOrder === 'ATTACK_TARGET' && room.wingmanTargetId === fac.id) {
        weight *= 0.1;
      } else if (bot.aiRole === 'BOMBER') {
        if (fac.kind === 'COMMAND' || fac.kind === 'CARRIER' || fac.kind === 'RUNWAY' || fac.kind === 'AIRBASE') {
          weight *= 0.45;
        } else if (fac.kind === 'FUEL_DEPOT' || fac.kind === 'HANGAR') {
          weight *= 0.65;
        }
      } else if (bot.aiRole === 'ATTACKER') {
        if (fac.kind === 'AA_SITE' || fac.kind === 'GROUND_BASE' || fac.kind === 'FLEET' || fac.kind === 'RADAR') {
          weight *= 0.5;
        }
      }
      if (room.mode === 'CARRIER_WARFARE' && (fac.kind === 'CARRIER' || fac.kind === 'FLEET')) {
        weight *= 0.35;
      }
      if (weight < facilityScore) {
        facilityScore = weight;
        facilityTarget = fac;
      }
    }
  }

  // Select hostile ground vehicle target
  let groundVehicleTarget: ServerVehicle | null = null;
  let groundVehDist = Infinity;
  if (room.mode !== 'TEAM_DEATHMATCH') {
    for (const veh of room.vehicles.values()) {
      if (!veh.alive || veh.team === bot.team) continue;
      const d = Math.hypot(veh.pos.x - bot.pos.x, veh.pos.y - bot.pos.y, veh.pos.z - bot.pos.z);
      if (d < groundVehDist) {
        groundVehDist = d;
        groundVehicleTarget = veh;
      }
    }
  }

  // Friendly Tanker rendezvous if low fuel
  const fuelRatio = bot.fuel / Math.max(1, bot.maxFuel);
  let alliedTanker: ServerPlayer | null = null;
  if (bot.aiRole !== 'TANKER' && fuelRatio < 0.25) {
    let bestT = 5500;
    for (const ally of room.players.values()) {
      if (!ally.alive || ally.team !== bot.team || ally.onGround || ally.unitType !== 'KC135') continue;
      const d = Math.hypot(ally.pos.x - bot.pos.x, ally.pos.y - bot.pos.y, ally.pos.z - bot.pos.z);
      if (d < bestT) {
        bestT = d;
        alliedTanker = ally;
      }
    }
  }

  const canStrike =
    room.mode !== 'TEAM_DEATHMATCH' &&
    bot.aiRole !== 'AWACS' &&
    bot.aiRole !== 'TANKER' &&
    ((preset.bombKind !== null && bot.bombs > 0) || bot.unitType === 'A10' || bot.unitType === 'AV8B');

  // State machine decision
  if (incoming) {
    if (incoming.seeker === 'RADAR') {
      bot.aiState = 'DEFENSIVE_NOTCH';
      if (
        incomingDist < (difficulty === 'ACE' ? 2100 : 1700) &&
        bot.chaff > 0 &&
        bot.aiChaffCooldown <= 0
      ) {
        bot.chaff -= 1;
        bot.aiChaffCooldown = diffCmCooldown;
        const back = rotateVecByQuat({ x: 0, y: -0.2, z: 1 }, bot.quat);
        room.chaff.push({
          id: uid('chf'),
          ownerId: bot.id,
          pos: { ...bot.pos },
          vel: {
            x: bot.vel.x * 0.35 + back.x * 38,
            y: bot.vel.y * 0.35 - 8,
            z: bot.vel.z * 0.35 + back.z * 38,
          },
          ttl: 4.5,
        });
      }
    } else {
      bot.aiState = 'DEFENSIVE_BREAK';
      if (
        incomingDist < (difficulty === 'ACE' ? 1450 : 1200) &&
        bot.flares > 0 &&
        bot.aiFlareCooldown <= 0
      ) {
        bot.flares -= 1;
        bot.aiFlareCooldown = diffCmCooldown;
        const back = rotateVecByQuat({ x: 0, y: -0.35, z: 1 }, bot.quat);
        room.flares.push({
          id: uid('flr'),
          ownerId: bot.id,
          pos: { ...bot.pos },
          vel: {
            x: bot.vel.x * 0.45 + back.x * 46,
            y: bot.vel.y * 0.45 - 24,
            z: bot.vel.z * 0.45 + back.z * 46,
          },
          ttl: 3.4,
        });
      }
    }
  } else if (bot.aiRole === 'AWACS') {
    bot.aiState = 'AWACS_ORBIT';
  } else if (bot.aiRole === 'TANKER') {
    bot.aiState = 'TANKER_ORBIT';
  } else if (
    (!rwChoice.allDestroyed || canLaunchOffDestroyed) &&
    (activeWingmanOrder === 'RTB' ||
      fuelRatio < 0.17 ||
      bot.hp < bot.maxHp * 0.25 ||
      (bot.missiles === 0 && bot.radarMissiles === 0 && bot.bombs === 0 && bot.aiRole === 'BOMBER'))
  ) {
    bot.aiState = 'RTB_REFUEL';
  } else if (
    bot.isWingman &&
    activeWingmanOrder === 'GROUND_STRIKE' &&
    canStrike &&
    (facilityTarget || groundVehicleTarget)
  ) {
    bot.aiState = 'GROUND_STRIKE';
  } else if (
    bot.isWingman &&
    activeWingmanOrder === 'FOLLOW' &&
    wingmanLeader &&
    (!airTarget || airDist > 1950)
  ) {
    bot.aiState = 'BOMBER_ESCORT';
  } else if (
    (bot.aiRole === 'BOMBER' || bot.aiRole === 'ATTACKER') &&
    canStrike &&
    (facilityTarget || groundVehicleTarget) &&
    (!airTarget || airDist > 2100 || bot.aiRole === 'BOMBER')
  ) {
    bot.aiState = 'GROUND_STRIKE';
  } else if (airTarget) {
    if (bot.aiState === 'BVR_CRANK' && bot.aiStateTimer > 0 && airDist > 1800) {
      bot.aiState = 'BVR_CRANK';
    } else if (airDist > 2100 && bot.radarMissiles > 0 && preset.radarMissileKind) {
      bot.aiState = 'BVR_INTERCEPT';
    } else {
      bot.aiState = 'BFM_ENGAGE';
    }
  } else if (canStrike && (facilityTarget || groundVehicleTarget)) {
    bot.aiState = 'GROUND_STRIKE';
  } else if (
    (room.mode === 'AIR_SUPERIORITY' || room.mode === 'TOTAL_WAR') &&
    room.sectors.length > 0
  ) {
    bot.aiState = 'SECTOR_CONTEST';
  } else if (room.mode === 'BOMBER_ESCORT' || (bot.isWingman && wingmanLeader)) {
    bot.aiState = 'BOMBER_ESCORT';
  } else {
    bot.aiState = 'CAP_PATROL';
  }

  const currentForward = vecNorm(rotateVecByQuat({ x: 0, y: 0, z: -1 }, bot.quat));
  const distFromCenter = Math.hypot(bot.pos.x, bot.pos.z);
  let desiredDir: Vec3 = currentForward;
  let wantAfterburner = false;
  let wantThrottle = 0.78;
  let forceRollBias = 0;

  if (agl < 155 && bot.aiState !== 'RTB_REFUEL') {
    const horiz = vecNorm({ x: currentForward.x, y: 0, z: currentForward.z });
    desiredDir = vecNorm({ x: horiz.x, y: 0.72, z: horiz.z });
    wantAfterburner = true;
    wantThrottle = 1.0;
  } else if (distFromCenter > ARENA_RADIUS * 0.85) {
    desiredDir = vecNorm({
      x: -bot.pos.x,
      y: clamp(1020 - bot.pos.y, -280, 280),
      z: -bot.pos.z,
    });
    wantThrottle = 0.82;
  } else if (bot.aiState === 'RTB_REFUEL') {
    if (alliedTanker) {
      const tFwd = vecNorm(alliedTanker.vel);
      const rdv = {
        x: alliedTanker.pos.x - tFwd.x * 90,
        y: alliedTanker.pos.y - 12,
        z: alliedTanker.pos.z - tFwd.z * 90,
      };
      desiredDir = vecNorm({ x: rdv.x - bot.pos.x, y: rdv.y - bot.pos.y, z: rdv.z - bot.pos.z });
      wantThrottle = 0.72;
    } else {
      const toRw = {
        x: friendlyRw.x - bot.pos.x,
        y: friendlyRw.y + 40 - bot.pos.y,
        z: friendlyRw.z - bot.pos.z,
      };
      const dRw = Math.hypot(toRw.x, toRw.z);
      if (dRw < 320 && agl < 120 && (!rwChoice.allDestroyed || canLaunchOffDestroyed)) {
        bot.onGround = true;
        bot.gearDown = true;
        bot.pos = { x: friendlyRw.x, y: friendlyRw.y + 1.56, z: friendlyRw.z };
        bot.speed = 0;
        return;
      }
      bot.gearDown = dRw < 1150;
      const glideAlt = clamp(friendlyRw.y + Math.min(540, dRw * 0.14), friendlyRw.y + 18, 950);
      desiredDir = vecNorm({
        x: toRw.x,
        y: clamp(glideAlt - bot.pos.y, -180, 180),
        z: toRw.z,
      });
      wantThrottle = dRw < 1400 ? 0.45 : 0.72;
    }
  } else if (bot.aiState === 'AWACS_ORBIT') {
    const zAnchor = bot.team === 'BLUE' ? 4600 : -4600;
    const orbitX = Math.cos(bot.aiManeuverPhase * 0.12) * 2600 * bot.aiOrbitDir;
    const orbitZ = zAnchor + Math.sin(bot.aiManeuverPhase * 0.12) * 1200;
    desiredDir = vecNorm({
      x: orbitX - bot.pos.x,
      y: clamp((1680 - bot.pos.y) * 0.008, -0.25, 0.25),
      z: orbitZ - bot.pos.z,
    });
    wantThrottle = 0.72;
  } else if (bot.aiState === 'TANKER_ORBIT') {
    const zAnchor = bot.team === 'BLUE' ? 3500 : -3500;
    const orbitX = Math.cos(bot.aiManeuverPhase * 0.14) * 2100 * bot.aiOrbitDir;
    const orbitZ = zAnchor + Math.sin(bot.aiManeuverPhase * 0.14) * 950;
    desiredDir = vecNorm({
      x: orbitX - bot.pos.x,
      y: clamp((1120 - bot.pos.y) * 0.008, -0.22, 0.22),
      z: orbitZ - bot.pos.z,
    });
    wantThrottle = 0.7;
  } else if (bot.aiState === 'DEFENSIVE_NOTCH' && incoming) {
    const toMsl = vecNorm({ x: incoming.pos.x - bot.pos.x, y: 0, z: incoming.pos.z - bot.pos.z });
    const beam = { x: -toMsl.z * bot.aiOrbitDir, y: 0, z: toMsl.x * bot.aiOrbitDir };
    const targetAlt = Math.max(groundH + 78, Math.min(bot.pos.y, groundH + 150));
    desiredDir = vecNorm({
      x: beam.x,
      y: clamp((targetAlt - bot.pos.y) * 0.008, -0.38, 0.28),
      z: beam.z,
    });
    wantAfterburner = true;
    wantThrottle = 1.0;
    forceRollBias = bot.aiOrbitDir * 0.7;
  } else if (bot.aiState === 'DEFENSIVE_BREAK' && incoming) {
    const toMsl = vecNorm({
      x: incoming.pos.x - bot.pos.x,
      y: incoming.pos.y - bot.pos.y,
      z: incoming.pos.z - bot.pos.z,
    });
    desiredDir = vecNorm({
      x: -toMsl.z * bot.aiOrbitDir + Math.cos(bot.aiManeuverPhase * 4.5) * 0.35,
      y: 0.18 + Math.sin(bot.aiManeuverPhase * 5.2) * 0.38,
      z: toMsl.x * bot.aiOrbitDir + Math.sin(bot.aiManeuverPhase * 4.5) * 0.35,
    });
    wantThrottle = 0.48;
    forceRollBias = Math.sin(bot.aiManeuverPhase * 5.5) * 0.9;
  } else if (bot.aiState === 'GROUND_STRIKE') {
    const strikePt: Vec3 =
      (bot.aiRole === 'ATTACKER' || activeWingmanOrder === 'GROUND_STRIKE') && groundVehicleTarget
        ? { x: groundVehicleTarget.pos.x, y: groundVehicleTarget.pos.y + 2, z: groundVehicleTarget.pos.z }
        : facilityTarget
          ? { x: facilityTarget.x, y: facilityTarget.y + 8, z: facilityTarget.z }
          : { x: 0, y: 80, z: bot.team === 'BLUE' ? -5200 : 5200 };
    const horizDist = Math.hypot(strikePt.x - bot.pos.x, strikePt.z - bot.pos.z);

    if (bot.aiRole === 'BOMBER') {
      const cruiseAlt = Math.max(groundH + 860, strikePt.y + 880);
      if (bot.aiBombCooldown > 3.5 || horizDist < 280) {
        const away = vecNorm({ x: bot.pos.x - strikePt.x, y: 0, z: bot.pos.z - strikePt.z });
        desiredDir = vecNorm({
          x: away.x + Math.cos(bot.aiManeuverPhase) * 0.35,
          y: clamp((cruiseAlt - bot.pos.y) * 0.008, -0.22, 0.32),
          z: away.z + Math.sin(bot.aiManeuverPhase) * 0.35,
        });
        wantThrottle = 0.85;
      } else {
        desiredDir = vecNorm({
          x: strikePt.x - bot.pos.x,
          y: clamp((cruiseAlt - bot.pos.y) * 0.008, -0.2, 0.25),
          z: strikePt.z - bot.pos.z,
        });
        wantThrottle = 0.82;
      }
    } else if (bot.aiBombCooldown > 3.5 || horizDist < 280) {
      const away = vecNorm({ x: bot.pos.x - strikePt.x, y: 0, z: bot.pos.z - strikePt.z });
      desiredDir = vecNorm({
        x: away.x + Math.cos(bot.aiManeuverPhase) * 0.35,
        y: clamp((groundH + 420 - bot.pos.y) * 0.008, -0.2, 0.42),
        z: away.z + Math.sin(bot.aiManeuverPhase) * 0.35,
      });
      wantAfterburner = bot.unitType !== 'A10' && bot.unitType !== 'AV8B';
      wantThrottle = 0.85;
    } else if (horizDist > 1650) {
      const cruiseAlt = Math.max(groundH + 300, strikePt.y + 320);
      desiredDir = vecNorm({
        x: strikePt.x - bot.pos.x,
        y: clamp((cruiseAlt - bot.pos.y) * 0.006, -0.25, 0.3),
        z: strikePt.z - bot.pos.z,
      });
      wantThrottle = 0.84;
    } else {
      const runAlt = horizDist > 920 ? strikePt.y + 420 : strikePt.y + 105;
      desiredDir = vecNorm({
        x: strikePt.x - bot.pos.x,
        y: clamp((runAlt - bot.pos.y) * 0.008, -0.46, 0.32),
        z: strikePt.z - bot.pos.z,
      });
      wantThrottle = 0.72;
    }
  } else if (bot.aiState === 'BVR_INTERCEPT' && airTarget) {
    const preferredAlt = bot.aiRole === 'INTERCEPTOR' ? 1950 : 1200;
    const altBias = clamp((Math.max(preferredAlt, airTarget.pos.y + 180) - bot.pos.y) * 0.005, -0.3, 0.45);
    const toTarget = vecNorm({
      x: airTarget.pos.x + airTarget.vel.x * 1.1 - bot.pos.x,
      y: airTarget.pos.y - bot.pos.y,
      z: airTarget.pos.z + airTarget.vel.z * 1.1 - bot.pos.z,
    });
    desiredDir = vecNorm({ x: toTarget.x, y: clamp(toTarget.y + altBias * 0.4, -0.45, 0.5), z: toTarget.z });
    wantAfterburner = airDist > 3200 && fuelRatio > 0.35;
    wantThrottle = wantAfterburner ? 1.0 : 0.86;
  } else if (bot.aiState === 'BVR_CRANK' && airTarget) {
    const toT = vecNorm({
      x: airTarget.pos.x - bot.pos.x,
      y: clamp(airTarget.pos.y - bot.pos.y, -220, 220),
      z: airTarget.pos.z - bot.pos.z,
    });
    const angle = 0.66 * bot.aiCrankDir;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    desiredDir = vecNorm({
      x: toT.x * cosA - toT.z * sinA,
      y: toT.y * 0.5,
      z: toT.x * sinA + toT.z * cosA,
    });
    wantThrottle = 0.78;
  } else if (bot.aiState === 'BFM_ENGAGE' && airTarget) {
    const rel = {
      x: airTarget.pos.x - bot.pos.x,
      y: airTarget.pos.y - bot.pos.y,
      z: airTarget.pos.z - bot.pos.z,
    };
    const relNorm = vecNorm(rel);
    const myAspect = vecDot(currentForward, relNorm);
    const enemyFwd = vecNorm(airTarget.vel);
    const enemyOnTail = vecDot(enemyFwd, vecNorm({ x: -rel.x, y: -rel.y, z: -rel.z })) > 0.72 && airDist < 1050;

    if (enemyOnTail) {
      desiredDir = vecNorm({ x: -relNorm.z * bot.aiOrbitDir, y: 0.35, z: relNorm.x * bot.aiOrbitDir });
      wantAfterburner = bot.unitType !== 'A10' && bot.unitType !== 'B52' && fuelRatio > 0.3;
      wantThrottle = 0.92;
    } else if (airDist < 360 && myAspect > 0.4) {
      desiredDir = vecNorm({
        x: relNorm.x * 0.5 + -relNorm.z * bot.aiOrbitDir * 0.45,
        y: 0.68,
        z: relNorm.z * 0.5 + relNorm.x * bot.aiOrbitDir * 0.45,
      });
      wantThrottle = 0.65;
    } else {
      const leadT = clamp(airDist / 720, 0.15, 0.95);
      const aimPt = {
        x: airTarget.pos.x + airTarget.vel.x * leadT - bot.pos.x,
        y: clamp(airTarget.pos.y + airTarget.vel.y * leadT, groundH + 150, MAX_ALTITUDE - 150) - bot.pos.y,
        z: airTarget.pos.z + airTarget.vel.z * leadT - bot.pos.z,
      };
      desiredDir = vecNorm(aimPt);
      wantAfterburner = bot.unitType !== 'B52' && airDist > 1250 && fuelRatio > 0.35;
      wantThrottle = wantAfterburner ? 1.0 : 0.84;
    }
  } else if (bot.aiState === 'SECTOR_CONTEST' && room.sectors.length > 0) {
    const uncaptured =
      room.sectors.find((s) => s.owner !== bot.team) ||
      room.sectors[bot.botSlotIndex % room.sectors.length];
    const orbitX = uncaptured.x + Math.cos(bot.aiManeuverPhase * 0.25) * 650 * bot.aiOrbitDir;
    const orbitZ = uncaptured.z + Math.sin(bot.aiManeuverPhase * 0.25) * 650;
    desiredDir = vecNorm({
      x: orbitX - bot.pos.x,
      y: clamp((uncaptured.y - bot.pos.y) * 0.008, -0.3, 0.3),
      z: orbitZ - bot.pos.z,
    });
    wantThrottle = 0.78;
  } else if (bot.aiState === 'BOMBER_ESCORT') {
    if (bot.isWingman && wingmanLeader) {
      const leaderFwd = vecNorm(rotateVecByQuat({ x: 0, y: 0, z: -1 }, wingmanLeader.quat));
      const leaderRight = vecNorm(rotateVecByQuat({ x: 1, y: 0, z: 0 }, wingmanLeader.quat));
      const sideSign = bot.botSlotIndex % 2 === 0 ? 1 : -1;
      const slotTier = Math.floor(bot.botSlotIndex / 2) + 1;
      const formPt = {
        x: wingmanLeader.pos.x + leaderRight.x * sideSign * 145 * slotTier - leaderFwd.x * 115 * slotTier,
        y: Math.max(groundH + 140, wingmanLeader.pos.y + 24 * slotTier),
        z: wingmanLeader.pos.z + leaderRight.z * sideSign * 145 * slotTier - leaderFwd.z * 115 * slotTier,
      };
      const formDist = Math.hypot(formPt.x - bot.pos.x, formPt.y - bot.pos.y, formPt.z - bot.pos.z);
      if (formDist < 190 && !wingmanLeader.onGround) {
        desiredDir = vecNorm({
          x: leaderFwd.x * 0.7 + ((formPt.x - bot.pos.x) / 190) * 0.3,
          y: leaderFwd.y * 0.7 + clamp((formPt.y - bot.pos.y) / 190, -0.3, 0.3) * 0.3,
          z: leaderFwd.z * 0.7 + ((formPt.z - bot.pos.z) / 190) * 0.3,
        });
        wantThrottle = clamp((wingmanLeader.speed / Math.max(80, flightSpec.cruiseSpeed)) * 0.78, 0.45, 0.95);
      } else {
        desiredDir = vecNorm({
          x: formPt.x - bot.pos.x,
          y: clamp((formPt.y - bot.pos.y) * 0.015, -0.45, 0.45),
          z: formPt.z - bot.pos.z,
        });
        wantAfterburner = formDist > 1200;
        wantThrottle = wantAfterburner ? 1.0 : 0.88;
      }
    } else {
      const friendlyBomber = Array.from(room.players.values()).find(
        (p) => p.alive && p.team === bot.team && p.aiRole === 'BOMBER',
      );
      if (friendlyBomber) {
        const escortPt = {
          x: friendlyBomber.pos.x + Math.cos(bot.aiManeuverPhase * 0.4) * 320,
          y: friendlyBomber.pos.y + 120,
          z: friendlyBomber.pos.z + Math.sin(bot.aiManeuverPhase * 0.4) * 320,
        };
        desiredDir = vecNorm({
          x: escortPt.x - bot.pos.x,
          y: clamp((escortPt.y - bot.pos.y) * 0.008, -0.3, 0.3),
          z: escortPt.z - bot.pos.z,
        });
      } else {
        desiredDir = vecNorm({
          x: Math.cos(bot.aiManeuverPhase * 0.22) * 3400 - bot.pos.x,
          y: clamp((1050 - bot.pos.y) * 0.008, -0.3, 0.3),
          z: Math.sin(bot.aiManeuverPhase * 0.35) * 2000 - bot.pos.z,
        });
      }
      wantThrottle = 0.76;
    }
  } else {
    const patrolCenterZ = bot.team === 'BLUE' ? 1400 : -1800;
    const patrolAlt =
      bot.aiRole === 'INTERCEPTOR' ? 1900 : bot.aiRole === 'BOMBER' ? 1120 : bot.aiRole === 'ATTACKER' ? 480 : 1080;
    const orbitX = Math.cos(bot.aiManeuverPhase * 0.22) * 3800 * bot.aiOrbitDir;
    const orbitZ = patrolCenterZ + Math.sin(bot.aiManeuverPhase * 0.44) * 2200;
    desiredDir = vecNorm({
      x: orbitX - bot.pos.x,
      y: clamp((patrolAlt - bot.pos.y) * 0.008, -0.3, 0.3),
      z: orbitZ - bot.pos.z,
    });
    wantThrottle = 0.74;
  }

  // Friendly formation separation
  for (const ally of room.players.values()) {
    if (!ally.alive || ally.id === bot.id || ally.team !== bot.team || ally.unitType === 'AA_VEHICLE') continue;
    const ax = bot.pos.x - ally.pos.x;
    const ay = bot.pos.y - ally.pos.y;
    const az = bot.pos.z - ally.pos.z;
    const aDist = Math.hypot(ax, ay, az);
    const minSep = ally.isBot ? 220 : 175;
    if (aDist > 1 && aDist < minSep) {
      const weight = ((minSep - aDist) / minSep) * 1.4;
      const away = vecNorm({ x: ax, y: ay + 24, z: az });
      desiredDir = vecNorm({
        x: desiredDir.x + away.x * weight,
        y: desiredDir.y + away.y * weight,
        z: desiredDir.z + away.z * weight,
      });
    }
  }

  const turnAngle = Math.acos(clamp(vecDot(currentForward, desiredDir), -1, 1));
  const maxTurnRadPerSec = clamp(
    ((flightSpec.maxPosG * 9.81) / Math.max(85, bot.speed)) *
      diffTurnMult *
      partEffects.pitchAuthority *
      partEffects.liftMult,
    0.28,
    flightSpec.pitchRate * diffTurnMult * partEffects.pitchAuthority,
  );
  const stepAngle = Math.min(turnAngle, maxTurnRadPerSec * dt);
  let steeredForward = currentForward;
  if (turnAngle > 1e-4) {
    const alpha = stepAngle / turnAngle;
    steeredForward = vecNorm({
      x: currentForward.x + (desiredDir.x - currentForward.x) * alpha,
      y: currentForward.y + (desiredDir.y - currentForward.y) * alpha,
      z: currentForward.z + (desiredDir.z - currentForward.z) * alpha,
    });
  }

  const lateralTurn = currentForward.x * desiredDir.z - currentForward.z * desiredDir.x;
  const bankAmount = clamp(
    lateralTurn * 2.6 + forceRollBias + partEffects.rollAsymmetry * 0.45,
    -1.25,
    1.25,
  );
  const rightVec = vecNorm(vecCross(steeredForward, { x: 0, y: 1, z: 0 }));
  const bankedUp = vecNorm({
    x: rightVec.x * Math.sin(bankAmount),
    y: Math.cos(bankAmount),
    z: rightVec.z * Math.sin(bankAmount),
  });

  const targetQuat = quatFromForwardAndUp(steeredForward, bankedUp);
  bot.quat = slerpQuat(bot.quat, targetQuat, clamp(dt * 4.2 * partEffects.rollAuthority, 0, 1));
  bot.rollInput = clamp(bankAmount * 0.75, -1, 1);
  bot.pitchInput = clamp(stepAngle / Math.max(0.01, maxTurnRadPerSec * dt), 0, 1);

  const forward = rotateVecByQuat({ x: 0, y: 0, z: -1 }, bot.quat);
  const effectiveG = clamp(
    1.0 + (stepAngle / Math.max(0.001, dt)) * (bot.speed / 9.81) * 0.42,
    1.0,
    flightSpec.maxPosG,
  );
  bot.gLoad = Number(effectiveG.toFixed(1));
  const hasAb = flightSpec.abFuelBurnPerSec > flightSpec.milFuelBurnPerSec * 1.15;
  bot.afterburner = wantAfterburner && hasAb && bot.fuel > bot.maxFuel * 0.04;
  bot.throttle = bot.fuel > 0.1 ? (bot.afterburner ? 1.0 : wantThrottle) : 0;

  const densityRatio = clamp(Math.exp(-clamp(bot.pos.y, 0, 26000) / 8400), 0.18, 1.0);
  const baseTargetSpeed = bot.afterburner
    ? flightSpec.burnerSpeed
    : Math.max(flightSpec.minSpeed, 55) +
      (flightSpec.cruiseSpeed - Math.max(flightSpec.minSpeed, 55)) * (bot.throttle / 0.78);
  const targetSpeed =
    bot.fuel > 0.1
      ? baseTargetSpeed * (0.42 + 0.58 * partEffects.thrustMult)
      : Math.max(flightSpec.minSpeed, 55);
  const inducedDrag = Math.max(0, effectiveG - 1.5) * 4.2 * dt;
  const gravityDelta = -forward.y * 24 * dt;
  const accelBlend = Math.min(1, dt * 1.45 * flightSpec.accelRate * partEffects.thrustMult * densityRatio);
  bot.speed = clamp(
    bot.speed + (targetSpeed - bot.speed) * accelBlend + gravityDelta - inducedDrag,
    Math.max(flightSpec.minSpeed, 55),
    flightSpec.maxSpeed * (0.45 + 0.55 * partEffects.thrustMult),
  );

  if (flightSpec.swingWing) {
    bot.wingSweep = clamp((bot.speed - 110) / Math.max(1, flightSpec.maxSpeed - 110), 0, 1);
  }

  bot.vel = {
    x: forward.x * bot.speed,
    y: forward.y * bot.speed,
    z: forward.z * bot.speed,
  };
  bot.pos = {
    x: clamp(bot.pos.x + bot.vel.x * dt, -ARENA_RADIUS, ARENA_RADIUS),
    y: clamp(bot.pos.y + bot.vel.y * dt, groundH + 45, MAX_ALTITUDE),
    z: clamp(bot.pos.z + bot.vel.z * dt, -ARENA_RADIUS, ARENA_RADIUS),
  };

  // Ground / Facility Bombing & Standoff Engagement
  if (bot.aiState === 'GROUND_STRIKE' && canStrike && bot.bombs > 0 && bot.aiBombCooldown <= 0) {
    const strikePt: Vec3 =
      (bot.aiRole === 'ATTACKER' || activeWingmanOrder === 'GROUND_STRIKE') && groundVehicleTarget
        ? { x: groundVehicleTarget.pos.x, y: groundVehicleTarget.pos.y + 1.8, z: groundVehicleTarget.pos.z }
        : facilityTarget
          ? { x: facilityTarget.x, y: facilityTarget.y + 4, z: facilityTarget.z }
          : { x: 0, y: 12, z: bot.team === 'BLUE' ? -5200 : 5200 };

    const toGnd = vecNorm({
      x: strikePt.x - bot.pos.x,
      y: strikePt.y - bot.pos.y,
      z: strikePt.z - bot.pos.z,
    });
    const distGnd = Math.hypot(strikePt.x - bot.pos.x, strikePt.z - bot.pos.z);
    const alignGnd = vecDot(forward, toGnd);
    const fwdHoriz = vecNorm({ x: forward.x, y: 0, z: forward.z });
    const toGndHoriz = vecNorm({ x: strikePt.x - bot.pos.x, y: 0, z: strikePt.z - bot.pos.z });
    const alignHoriz = vecDot(fwdHoriz, toGndHoriz);
    const standoff = isStandoffBomb(preset.bombKind);

    if (standoff && distGnd < 5200 && distGnd > 550 && alignGnd > 0.78) {
      bot.bombs -= 1;
      bot.aiBombCooldown = preset.bombKind === 'AGM-65' ? 5.0 : 3.2;
      const launchSpd = preset.bombKind === 'AGM-65' ? 275 : 310;
      room.bombs.push({
        id: uid('bmb'),
        ownerId: bot.id,
        team: bot.team,
        kind: preset.bombKind!,
        pos: { x: bot.pos.x + forward.x * 6, y: bot.pos.y - 1.6, z: bot.pos.z + forward.z * 6 },
        vel: { x: forward.x * launchSpd, y: forward.y * launchSpd, z: forward.z * launchSpd },
        quat: { ...bot.quat },
        speed: launchSpd,
        elapsed: 0,
        ttl: 28,
        targetId: groundVehicleTarget?.id ?? facilityTarget?.id ?? null,
      });
    } else if (
      bot.aiRole === 'BOMBER' &&
      preset.bombKind &&
      !standoff &&
      distGnd < 1180 &&
      agl > 200 &&
      alignHoriz > 0.85
    ) {
      bot.bombs -= 1;
      bot.aiBombCooldown = 1.5;
      room.bombs.push({
        id: uid('bmb'),
        ownerId: bot.id,
        team: bot.team,
        kind: preset.bombKind,
        pos: { x: bot.pos.x, y: bot.pos.y - 2.0, z: bot.pos.z },
        vel: { x: bot.vel.x, y: bot.vel.y - 6, z: bot.vel.z },
        quat: { ...bot.quat },
        speed: 0,
        elapsed: 0,
        ttl: 24,
        targetId: facilityTarget?.id ?? null,
      });
    } else if (
      bot.aiRole !== 'BOMBER' &&
      preset.bombKind &&
      !standoff &&
      distGnd < 950 &&
      agl > 90 &&
      alignGnd > 0.82
    ) {
      bot.bombs -= 1;
      bot.aiBombCooldown = 5.0;
      room.bombs.push({
        id: uid('bmb'),
        ownerId: bot.id,
        team: bot.team,
        kind: preset.bombKind,
        pos: { x: bot.pos.x, y: bot.pos.y - 1.6, z: bot.pos.z },
        vel: { x: bot.vel.x, y: bot.vel.y - 6, z: bot.vel.z },
        quat: { ...bot.quat },
        speed: 0,
        elapsed: 0,
        ttl: 24,
        targetId: facilityTarget?.id ?? null,
      });
    } else if ((bot.unitType === 'A10' || bot.unitType === 'AV8B') && distGnd < 1200 && alignGnd > 0.94 && bot.aiFireCooldown <= 0) {
      bot.aiFireCooldown = 0.14;
      const cannonKind = getCannonKindForUnit(bot.unitType);
      room.projectiles.push({
        id: uid('prj'),
        ownerId: bot.id,
        team: bot.team,
        kind: cannonKind,
        pos: { x: bot.pos.x + forward.x * 9, y: bot.pos.y + forward.y * 9, z: bot.pos.z + forward.z * 9 },
        vel: {
          x: toGnd.x * 840 + bot.vel.x * 0.25,
          y: toGnd.y * 840 + bot.vel.y * 0.25,
          z: toGnd.z * 840 + bot.vel.z * 0.25,
        },
        ttl: 1.7,
      });
    }
  }

  // Air-to-Air Weapon Firing (except AWACS/Tanker unarmed support aircraft)
  if (
    airTarget &&
    bot.aiState !== 'RTB_REFUEL' &&
    bot.aiRole !== 'AWACS' &&
    bot.aiRole !== 'TANKER'
  ) {
    const leadT = clamp(airDist / 780, 0.05, 0.85);
    const toEnemy = vecNorm({
      x: airTarget.pos.x + airTarget.vel.x * leadT - bot.pos.x,
      y: airTarget.pos.y + airTarget.vel.y * leadT - bot.pos.y,
      z: airTarget.pos.z + airTarget.vel.z * leadT - bot.pos.z,
    });
    const align = vecDot(forward, toEnemy);

    if (align > 0.94 && airDist < 1050 && bot.aiFireCooldown <= 0) {
      bot.aiFireCooldown = difficulty === 'ACE' ? 0.11 : difficulty === 'RECRUIT' ? 0.2 : 0.14;
      const muzzlePos = {
        x: bot.pos.x + forward.x * 9,
        y: bot.pos.y + forward.y * 9,
        z: bot.pos.z + forward.z * 9,
      };
      const shotDir = vecNorm({
        x: toEnemy.x + (Math.random() - 0.5) * diffSpread,
        y: toEnemy.y + (Math.random() - 0.5) * diffSpread,
        z: toEnemy.z + (Math.random() - 0.5) * diffSpread,
      });
      room.projectiles.push({
        id: uid('prj'),
        ownerId: bot.id,
        team: bot.team,
        kind: getCannonKindForUnit(bot.unitType),
        pos: muzzlePos,
        vel: {
          x: shotDir.x * 780 + bot.vel.x * 0.25,
          y: shotDir.y * 780 + bot.vel.y * 0.25,
          z: shotDir.z * 780 + bot.vel.z * 0.25,
        },
        ttl: 1.5,
      });
    }

    if (
      !airTarget.onGround &&
      !airTarget.stealthLowAlt &&
      align > 0.85 &&
      airDist > 1750 &&
      airDist < flightSpec.radarRange * effectiveDetectionMult * 0.92 &&
      bot.radarMissiles > 0 &&
      preset.radarMissileKind &&
      bot.aiMissileCooldown <= 0
    ) {
      bot.radarMissiles -= 1;
      bot.aiMissileCooldown = (8.5 + Math.random() * 4) * diffMissileCdMult;
      bot.aiState = 'BVR_CRANK';
      bot.aiStateTimer = 4.8;
      bot.aiCrankDir = -bot.aiCrankDir;
      const rKind = preset.radarMissileKind;
      const bal = getMissileBallistics(rKind, 'RADAR');
      const launchPos = {
        x: bot.pos.x + forward.x * 9,
        y: bot.pos.y + forward.y * 9 - 1.2,
        z: bot.pos.z + forward.z * 9,
      };
      room.missiles.push({
        id: uid('msl'),
        ownerId: bot.id,
        team: bot.team,
        kind: rKind,
        seeker: 'RADAR',
        targetId: airTarget.id,
        pos: launchPos,
        quat: { ...bot.quat },
        vel: {
          x: forward.x * (bot.speed + bal.startBonus),
          y: forward.y * (bot.speed + bal.startBonus),
          z: forward.z * (bot.speed + bal.startBonus),
        },
        speed: bot.speed + bal.startBonus,
        maxSpeed: bal.maxSpeed,
        maxTurnRate: bal.maxTurnRate,
        boostTime: bal.boostTime,
        damage: bal.damage,
        ttl: bal.maxTtl,
        maxTtl: bal.maxTtl,
      });
      if (!airTarget.isBot) {
        transport.sendToPlayer(airTarget.id, {
          type: 'lock_warning',
          targetId: airTarget.id,
          attackerId: bot.id,
          attackerPos: { ...bot.pos },
          seeker: 'RADAR',
          missileIncoming: true,
          warningKind: 'LAUNCH',
        });
      }
    } else if (
      !airTarget.onGround &&
      align > 0.88 &&
      airDist > 380 &&
      airDist <= 2900 &&
      bot.missiles > 0 &&
      bot.aiMissileCooldown <= 0
    ) {
      bot.missiles -= 1;
      bot.aiMissileCooldown = (7.5 + Math.random() * 4) * diffMissileCdMult;
      const irKind = preset.irMissileKind;
      const bal = getMissileBallistics(irKind, 'IR');
      const launchPos = {
        x: bot.pos.x + forward.x * 8,
        y: bot.pos.y + forward.y * 8 - 1.2,
        z: bot.pos.z + forward.z * 8,
      };
      room.missiles.push({
        id: uid('msl'),
        ownerId: bot.id,
        team: bot.team,
        kind: irKind,
        seeker: 'IR',
        targetId: airTarget.id,
        pos: launchPos,
        quat: { ...bot.quat },
        vel: {
          x: forward.x * (bot.speed + bal.startBonus),
          y: forward.y * (bot.speed + bal.startBonus),
          z: forward.z * (bot.speed + bal.startBonus),
        },
        speed: bot.speed + bal.startBonus,
        maxSpeed: bal.maxSpeed,
        maxTurnRate: bal.maxTurnRate,
        boostTime: bal.boostTime,
        damage: bal.damage,
        ttl: bal.maxTtl,
        maxTtl: bal.maxTtl,
      });
      if (!airTarget.isBot) {
        transport.sendToPlayer(airTarget.id, {
          type: 'lock_warning',
          targetId: airTarget.id,
          attackerId: bot.id,
          attackerPos: { ...bot.pos },
          seeker: 'IR',
          missileIncoming: true,
          warningKind: 'LAUNCH',
        });
      }
    }
  }
}
