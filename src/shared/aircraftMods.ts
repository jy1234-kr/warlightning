import type {
  BombKind,
  CannonWeaponName,
  MissileKind,
  UnitType,
} from './protocol';
import {
  getAircraftFlightSpecs,
  getLoadoutPreset,
  type AircraftFlightSpec,
  type LoadoutPreset,
} from './aircraftCatalog';

export interface AircraftModConfig {
  unitType: UnitType;
  name: string;
  isCustom: boolean;
  // Flight dynamics & engine
  maxHp: number;
  cruiseSpeed: number; // m/s
  burnerSpeed: number; // m/s
  minSpeed: number; // stall speed (m/s)
  maxSpeed: number; // terminal speed limit (m/s)
  accelRate: number; // 0.5x ~ 3.0x
  climbRate: number; // 0.5x ~ 3.0x
  maxPosG: number; // e.g. 7.5G ~ 12.0G
  maxNegG: number; // e.g. -3.0G ~ -5.0G
  pitchRate: number; // rad/s
  rollRate: number; // rad/s
  yawRate: number; // rad/s
  maxFuelKg: number;
  milFuelBurnPerSec: number;
  abFuelBurnPerSec: number;
  radarRange: number; // meters
  radarFovCos: number; // cos(fov/2)
  rcs: number; // 0.1 (stealth) ~ 2.5 (heavy)
  // Armament & Ordnance
  cannonWeapon: CannonWeaponName;
  cannonRounds: number;
  irMissileKind: MissileKind;
  maxIrMissiles: number;
  radarMissileKind: MissileKind | null;
  maxRadarMissiles: number;
  bombKind: BombKind | null;
  maxBombs: number;
  maxFlares: number;
  maxChaff: number;
}

/**
 * Authentic real-world specifications based on official military aviation data
 * (Jane's All the World's Aircraft, DoD / Sukhoi / Boeing flight manuals).
 */
export const REAL_WORLD_SPECS: Record<UnitType, AircraftModConfig> = {
  B52: {
    unitType: 'B52',
    name: 'B-52H Stratofortress (실기 실전 사양)',
    isCustom: false,
    maxHp: 460, // Massive rugged heavy strategic airframe
    cruiseSpeed: 235, // 845 km/h (Mach 0.77)
    burnerSpeed: 292, // 1050 km/h (Mach 0.86, no afterburner)
    minSpeed: 58, // 210 km/h
    maxSpeed: 305,
    accelRate: 0.82,
    climbRate: 0.78,
    maxPosG: 3.5,
    maxNegG: -1.5,
    pitchRate: 0.95,
    rollRate: 1.05,
    yawRate: 0.55,
    maxFuelKg: 181000, // 181 tons fuel capacity
    milFuelBurnPerSec: 4.8,
    abFuelBurnPerSec: 4.8,
    radarRange: 160000, // AN/APQ-166 multimode radar 160km
    radarFovCos: 0.5,
    rcs: 2.5, // 100+ m² RCS
    cannonWeapon: 'CANNON',
    cannonRounds: 1240,
    irMissileKind: 'AIM-9X',
    maxIrMissiles: 0,
    radarMissileKind: null,
    maxRadarMissiles: 0,
    bombKind: 'AGM-86', // 24x AGM-86 ALCM cruise missiles or 32x Mk.82 bombs
    maxBombs: 24,
    maxFlares: 128,
    maxChaff: 128,
  },
  SU34: {
    unitType: 'SU34',
    name: 'Su-34 Fullback (실기 실전 사양)',
    isCustom: false,
    maxHp: 210, // Titanium armored cockpit bathtub
    cruiseSpeed: 265, // 954 km/h (Mach 0.88)
    burnerSpeed: 528, // 1900 km/h (Mach 1.8)
    minSpeed: 64,
    maxSpeed: 560,
    accelRate: 1.15,
    climbRate: 1.25,
    maxPosG: 8.5,
    maxNegG: -3.0,
    pitchRate: 2.15,
    rollRate: 2.85,
    yawRate: 0.98,
    maxFuelKg: 12100, // 12.1 tons internal fuel
    milFuelBurnPerSec: 2.4,
    abFuelBurnPerSec: 10.5,
    radarRange: 140000, // Leninets V-004 phased array 140km
    radarFovCos: 0.48,
    rcs: 1.15,
    cannonWeapon: 'GSH-30-1',
    cannonRounds: 180,
    irMissileKind: 'R-73',
    maxIrMissiles: 4,
    radarMissileKind: 'R-77',
    maxRadarMissiles: 6,
    bombKind: 'KH-31', // Supersonic standoff anti-ship / KAB-500
    maxBombs: 12,
    maxFlares: 96,
    maxChaff: 96,
  },
  F14: {
    unitType: 'F14',
    name: 'F-14D Super Tomcat (실기 실전 사양)',
    isCustom: false,
    maxHp: 155,
    cruiseSpeed: 275, // 990 km/h (Mach 0.9)
    burnerSpeed: 690, // 2485 km/h (Mach 2.34)
    minSpeed: 62, // Variable swing-wing low stall speed
    maxSpeed: 715,
    accelRate: 1.22,
    climbRate: 1.32,
    maxPosG: 7.5,
    maxNegG: -3.0,
    pitchRate: 2.05,
    rollRate: 2.9,
    yawRate: 0.95,
    maxFuelKg: 7350,
    milFuelBurnPerSec: 2.1,
    abFuelBurnPerSec: 9.6,
    radarRange: 160000, // AWG-9 / APG-71 pulse-Doppler 160km+
    radarFovCos: 0.46,
    rcs: 1.25,
    cannonWeapon: 'CANNON',
    cannonRounds: 675,
    irMissileKind: 'AIM-9X',
    maxIrMissiles: 2,
    radarMissileKind: 'AIM-54', // 6x AIM-54 Phoenix Mach 5 BVR
    maxRadarMissiles: 6,
    bombKind: 'GBU-12',
    maxBombs: 4,
    maxFlares: 60,
    maxChaff: 60,
  },
  F15C: {
    unitType: 'F15C',
    name: 'F-15C Eagle (실기 실전 사양)',
    isCustom: false,
    maxHp: 145,
    cruiseSpeed: 290, // Mach 0.95 supercruise
    burnerSpeed: 737, // 2655 km/h (Mach 2.5)
    minSpeed: 64,
    maxSpeed: 760,
    accelRate: 1.35,
    climbRate: 1.45, // TWR 1.26 high climb performance
    maxPosG: 9.0,
    maxNegG: -3.0,
    pitchRate: 2.35,
    rollRate: 3.35,
    yawRate: 1.05,
    maxFuelKg: 6100,
    milFuelBurnPerSec: 1.85,
    abFuelBurnPerSec: 8.8,
    radarRange: 150000, // AN/APG-63(V)3 AESA 150km
    radarFovCos: 0.46,
    rcs: 1.05,
    cannonWeapon: 'CANNON',
    cannonRounds: 940,
    irMissileKind: 'AIM-9X',
    maxIrMissiles: 4,
    radarMissileKind: 'AIM-120',
    maxRadarMissiles: 4,
    bombKind: 'JDAM',
    maxBombs: 4,
    maxFlares: 60,
    maxChaff: 60,
  },
  MIG31: {
    unitType: 'MIG31',
    name: 'MiG-31BM Foxhound (실기 실전 사양)',
    isCustom: false,
    maxHp: 175,
    cruiseSpeed: 315, // Supersonic cruise 1134 km/h
    burnerSpeed: 833, // 3000 km/h (Mach 2.83)
    minSpeed: 76,
    maxSpeed: 875,
    accelRate: 1.45,
    climbRate: 1.5,
    maxPosG: 6.5,
    maxNegG: -2.5,
    pitchRate: 1.75,
    rollRate: 2.45,
    yawRate: 0.82,
    maxFuelKg: 16350, // Massive fuel for high Mach dash
    milFuelBurnPerSec: 3.2,
    abFuelBurnPerSec: 15.5,
    radarRange: 220000, // Zaslon-AM phased array 200km+
    radarFovCos: 0.42,
    rcs: 1.45,
    cannonWeapon: 'GSH-6-23',
    cannonRounds: 260,
    irMissileKind: 'R-73',
    maxIrMissiles: 2,
    radarMissileKind: 'R-33', // Ultra long range BVR
    maxRadarMissiles: 6,
    bombKind: 'KH-31',
    maxBombs: 2,
    maxFlares: 64,
    maxChaff: 64,
  },
  SU35S: {
    unitType: 'SU35S',
    name: 'Su-35S Flanker-E (실기 실전 사양)',
    isCustom: false,
    maxHp: 155,
    cruiseSpeed: 285,
    burnerSpeed: 667, // 2400 km/h (Mach 2.25)
    minSpeed: 56, // 3D TVC super-maneuverability / post-stall cobra
    maxSpeed: 700,
    accelRate: 1.38,
    climbRate: 1.48,
    maxPosG: 9.5,
    maxNegG: -3.5,
    pitchRate: 2.6,
    rollRate: 3.5,
    yawRate: 1.25,
    maxFuelKg: 11500,
    milFuelBurnPerSec: 2.1,
    abFuelBurnPerSec: 9.4,
    radarRange: 250000, // Irbis-E passive electronically scanned array 250km
    radarFovCos: 0.42,
    rcs: 0.95,
    cannonWeapon: 'GSH-30-1',
    cannonRounds: 150,
    irMissileKind: 'R-73',
    maxIrMissiles: 4,
    radarMissileKind: 'R-77',
    maxRadarMissiles: 8,
    bombKind: 'KAB-500',
    maxBombs: 6,
    maxFlares: 96,
    maxChaff: 96,
  },
  A10: {
    unitType: 'A10',
    name: 'A-10C Thunderbolt II (실기 실전 사양)',
    isCustom: false,
    maxHp: 270, // Titanium bathtub armor + redundant flight controls
    cruiseSpeed: 160, // 576 km/h
    burnerSpeed: 196, // 706 km/h (no afterburner)
    minSpeed: 48, // 172 km/h ultra low stall speed for CAS
    maxSpeed: 215,
    accelRate: 0.92,
    climbRate: 0.88,
    maxPosG: 7.33,
    maxNegG: -3.0,
    pitchRate: 2.15,
    rollRate: 2.65,
    yawRate: 1.15,
    maxFuelKg: 4990,
    milFuelBurnPerSec: 0.85,
    abFuelBurnPerSec: 0.85,
    radarRange: 45000,
    radarFovCos: 0.6,
    rcs: 1.35,
    cannonWeapon: 'GAU-8', // 30mm GAU-8/A Avenger
    cannonRounds: 1174,
    irMissileKind: 'AIM-9X',
    maxIrMissiles: 2,
    radarMissileKind: null,
    maxRadarMissiles: 0,
    bombKind: 'AGM-65', // Maverick tank killer + Mk.82 bombs
    maxBombs: 16,
    maxFlares: 128,
    maxChaff: 128,
  },
  F16: {
    unitType: 'F16',
    name: 'F-16C Block 52 (실기 실전 사양)',
    isCustom: false,
    maxHp: 115,
    cruiseSpeed: 260,
    burnerSpeed: 588, // 2120 km/h (Mach 2.05)
    minSpeed: 62,
    maxSpeed: 625,
    accelRate: 1.25,
    climbRate: 1.35,
    maxPosG: 9.0, // Fly-by-wire 9G envelope
    maxNegG: -3.0,
    pitchRate: 2.45,
    rollRate: 3.65,
    yawRate: 1.12,
    maxFuelKg: 3200,
    milFuelBurnPerSec: 0.95,
    abFuelBurnPerSec: 4.8,
    radarRange: 110000, // APG-68(V)9 radar 110km
    radarFovCos: 0.5,
    rcs: 0.85,
    cannonWeapon: 'CANNON',
    cannonRounds: 511,
    irMissileKind: 'AIM-9X',
    maxIrMissiles: 2,
    radarMissileKind: 'AIM-120',
    maxRadarMissiles: 4,
    bombKind: 'JDAM',
    maxBombs: 4,
    maxFlares: 60,
    maxChaff: 60,
  },
  RAFALE: {
    unitType: 'RAFALE',
    name: 'Dassault Rafale C (실기 실전 사양)',
    isCustom: false,
    maxHp: 125,
    cruiseSpeed: 280, // Mach 1.4 supercruise
    burnerSpeed: 618, // 2223 km/h (Mach 1.8)
    minSpeed: 58,
    maxSpeed: 645,
    accelRate: 1.32,
    climbRate: 1.42,
    maxPosG: 9.0,
    maxNegG: -3.2,
    pitchRate: 2.55,
    rollRate: 3.75,
    yawRate: 1.18,
    maxFuelKg: 4700,
    milFuelBurnPerSec: 1.4,
    abFuelBurnPerSec: 6.6,
    radarRange: 160000, // Thales RBE2 AESA 160km
    radarFovCos: 0.45,
    rcs: 0.55, // Low RCS canard delta
    cannonWeapon: 'GIAT-30',
    cannonRounds: 125,
    irMissileKind: 'MICA-IR',
    maxIrMissiles: 4,
    radarMissileKind: 'METEOR', // MBDA Meteor ramjet BVR
    maxRadarMissiles: 6,
    bombKind: 'EXOCET', // Exocet anti-ship or SCALP
    maxBombs: 6,
    maxFlares: 60,
    maxChaff: 60,
  },
  TYPHOON: {
    unitType: 'TYPHOON',
    name: 'Eurofighter Typhoon (실기 실전 사양)',
    isCustom: false,
    maxHp: 125,
    cruiseSpeed: 290, // Mach 1.5 supercruise
    burnerSpeed: 693, // 2495 km/h (Mach 2.0)
    minSpeed: 58,
    maxSpeed: 720,
    accelRate: 1.38,
    climbRate: 1.48, // TWR 1.18 high climb
    maxPosG: 9.0,
    maxNegG: -3.0,
    pitchRate: 2.65,
    rollRate: 3.85,
    yawRate: 1.2,
    maxFuelKg: 5000,
    milFuelBurnPerSec: 1.45,
    abFuelBurnPerSec: 6.8,
    radarRange: 180000, // Captor-E AESA 180km
    radarFovCos: 0.44,
    rcs: 0.58,
    cannonWeapon: 'BK-27',
    cannonRounds: 150,
    irMissileKind: 'IRIS-T',
    maxIrMissiles: 2,
    radarMissileKind: 'METEOR',
    maxRadarMissiles: 6,
    bombKind: 'GBU-12',
    maxBombs: 6,
    maxFlares: 60,
    maxChaff: 60,
  },
  KF21: {
    unitType: 'KF21',
    name: 'KF-21 Boramae (실기 실전 사양)',
    isCustom: false,
    maxHp: 130,
    cruiseSpeed: 280,
    burnerSpeed: 611, // 2200 km/h (Mach 1.81)
    minSpeed: 60,
    maxSpeed: 640,
    accelRate: 1.32,
    climbRate: 1.4,
    maxPosG: 9.0,
    maxNegG: -3.0,
    pitchRate: 2.45,
    rollRate: 3.55,
    yawRate: 1.12,
    maxFuelKg: 5400,
    milFuelBurnPerSec: 1.65,
    abFuelBurnPerSec: 7.6,
    radarRange: 160000, // Hanwha Systems AESA 160km
    radarFovCos: 0.45,
    rcs: 0.48, // Low RCS faceted chine stealth geometry
    cannonWeapon: 'CANNON',
    cannonRounds: 412,
    irMissileKind: 'AIM-9X',
    maxIrMissiles: 2,
    radarMissileKind: 'METEOR', // 4x semi-recessed Meteor
    maxRadarMissiles: 4,
    bombKind: 'JDAM',
    maxBombs: 4,
    maxFlares: 60,
    maxChaff: 60,
  },
  TORNADO: {
    unitType: 'TORNADO',
    name: 'Panavia Tornado IDS (실기 실전 사양)',
    isCustom: false,
    maxHp: 150,
    cruiseSpeed: 265,
    burnerSpeed: 650, // 2338 km/h (Mach 1.9)
    minSpeed: 62,
    maxSpeed: 675,
    accelRate: 1.18,
    climbRate: 1.18,
    maxPosG: 7.5,
    maxNegG: -3.0,
    pitchRate: 2.05,
    rollRate: 2.9,
    yawRate: 0.95,
    maxFuelKg: 7100,
    milFuelBurnPerSec: 1.6,
    abFuelBurnPerSec: 8.2,
    radarRange: 95000,
    radarFovCos: 0.52,
    rcs: 1.15,
    cannonWeapon: 'BK-27',
    cannonRounds: 360,
    irMissileKind: 'AIM-9X',
    maxIrMissiles: 2,
    radarMissileKind: null,
    maxRadarMissiles: 0,
    bombKind: 'TAURUS', // Taurus KEPD 350 / Storm Shadow
    maxBombs: 8,
    maxFlares: 60,
    maxChaff: 60,
  },
  AV8B: {
    unitType: 'AV8B',
    name: 'AV-8B Harrier II Plus (실기 실전 사양)',
    isCustom: false,
    maxHp: 130,
    cruiseSpeed: 210,
    burnerSpeed: 300, // 1083 km/h (Mach 0.9)
    minSpeed: 0, // VTOL capable 0 km/h hover
    maxSpeed: 320,
    accelRate: 1.12,
    climbRate: 1.08,
    maxPosG: 8.0,
    maxNegG: -3.0,
    pitchRate: 2.3,
    rollRate: 3.2,
    yawRate: 1.15,
    maxFuelKg: 3519,
    milFuelBurnPerSec: 1.1,
    abFuelBurnPerSec: 1.1,
    radarRange: 75000, // APG-65 radar
    radarFovCos: 0.52,
    rcs: 0.92,
    cannonWeapon: 'GAU-12',
    cannonRounds: 300,
    irMissileKind: 'AIM-9X',
    maxIrMissiles: 2,
    radarMissileKind: 'AIM-120',
    maxRadarMissiles: 2,
    bombKind: 'AGM-65',
    maxBombs: 6,
    maxFlares: 60,
    maxChaff: 60,
  },
  MIG29: {
    unitType: 'MIG29',
    name: 'MiG-29 Fulcrum (실기 실전 사양)',
    isCustom: false,
    maxHp: 120,
    cruiseSpeed: 270,
    burnerSpeed: 680, // 2450 km/h (Mach 2.3)
    minSpeed: 60,
    maxSpeed: 705,
    accelRate: 1.35,
    climbRate: 1.45,
    maxPosG: 9.0,
    maxNegG: -3.0,
    pitchRate: 2.55,
    rollRate: 3.6,
    yawRate: 1.15,
    maxFuelKg: 3490,
    milFuelBurnPerSec: 1.35,
    abFuelBurnPerSec: 6.2,
    radarRange: 85000, // N019 Rubin 85km
    radarFovCos: 0.52,
    rcs: 0.95,
    cannonWeapon: 'GSH-30-1',
    cannonRounds: 150,
    irMissileKind: 'R-73',
    maxIrMissiles: 4,
    radarMissileKind: 'R-27ER',
    maxRadarMissiles: 2,
    bombKind: 'KAB-500',
    maxBombs: 4,
    maxFlares: 60,
    maxChaff: 60,
  },
  SU27: {
    unitType: 'SU27',
    name: 'Su-27 Flanker-B (실기 실전 사양)',
    isCustom: false,
    maxHp: 145,
    cruiseSpeed: 280,
    burnerSpeed: 694, // 2500 km/h (Mach 2.35)
    minSpeed: 58,
    maxSpeed: 725,
    accelRate: 1.32,
    climbRate: 1.4,
    maxPosG: 9.0,
    maxNegG: -3.0,
    pitchRate: 2.5,
    rollRate: 3.45,
    yawRate: 1.12,
    maxFuelKg: 9400, // 9.4 tons massive internal fuel
    milFuelBurnPerSec: 2.05,
    abFuelBurnPerSec: 9.4,
    radarRange: 110000, // Phazotron N001 110km
    radarFovCos: 0.5,
    rcs: 1.1,
    cannonWeapon: 'GSH-30-1',
    cannonRounds: 150,
    irMissileKind: 'R-73',
    maxIrMissiles: 4,
    radarMissileKind: 'R-27ER',
    maxRadarMissiles: 4,
    bombKind: 'KAB-500',
    maxBombs: 4,
    maxFlares: 96,
    maxChaff: 96,
  },
  SU30SM: {
    unitType: 'SU30SM',
    name: 'Su-30SM Flanker-H (실기 실전 사양)',
    isCustom: false,
    maxHp: 150,
    cruiseSpeed: 275,
    burnerSpeed: 590, // 2120 km/h (Mach 2.0)
    minSpeed: 56, // 2D TVC and canard super-maneuverable
    maxSpeed: 630,
    accelRate: 1.3,
    climbRate: 1.38,
    maxPosG: 9.0,
    maxNegG: -3.0,
    pitchRate: 2.55,
    rollRate: 3.4,
    yawRate: 1.2,
    maxFuelKg: 9720,
    milFuelBurnPerSec: 2.1,
    abFuelBurnPerSec: 9.5,
    radarRange: 140000, // Bars-R N011M PESA 140km
    radarFovCos: 0.46,
    rcs: 1.05,
    cannonWeapon: 'GSH-30-1',
    cannonRounds: 150,
    irMissileKind: 'R-73',
    maxIrMissiles: 4,
    radarMissileKind: 'R-77',
    maxRadarMissiles: 6,
    bombKind: 'KH-31',
    maxBombs: 6,
    maxFlares: 96,
    maxChaff: 96,
  },
  FA18: {
    unitType: 'FA18',
    name: 'F/A-18C Hornet (실기 실전 사양)',
    isCustom: false,
    maxHp: 120,
    cruiseSpeed: 250,
    burnerSpeed: 532, // 1915 km/h (Mach 1.8)
    minSpeed: 60,
    maxSpeed: 570,
    accelRate: 1.22,
    climbRate: 1.28,
    maxPosG: 7.5,
    maxNegG: -3.0,
    pitchRate: 2.35,
    rollRate: 3.45,
    yawRate: 1.08,
    maxFuelKg: 4930,
    milFuelBurnPerSec: 1.6,
    abFuelBurnPerSec: 7.2,
    radarRange: 90000, // APG-73 90km
    radarFovCos: 0.52,
    rcs: 0.88,
    cannonWeapon: 'CANNON',
    cannonRounds: 578,
    irMissileKind: 'AIM-9X',
    maxIrMissiles: 2,
    radarMissileKind: 'AIM-120',
    maxRadarMissiles: 4,
    bombKind: 'JDAM',
    maxBombs: 4,
    maxFlares: 60,
    maxChaff: 60,
  },
  FA18E: {
    unitType: 'FA18E',
    name: 'F/A-18E Super Hornet (실기 실전 사양)',
    isCustom: false,
    maxHp: 135,
    cruiseSpeed: 255,
    burnerSpeed: 532, // 1915 km/h (Mach 1.8)
    minSpeed: 60,
    maxSpeed: 575,
    accelRate: 1.25,
    climbRate: 1.32,
    maxPosG: 8.5,
    maxNegG: -3.0,
    pitchRate: 2.4,
    rollRate: 3.35,
    yawRate: 1.08,
    maxFuelKg: 6780,
    milFuelBurnPerSec: 1.8,
    abFuelBurnPerSec: 7.8,
    radarRange: 150000, // APG-79 AESA 150km
    radarFovCos: 0.46,
    rcs: 0.72,
    cannonWeapon: 'CANNON',
    cannonRounds: 412,
    irMissileKind: 'AIM-9X',
    maxIrMissiles: 2,
    radarMissileKind: 'AIM-120',
    maxRadarMissiles: 6,
    bombKind: 'JDAM',
    maxBombs: 6,
    maxFlares: 60,
    maxChaff: 60,
  },
  EA18G: {
    unitType: 'EA18G',
    name: 'EA-18G Growler (실기 실전 사양)',
    isCustom: false,
    maxHp: 140,
    cruiseSpeed: 248,
    burnerSpeed: 528, // 1900 km/h (Mach 1.8)
    minSpeed: 62,
    maxSpeed: 565,
    accelRate: 1.2,
    climbRate: 1.24,
    maxPosG: 7.5,
    maxNegG: -3.0,
    pitchRate: 2.28,
    rollRate: 3.18,
    yawRate: 1.04,
    maxFuelKg: 6530,
    milFuelBurnPerSec: 1.8,
    abFuelBurnPerSec: 7.8,
    radarRange: 165000, // APG-79 AESA + ALQ-218 passive EW receiver
    radarFovCos: 0.42,
    rcs: 0.85,
    cannonWeapon: 'CANNON',
    cannonRounds: 0, // Gun removed for EW avionics bay
    irMissileKind: 'AIM-9X',
    maxIrMissiles: 0,
    radarMissileKind: 'AIM-120',
    maxRadarMissiles: 2,
    bombKind: 'HARM',
    maxBombs: 4,
    maxFlares: 60,
    maxChaff: 120,
  },
  A6: {
    unitType: 'A6',
    name: 'A-6E Intruder (실기 실전 사양)',
    isCustom: false,
    maxHp: 168,
    cruiseSpeed: 215,
    burnerSpeed: 288, // 1037 km/h (subsonic)
    minSpeed: 54,
    maxSpeed: 305,
    accelRate: 0.86,
    climbRate: 0.78,
    maxPosG: 5.5,
    maxNegG: -2.0,
    pitchRate: 1.5,
    rollRate: 2.25,
    yawRate: 0.86,
    maxFuelKg: 7230,
    milFuelBurnPerSec: 1.35,
    abFuelBurnPerSec: 1.35,
    radarRange: 80000, // APQ-148 attack radar
    radarFovCos: 0.56,
    rcs: 1.25,
    cannonWeapon: 'CANNON',
    cannonRounds: 0,
    irMissileKind: 'AIM-9X',
    maxIrMissiles: 2,
    radarMissileKind: null,
    maxRadarMissiles: 0,
    bombKind: 'MK-82',
    maxBombs: 16,
    maxFlares: 60,
    maxChaff: 60,
  },
  EA6B: {
    unitType: 'EA6B',
    name: 'EA-6B Prowler (실기 실전 사양)',
    isCustom: false,
    maxHp: 162,
    cruiseSpeed: 210,
    burnerSpeed: 274, // 985 km/h (subsonic)
    minSpeed: 56,
    maxSpeed: 292,
    accelRate: 0.8,
    climbRate: 0.72,
    maxPosG: 5.0,
    maxNegG: -1.8,
    pitchRate: 1.38,
    rollRate: 2.05,
    yawRate: 0.8,
    maxFuelKg: 7000,
    milFuelBurnPerSec: 1.4,
    abFuelBurnPerSec: 1.4,
    radarRange: 140000, // ALQ-99 wideband EW detection
    radarFovCos: 0.25,
    rcs: 1.3,
    cannonWeapon: 'CANNON',
    cannonRounds: 0,
    irMissileKind: 'AIM-9X',
    maxIrMissiles: 0,
    radarMissileKind: null,
    maxRadarMissiles: 0,
    bombKind: 'HARM',
    maxBombs: 4,
    maxFlares: 60,
    maxChaff: 140,
  },
  M2000: {
    unitType: 'M2000',
    name: 'Mirage 2000C (실기 실전 사양)',
    isCustom: false,
    maxHp: 115,
    cruiseSpeed: 270,
    burnerSpeed: 649, // 2336 km/h (Mach 2.2)
    minSpeed: 62,
    maxSpeed: 685,
    accelRate: 1.3,
    climbRate: 1.4,
    maxPosG: 9.0,
    maxNegG: -3.2,
    pitchRate: 2.7, // Tailless delta rapid instantaneous turn
    rollRate: 3.8,
    yawRate: 1.15,
    maxFuelKg: 3160,
    milFuelBurnPerSec: 1.05,
    abFuelBurnPerSec: 5.2,
    radarRange: 100000, // RDI radar 100km
    radarFovCos: 0.5,
    rcs: 0.78,
    cannonWeapon: 'DEFA-554',
    cannonRounds: 250,
    irMissileKind: 'MAGIC-2',
    maxIrMissiles: 2,
    radarMissileKind: 'MICA-EM',
    maxRadarMissiles: 2,
    bombKind: 'GBU-12',
    maxBombs: 4,
    maxFlares: 60,
    maxChaff: 60,
  },
  GRIPEN: {
    unitType: 'GRIPEN',
    name: 'JAS 39 Gripen (실기 실전 사양)',
    isCustom: false,
    maxHp: 110,
    cruiseSpeed: 275,
    burnerSpeed: 686, // 2470 km/h (Mach 2.0)
    minSpeed: 56, // STOL highway strip capability
    maxSpeed: 710,
    accelRate: 1.32,
    climbRate: 1.38,
    maxPosG: 9.0,
    maxNegG: -3.0,
    pitchRate: 2.6,
    rollRate: 3.75,
    yawRate: 1.15,
    maxFuelKg: 3000,
    milFuelBurnPerSec: 0.95,
    abFuelBurnPerSec: 4.6,
    radarRange: 120000, // PS-05/A radar 120km
    radarFovCos: 0.48,
    rcs: 0.62,
    cannonWeapon: 'BK-27',
    cannonRounds: 120,
    irMissileKind: 'IRIS-T',
    maxIrMissiles: 2,
    radarMissileKind: 'METEOR',
    maxRadarMissiles: 4,
    bombKind: 'GBU-12',
    maxBombs: 4,
    maxFlares: 60,
    maxChaff: 60,
  },
  E3: {
    unitType: 'E3',
    name: 'E-3 Sentry AWACS (실기 실전 사양)',
    isCustom: false,
    maxHp: 380,
    cruiseSpeed: 215, // 774 km/h
    burnerSpeed: 237, // 855 km/h
    minSpeed: 64,
    maxSpeed: 255,
    accelRate: 0.85,
    climbRate: 0.85,
    maxPosG: 3.0,
    maxNegG: -1.2,
    pitchRate: 0.9,
    rollRate: 1.0,
    yawRate: 0.55,
    maxFuelKg: 65000,
    milFuelBurnPerSec: 3.4,
    abFuelBurnPerSec: 3.4,
    radarRange: 400000, // AN/APY-2 360° radar 400km
    radarFovCos: -1.0, // 360 degrees full coverage
    rcs: 2.6,
    cannonWeapon: 'CANNON',
    cannonRounds: 0,
    irMissileKind: 'AIM-9X',
    maxIrMissiles: 0,
    radarMissileKind: null,
    maxRadarMissiles: 0,
    bombKind: null,
    maxBombs: 0,
    maxFlares: 128,
    maxChaff: 128,
  },
  KC135: {
    unitType: 'KC135',
    name: 'KC-135 Stratotanker (실기 실전 사양)',
    isCustom: false,
    maxHp: 390,
    cruiseSpeed: 235, // 846 km/h
    burnerSpeed: 259, // 933 km/h
    minSpeed: 64,
    maxSpeed: 275,
    accelRate: 0.88,
    climbRate: 0.88,
    maxPosG: 3.0,
    maxNegG: -1.2,
    pitchRate: 0.9,
    rollRate: 1.0,
    yawRate: 0.55,
    maxFuelKg: 90700, // 90.7 tons fuel capacity
    milFuelBurnPerSec: 3.6,
    abFuelBurnPerSec: 3.6,
    radarRange: 90000,
    radarFovCos: 0.5,
    rcs: 2.6,
    cannonWeapon: 'CANNON',
    cannonRounds: 0,
    irMissileKind: 'AIM-9X',
    maxIrMissiles: 0,
    radarMissileKind: null,
    maxRadarMissiles: 0,
    bombKind: null,
    maxBombs: 0,
    maxFlares: 128,
    maxChaff: 128,
  },
  F22: {
    unitType: 'F22',
    name: 'F-22A Raptor (실기 실전 사양)',
    isCustom: false,
    maxHp: 155,
    cruiseSpeed: 315, // Mach 1.82 Supercruise (1963 km/h)
    burnerSpeed: 670, // Mach 2.25 (2414 km/h)
    minSpeed: 54,
    maxSpeed: 710,
    accelRate: 1.48,
    climbRate: 1.56, // TWR 1.25+
    maxPosG: 9.5,
    maxNegG: -3.5,
    pitchRate: 2.75, // 2D TVC super-maneuverability
    rollRate: 3.7,
    yawRate: 1.35,
    maxFuelKg: 8200,
    milFuelBurnPerSec: 1.95,
    abFuelBurnPerSec: 8.5,
    radarRange: 210000, // AN/APG-77 AESA LPI 210km+
    radarFovCos: 0.42,
    rcs: 0.08, // 0.0001 m² ultra-stealth frontal RCS
    cannonWeapon: 'CANNON', // M61A2 20mm
    cannonRounds: 480,
    irMissileKind: 'AIM-9X',
    maxIrMissiles: 2,
    radarMissileKind: 'AIM-120', // AIM-120D AMRAAM x6 internal bays
    maxRadarMissiles: 6,
    bombKind: 'JDAM',
    maxBombs: 2,
    maxFlares: 96,
    maxChaff: 96,
  },
  SU57: {
    unitType: 'SU57',
    name: 'Su-57 Felon (실기 실전 사양)',
    isCustom: false,
    maxHp: 160,
    cruiseSpeed: 300, // Mach 1.6 Supercruise
    burnerSpeed: 680, // Mach 2.0+ (2450 km/h)
    minSpeed: 52, // 3D TVC + LEVCON post-stall maneuverability
    maxSpeed: 720,
    accelRate: 1.45,
    climbRate: 1.52,
    maxPosG: 9.5,
    maxNegG: -3.5,
    pitchRate: 2.8,
    rollRate: 3.75,
    yawRate: 1.38,
    maxFuelKg: 10300,
    milFuelBurnPerSec: 2.1,
    abFuelBurnPerSec: 9.2,
    radarRange: 220000, // N036 Byelka AESA + L-band array
    radarFovCos: 0.4,
    rcs: 0.14,
    cannonWeapon: 'GSH-30-1',
    cannonRounds: 150,
    irMissileKind: 'R-73',
    maxIrMissiles: 2,
    radarMissileKind: 'R-77-1',
    maxRadarMissiles: 6,
    bombKind: 'KAB-500',
    maxBombs: 4,
    maxFlares: 96,
    maxChaff: 96,
  },
  SU24: {
    unitType: 'SU24',
    name: 'Su-24M Fencer (실기 실전 사양)',
    isCustom: false,
    maxHp: 185,
    cruiseSpeed: 260,
    burnerSpeed: 472, // 1700 km/h (Mach 1.35 sea-level / 1.6 high alt)
    minSpeed: 66,
    maxSpeed: 510,
    accelRate: 1.12,
    climbRate: 1.05,
    maxPosG: 6.5,
    maxNegG: -2.2,
    pitchRate: 1.78,
    rollRate: 2.55,
    yawRate: 0.88,
    maxFuelKg: 11100,
    milFuelBurnPerSec: 2.3,
    abFuelBurnPerSec: 10.2,
    radarRange: 100000, // Orion-A attack/terrain-following radar
    radarFovCos: 0.56,
    rcs: 1.3,
    cannonWeapon: 'GSH-6-23',
    cannonRounds: 500,
    irMissileKind: 'R-73',
    maxIrMissiles: 2,
    radarMissileKind: null,
    maxRadarMissiles: 0,
    bombKind: 'KAB-500',
    maxBombs: 12,
    maxFlares: 96,
    maxChaff: 96,
  },
  F117: {
    unitType: 'F117',
    name: 'F-117A Nighthawk (실기 실전 사양)',
    isCustom: false,
    maxHp: 145,
    cruiseSpeed: 245, // 880 km/h
    burnerSpeed: 276, // 993 km/h (Mach 0.92 subsonic, no afterburner)
    minSpeed: 66,
    maxSpeed: 295,
    accelRate: 0.94,
    climbRate: 0.92,
    maxPosG: 6.0,
    maxNegG: -2.0,
    pitchRate: 1.68,
    rollRate: 2.35,
    yawRate: 0.84,
    maxFuelKg: 7600,
    milFuelBurnPerSec: 1.45,
    abFuelBurnPerSec: 1.45,
    radarRange: 65000, // FLIR/DLIR passive IRADS precision targeting
    radarFovCos: 0.6,
    rcs: 0.05, // Pure faceted stealth bomber
    cannonWeapon: 'CANNON',
    cannonRounds: 0, // F-117A has NO internal gun
    irMissileKind: 'AIM-9X',
    maxIrMissiles: 0,
    radarMissileKind: null,
    maxRadarMissiles: 0,
    bombKind: 'GBU-12', // 2x GBU-10/12/27 Paveway or JDAM internal bay
    maxBombs: 4,
    maxFlares: 64,
    maxChaff: 96,
  },
  F35: {
    unitType: 'F35',
    name: 'F-35A Lightning II (실기 실전 사양)',
    isCustom: false,
    maxHp: 138,
    cruiseSpeed: 270, // 970 km/h
    burnerSpeed: 540, // 1960 km/h (Mach 1.6)
    minSpeed: 62,
    maxSpeed: 565,
    accelRate: 1.24,
    climbRate: 1.28,
    maxPosG: 9.0,
    maxNegG: -3.0,
    pitchRate: 2.28,
    rollRate: 3.28,
    yawRate: 1.05,
    maxFuelKg: 8278,
    milFuelBurnPerSec: 1.55,
    abFuelBurnPerSec: 6.8,
    radarRange: 170000, // AN/APG-81 AESA 170km
    radarFovCos: 0.42,
    rcs: 0.1, // Very low observable stealth
    cannonWeapon: 'GAU-12', // GAU-22/A 25mm
    cannonRounds: 180,
    irMissileKind: 'AIM-9X',
    maxIrMissiles: 2,
    radarMissileKind: 'AIM-120',
    maxRadarMissiles: 6,
    bombKind: 'JDAM',
    maxBombs: 6,
    maxFlares: 60,
    maxChaff: 60,
  },
  J20: {
    unitType: 'J20',
    name: 'J-20 Mighty Dragon (실기 실전 사양)',
    isCustom: false,
    maxHp: 148,
    cruiseSpeed: 295, // Supercruise Mach 1.0+
    burnerSpeed: 680, // 2450 km/h (Mach 2.0+)
    minSpeed: 60,
    maxSpeed: 710,
    accelRate: 1.36,
    climbRate: 1.42,
    maxPosG: 9.0,
    maxNegG: -3.0,
    pitchRate: 2.48,
    rollRate: 3.35,
    yawRate: 1.15,
    maxFuelKg: 11300,
    milFuelBurnPerSec: 2.2,
    abFuelBurnPerSec: 9.8,
    radarRange: 185000, // Type 1475 AESA 185km
    radarFovCos: 0.42,
    rcs: 0.14,
    cannonWeapon: 'GSH-30-1',
    cannonRounds: 150,
    irMissileKind: 'R-73',
    maxIrMissiles: 2,
    radarMissileKind: 'R-37M',
    maxRadarMissiles: 6,
    bombKind: 'KAB-500',
    maxBombs: 4,
    maxFlares: 64,
    maxChaff: 64,
  },
  B2: {
    unitType: 'B2',
    name: 'B-2A Spirit Stealth Bomber (실기 실전 사양)',
    isCustom: false,
    maxHp: 320,
    cruiseSpeed: 248, // 900 km/h (Mach 0.85)
    burnerSpeed: 280, // 1010 km/h (Mach 0.95)
    minSpeed: 64,
    maxSpeed: 295,
    accelRate: 0.82,
    climbRate: 0.8,
    maxPosG: 3.5,
    maxNegG: -1.5,
    pitchRate: 1.05,
    rollRate: 1.32,
    yawRate: 0.58,
    maxFuelKg: 75750,
    milFuelBurnPerSec: 3.8,
    abFuelBurnPerSec: 3.8,
    radarRange: 145000, // AN/APQ-181 LPI AESA
    radarFovCos: 0.48,
    rcs: 0.05, // Flying-wing ultra stealth
    cannonWeapon: 'CANNON',
    cannonRounds: 0,
    irMissileKind: 'AIM-9X',
    maxIrMissiles: 0,
    radarMissileKind: null,
    maxRadarMissiles: 0,
    bombKind: 'JDAM',
    maxBombs: 16,
    maxFlares: 120,
    maxChaff: 140,
  },
  B1B: {
    unitType: 'B1B',
    name: 'B-1B Lancer Supersonic Bomber (실기 실전 사양)',
    isCustom: false,
    maxHp: 370,
    cruiseSpeed: 265,
    burnerSpeed: 370, // 1335 km/h (Mach 1.25)
    minSpeed: 66,
    maxSpeed: 395,
    accelRate: 1.02,
    climbRate: 0.95,
    maxPosG: 4.0,
    maxNegG: -1.5,
    pitchRate: 1.18,
    rollRate: 1.56,
    yawRate: 0.65,
    maxFuelKg: 88450,
    milFuelBurnPerSec: 4.5,
    abFuelBurnPerSec: 18.5,
    radarRange: 140000, // AN/APQ-164 PESA
    radarFovCos: 0.5,
    rcs: 1.35,
    cannonWeapon: 'CANNON',
    cannonRounds: 0,
    irMissileKind: 'AIM-9X',
    maxIrMissiles: 0,
    radarMissileKind: null,
    maxRadarMissiles: 0,
    bombKind: 'AGM-86',
    maxBombs: 24,
    maxFlares: 128,
    maxChaff: 128,
  },
  TU160: {
    unitType: 'TU160',
    name: 'Tu-160M Blackjack (실기 실전 사양)',
    isCustom: false,
    maxHp: 390,
    cruiseSpeed: 280,
    burnerSpeed: 615, // 2220 km/h (Mach 2.05)
    minSpeed: 72,
    maxSpeed: 645,
    accelRate: 1.08,
    climbRate: 0.98,
    maxPosG: 4.0,
    maxNegG: -1.5,
    pitchRate: 1.14,
    rollRate: 1.48,
    yawRate: 0.62,
    maxFuelKg: 148000,
    milFuelBurnPerSec: 5.5,
    abFuelBurnPerSec: 24.0,
    radarRange: 155000, // Obzor-K / Novella NV-70
    radarFovCos: 0.5,
    rcs: 1.75,
    cannonWeapon: 'GSH-6-23',
    cannonRounds: 0,
    irMissileKind: 'R-73',
    maxIrMissiles: 0,
    radarMissileKind: null,
    maxRadarMissiles: 0,
    bombKind: 'KH-31',
    maxBombs: 16,
    maxFlares: 128,
    maxChaff: 128,
  },
  AC130: {
    unitType: 'AC130',
    name: 'AC-130J Ghostrider Gunship (실기 실전 사양)',
    isCustom: false,
    maxHp: 310,
    cruiseSpeed: 155,
    burnerSpeed: 188, // 670 km/h
    minSpeed: 50,
    maxSpeed: 205,
    accelRate: 0.72,
    climbRate: 0.7,
    maxPosG: 3.5,
    maxNegG: -1.5,
    pitchRate: 1.12,
    rollRate: 1.45,
    yawRate: 0.75,
    maxFuelKg: 26800,
    milFuelBurnPerSec: 1.8,
    abFuelBurnPerSec: 1.8,
    radarRange: 95000,
    radarFovCos: 0.56,
    rcs: 2.1,
    cannonWeapon: 'GAU-8',
    cannonRounds: 2400, // Heavy gunship magazine
    irMissileKind: 'AIM-9X',
    maxIrMissiles: 2,
    radarMissileKind: null,
    maxRadarMissiles: 0,
    bombKind: 'GBU-12',
    maxBombs: 12,
    maxFlares: 180,
    maxChaff: 120,
  },
  F4E: {
    unitType: 'F4E',
    name: 'F-4E Phantom II (실기 실전 사양)',
    isCustom: false,
    maxHp: 140,
    cruiseSpeed: 260, // 940 km/h
    burnerSpeed: 658, // 2370 km/h (Mach 2.23)
    minSpeed: 72,
    maxSpeed: 685,
    accelRate: 1.24,
    climbRate: 1.32,
    maxPosG: 8.5,
    maxNegG: -3.0,
    pitchRate: 1.88,
    rollRate: 2.85,
    yawRate: 0.9,
    maxFuelKg: 7540,
    milFuelBurnPerSec: 2.0,
    abFuelBurnPerSec: 9.8,
    radarRange: 90000, // AN/APQ-120
    radarFovCos: 0.52,
    rcs: 1.25,
    cannonWeapon: 'CANNON',
    cannonRounds: 639,
    irMissileKind: 'AIM-9X',
    maxIrMissiles: 4,
    radarMissileKind: 'AIM-7',
    maxRadarMissiles: 4,
    bombKind: 'MK-82',
    maxBombs: 10,
    maxFlares: 48,
    maxChaff: 48,
  },
  SR71: {
    unitType: 'SR71',
    name: 'SR-71A / YF-12 Blackbird (실기 실전 사양)',
    isCustom: false,
    maxHp: 155,
    cruiseSpeed: 360,
    burnerSpeed: 850, // 3540 km/h Mach 3.3+ capped to editor max
    minSpeed: 84,
    maxSpeed: 910,
    accelRate: 1.5,
    climbRate: 1.65,
    maxPosG: 5.5,
    maxNegG: -2.0,
    pitchRate: 1.45,
    rollRate: 2.15,
    yawRate: 0.78,
    maxFuelKg: 36200,
    milFuelBurnPerSec: 4.8,
    abFuelBurnPerSec: 22.0,
    radarRange: 195000, // AN/ASG-18 long-range fire control
    radarFovCos: 0.5,
    rcs: 0.25, // Chined titanium low-RCS airframe
    cannonWeapon: 'CANNON',
    cannonRounds: 0,
    irMissileKind: 'AIM-9X',
    maxIrMissiles: 2,
    radarMissileKind: 'AIM-54',
    maxRadarMissiles: 4,
    bombKind: null,
    maxBombs: 0,
    maxFlares: 64,
    maxChaff: 96,
  },
  AA_VEHICLE: {
    unitType: 'AA_VEHICLE',
    name: '35mm Flakpanzer SAM (실기 실전 사양)',
    isCustom: false,
    maxHp: 220,
    cruiseSpeed: 18,
    burnerSpeed: 24,
    minSpeed: 0,
    maxSpeed: 28,
    accelRate: 1.0,
    climbRate: 1.0,
    maxPosG: 1.0,
    maxNegG: 1.0,
    pitchRate: 1.5,
    rollRate: 1.5,
    yawRate: 1.5,
    maxFuelKg: 950,
    milFuelBurnPerSec: 1,
    abFuelBurnPerSec: 1,
    radarRange: 24000,
    radarFovCos: 0.35,
    rcs: 0.5,
    cannonWeapon: 'FLAK_35MM',
    cannonRounds: 680,
    irMissileKind: 'SAM',
    maxIrMissiles: 4,
    radarMissileKind: 'SAM',
    maxRadarMissiles: 4,
    bombKind: null,
    maxBombs: 0,
    maxFlares: 24,
    maxChaff: 24,
  },
};

export function getDefaultGameSpec(unitType: UnitType): AircraftModConfig {
  const baseSpec = getAircraftFlightSpecs(unitType);
  const basePreset = getLoadoutPreset(unitType);
  return {
    unitType,
    name: `${baseSpec.roleLabelKo} (기본 밸런스)`,
    isCustom: false,
    maxHp: baseSpec.maxHp,
    cruiseSpeed: baseSpec.cruiseSpeed,
    burnerSpeed: baseSpec.burnerSpeed,
    minSpeed: baseSpec.minSpeed,
    maxSpeed: baseSpec.maxSpeed,
    accelRate: baseSpec.accelRate,
    climbRate: baseSpec.climbRate,
    maxPosG: baseSpec.maxPosG,
    maxNegG: baseSpec.maxNegG,
    pitchRate: baseSpec.pitchRate,
    rollRate: baseSpec.rollRate,
    yawRate: baseSpec.yawRate,
    maxFuelKg: baseSpec.maxFuelKg,
    milFuelBurnPerSec: baseSpec.milFuelBurnPerSec,
    abFuelBurnPerSec: baseSpec.abFuelBurnPerSec,
    radarRange: baseSpec.radarRange,
    radarFovCos: baseSpec.radarFovCos,
    rcs: baseSpec.rcs,
    cannonWeapon: basePreset.cannonWeapon,
    cannonRounds: basePreset.cannonWeapon === 'GAU-8' ? 1174 : 510,
    irMissileKind: basePreset.irMissileKind,
    maxIrMissiles: basePreset.maxIrMissiles,
    radarMissileKind: basePreset.radarMissileKind,
    maxRadarMissiles: basePreset.maxRadarMissiles,
    bombKind: basePreset.bombKind,
    maxBombs: basePreset.maxBombs,
    maxFlares: basePreset.maxFlares,
    maxChaff: basePreset.maxChaff,
  };
}

export function getOverclockedAceSpec(unitType: UnitType): AircraftModConfig {
  const real = REAL_WORLD_SPECS[unitType] || getDefaultGameSpec(unitType);
  return {
    ...real,
    name: `${real.name} [초고성능 에이스]`,
    isCustom: true,
    maxHp: Math.round(real.maxHp * 1.5),
    cruiseSpeed: Math.round(real.cruiseSpeed * 1.25),
    burnerSpeed: Math.round(real.burnerSpeed * 1.3),
    accelRate: Number((real.accelRate * 1.45).toFixed(2)),
    climbRate: Number((real.climbRate * 1.45).toFixed(2)),
    maxPosG: Math.min(13.0, Number((real.maxPosG + 2.5).toFixed(1))),
    pitchRate: Number((real.pitchRate * 1.25).toFixed(2)),
    rollRate: Number((real.rollRate * 1.25).toFixed(2)),
    radarRange: Math.round(real.radarRange * 1.35),
    rcs: Number(Math.max(0.15, real.rcs * 0.65).toFixed(2)),
    maxIrMissiles: Math.min(12, real.maxIrMissiles + 2),
    maxRadarMissiles: real.radarMissileKind ? Math.min(12, real.maxRadarMissiles + 2) : 0,
    maxFlares: Math.min(120, real.maxFlares * 2),
    maxChaff: Math.min(120, real.maxChaff * 2),
  };
}

export function getMaxPayloadSpec(unitType: UnitType): AircraftModConfig {
  const real = REAL_WORLD_SPECS[unitType] || getDefaultGameSpec(unitType);
  const isHeavy =
    unitType === 'B52' ||
    unitType === 'B2' ||
    unitType === 'B1B' ||
    unitType === 'TU160' ||
    unitType === 'AC130' ||
    unitType === 'SU34' ||
    unitType === 'SU24' ||
    unitType === 'A6' ||
    unitType === 'A10';
  return {
    ...real,
    name: `${real.name} [폭장 극대화 전폭기]`,
    isCustom: true,
    maxHp: Math.round(real.maxHp * 1.3),
    bombKind: real.bombKind || (unitType === 'B52' || unitType === 'B1B' ? 'AGM-86' : 'JDAM'),
    maxBombs: isHeavy ? (unitType === 'B52' || unitType === 'B1B' ? 32 : 16) : 8,
    maxIrMissiles: Math.max(2, real.maxIrMissiles),
    maxRadarMissiles: real.radarMissileKind ? Math.max(2, real.maxRadarMissiles) : 0,
    maxFlares: Math.min(128, real.maxFlares * 1.5),
    maxChaff: Math.min(128, real.maxChaff * 1.5),
    maxFuelKg: Math.round(real.maxFuelKg * 1.3),
  };
}

const STORAGE_PREFIX = 'falcon_mod_v1_';
const ACTIVE_MOD_PREFIX = 'falcon_mod_active_v1_';

export function loadSavedMod(unitType: UnitType): AircraftModConfig | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${unitType}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.unitType === unitType) {
      return parsed;
    }
  } catch {
    // Ignore corrupt localStorage
  }
  return null;
}

export function saveCustomMod(mod: AircraftModConfig): void {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${mod.unitType}`, JSON.stringify(mod));
    localStorage.setItem(`${ACTIVE_MOD_PREFIX}${mod.unitType}`, 'true');
  } catch (err) {
    console.error('Failed to save aircraft mod to localStorage', err);
  }
}

export function deleteSavedMod(unitType: UnitType): void {
  try {
    localStorage.removeItem(`${STORAGE_PREFIX}${unitType}`);
    localStorage.removeItem(`${ACTIVE_MOD_PREFIX}${unitType}`);
  } catch {
    // Ignore
  }
}

export function isModActiveForUnit(unitType: UnitType): boolean {
  try {
    return localStorage.getItem(`${ACTIVE_MOD_PREFIX}${unitType}`) === 'true';
  } catch {
    return false;
  }
}

export function setModActiveForUnit(unitType: UnitType, active: boolean): void {
  try {
    if (active) {
      localStorage.setItem(`${ACTIVE_MOD_PREFIX}${unitType}`, 'true');
    } else {
      localStorage.removeItem(`${ACTIVE_MOD_PREFIX}${unitType}`);
    }
  } catch {
    // Ignore
  }
}

export function getEffectiveFlightSpecs(
  unitType: UnitType,
  customMod?: AircraftModConfig | null,
): AircraftFlightSpec {
  const base = getAircraftFlightSpecs(unitType);
  if (!customMod) return base;

  return {
    ...base,
    maxHp: customMod.maxHp ?? base.maxHp,
    cruiseSpeed: customMod.cruiseSpeed ?? base.cruiseSpeed,
    burnerSpeed: customMod.burnerSpeed ?? base.burnerSpeed,
    minSpeed: customMod.minSpeed ?? base.minSpeed,
    maxSpeed: customMod.maxSpeed ?? base.maxSpeed,
    accelRate: customMod.accelRate ?? base.accelRate,
    climbRate: customMod.climbRate ?? base.climbRate,
    maxPosG: customMod.maxPosG ?? base.maxPosG,
    maxNegG: customMod.maxNegG ?? base.maxNegG,
    pitchRate: customMod.pitchRate ?? base.pitchRate,
    rollRate: customMod.rollRate ?? base.rollRate,
    yawRate: customMod.yawRate ?? base.yawRate,
    maxFuelKg: customMod.maxFuelKg ?? base.maxFuelKg,
    milFuelBurnPerSec: customMod.milFuelBurnPerSec ?? base.milFuelBurnPerSec,
    abFuelBurnPerSec: customMod.abFuelBurnPerSec ?? base.abFuelBurnPerSec,
    radarRange: customMod.radarRange ?? base.radarRange,
    radarFovCos: customMod.radarFovCos ?? base.radarFovCos,
    rcs: customMod.rcs ?? base.rcs,
  };
}

export function getEffectiveLoadoutPreset(
  unitType: UnitType,
  loadoutId?: string,
  customMod?: AircraftModConfig | null,
): LoadoutPreset {
  const base = getLoadoutPreset(unitType, loadoutId);
  if (!customMod) return base;

  return {
    ...base,
    cannonWeapon: customMod.cannonWeapon ?? base.cannonWeapon,
    irMissileKind: customMod.irMissileKind ?? base.irMissileKind,
    maxIrMissiles: customMod.maxIrMissiles !== undefined ? customMod.maxIrMissiles : base.maxIrMissiles,
    radarMissileKind:
      customMod.radarMissileKind !== undefined ? customMod.radarMissileKind : base.radarMissileKind,
    maxRadarMissiles:
      customMod.maxRadarMissiles !== undefined ? customMod.maxRadarMissiles : base.maxRadarMissiles,
    bombKind: customMod.bombKind !== undefined ? customMod.bombKind : base.bombKind,
    maxBombs: customMod.maxBombs !== undefined ? customMod.maxBombs : base.maxBombs,
    maxFlares: customMod.maxFlares !== undefined ? customMod.maxFlares : base.maxFlares,
    maxChaff: customMod.maxChaff !== undefined ? customMod.maxChaff : base.maxChaff,
  };
}

export function exportModsJson(): string {
  const exportData: Record<string, AircraftModConfig> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(STORAGE_PREFIX)) {
      try {
        const val = localStorage.getItem(key);
        if (val) {
          const parsed = JSON.parse(val);
          exportData[parsed.unitType] = parsed;
        }
      } catch {
        // Ignore
      }
    }
  }
  return JSON.stringify(exportData, null, 2);
}

export function importModsJson(jsonStr: string): boolean {
  try {
    const data = JSON.parse(jsonStr);
    if (typeof data !== 'object' || data === null) return false;
    for (const [key, val] of Object.entries(data)) {
      if (val && typeof val === 'object' && 'unitType' in val) {
        localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(val));
        localStorage.setItem(`${ACTIVE_MOD_PREFIX}${key}`, 'true');
      }
    }
    return true;
  } catch {
    return false;
  }
}
