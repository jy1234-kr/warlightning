import type { UnitType } from './aircraftCatalog';
import {
  getDefaultGameSpec,
  saveCustomMod,
  type AircraftModConfig,
} from './aircraftMods';

const CREDITS_STORAGE_KEY = 'falcon_pilot_credits_v1';
const PAID_STATE_PREFIX = 'falcon_mod_paid_v1_';

export const INITIAL_PILOT_CREDITS = 15000;

export interface PaidAircraftState {
  baseline: AircraftModConfig;
  unlockedWeapons: string[];
}

export interface ModCostItem {
  label: string;
  cost: number;
}

export interface ModCostBreakdown {
  totalCost: number;
  items: ModCostItem[];
}

export interface ModPurchaseResult {
  ok: boolean;
  cost: number;
  remainingCredits: number;
  reason?: string;
}

function hasStorage(): boolean {
  try {
    return typeof localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function getPilotCredits(): number {
  if (!hasStorage()) return INITIAL_PILOT_CREDITS;
  try {
    const raw = localStorage.getItem(CREDITS_STORAGE_KEY);
    if (raw === null) {
      localStorage.setItem(CREDITS_STORAGE_KEY, String(INITIAL_PILOT_CREDITS));
      return INITIAL_PILOT_CREDITS;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) return 0;
    return Math.round(parsed);
  } catch {
    return INITIAL_PILOT_CREDITS;
  }
}

export function setPilotCredits(amount: number): number {
  const clamped = Math.max(0, Math.round(amount));
  if (hasStorage()) {
    try {
      localStorage.setItem(CREDITS_STORAGE_KEY, String(clamped));
    } catch {
      // Ignore storage quota issues
    }
  }
  return clamped;
}

export function addPilotCredits(delta: number): number {
  const current = getPilotCredits();
  return setPilotCredits(current + Math.round(delta));
}

function createDefaultPaidState(unitType: UnitType): PaidAircraftState {
  const base = getDefaultGameSpec(unitType);
  const unlocked = new Set<string>([base.cannonWeapon, base.irMissileKind]);
  if (base.radarMissileKind) unlocked.add(`RDR:${base.radarMissileKind}`);
  if (base.bombKind) unlocked.add(`BMB:${base.bombKind}`);
  return {
    baseline: base,
    unlockedWeapons: Array.from(unlocked),
  };
}

export function getPaidAircraftState(unitType: UnitType): PaidAircraftState {
  const fallback = createDefaultPaidState(unitType);
  if (!hasStorage()) return fallback;
  try {
    const raw = localStorage.getItem(`${PAID_STATE_PREFIX}${unitType}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PaidAircraftState>;
    if (!parsed || !parsed.baseline) return fallback;
    return {
      baseline: { ...fallback.baseline, ...parsed.baseline, unitType },
      unlockedWeapons: Array.isArray(parsed.unlockedWeapons)
        ? Array.from(new Set([...fallback.unlockedWeapons, ...parsed.unlockedWeapons]))
        : fallback.unlockedWeapons,
    };
  } catch {
    return fallback;
  }
}

function savePaidAircraftState(unitType: UnitType, state: PaidAircraftState): void {
  if (!hasStorage()) return;
  try {
    localStorage.setItem(`${PAID_STATE_PREFIX}${unitType}`, JSON.stringify(state));
  } catch {
    // Ignore
  }
}

export function calculateModUpgradeCost(
  unitType: UnitType,
  target: AircraftModConfig,
): ModCostBreakdown {
  const paid = getPaidAircraftState(unitType);
  const base = paid.baseline;
  const unlocked = new Set(paid.unlockedWeapons);
  const items: ModCostItem[] = [];

  const pushItem = (label: string, rawCost: number) => {
    const cost = Math.round(rawCost);
    if (cost > 0) items.push({ label, cost });
  };

  // 1. Airframe Durability
  if (target.maxHp > base.maxHp) {
    pushItem(`기체 장갑 (+${target.maxHp - base.maxHp} HP)`, (target.maxHp - base.maxHp) * 55);
  }

  // 2. Speed & Engine Thrust
  if (target.burnerSpeed > base.burnerSpeed) {
    pushItem(
      `최고 속도 (+${target.burnerSpeed - base.burnerSpeed} m/s)`,
      (target.burnerSpeed - base.burnerSpeed) * 16,
    );
  }
  if (target.cruiseSpeed > base.cruiseSpeed) {
    pushItem(
      `순항 속도 (+${target.cruiseSpeed - base.cruiseSpeed} m/s)`,
      (target.cruiseSpeed - base.cruiseSpeed) * 12,
    );
  }
  const accelDiff = Number((target.accelRate - base.accelRate).toFixed(2));
  if (accelDiff > 0) {
    pushItem(`추력 가속 (+${accelDiff.toFixed(2)}x)`, accelDiff * 3400);
  }
  const climbDiff = Number((target.climbRate - base.climbRate).toFixed(2));
  if (climbDiff > 0) {
    pushItem(`상승 성능 (+${climbDiff.toFixed(2)}x)`, climbDiff * 3000);
  }

  // 3. Agility & G-Limits
  const posGDiff = Number((target.maxPosG - base.maxPosG).toFixed(1));
  if (posGDiff > 0) {
    pushItem(`허용 G-한계 (+${posGDiff.toFixed(1)}G)`, posGDiff * 950);
  }
  const angDiff =
    Math.max(0, target.pitchRate - base.pitchRate) +
    Math.max(0, target.rollRate - base.rollRate) +
    Math.max(0, target.yawRate - base.yawRate);
  if (angDiff > 0.05) {
    pushItem(`기동 선회율 강화`, angDiff * 1350);
  }

  // 4. Radar & Stealth RCS
  if (target.radarRange > base.radarRange) {
    const kmDiff = Math.round((target.radarRange - base.radarRange) / 1000);
    if (kmDiff > 0) {
      pushItem(`레이더 출력 (+${kmDiff} km)`, kmDiff * 42);
    }
  }
  const rcsReduction = Number((base.rcs - target.rcs).toFixed(2));
  if (rcsReduction > 0.02) {
    pushItem(`스텔스 RAM 코팅 (-${rcsReduction.toFixed(2)} m²)`, rcsReduction * 6800);
  }

  // 5. Fuel Expansion
  if (target.maxFuelKg > base.maxFuelKg) {
    const kgDiff = target.maxFuelKg - base.maxFuelKg;
    pushItem(`연료 탱크 증설 (+${kgDiff.toLocaleString()} kg)`, Math.min(8500, kgDiff * 0.35));
  }

  // 6. Weapons & Ordnance
  if (!unlocked.has(target.cannonWeapon)) {
    pushItem(`기관포 교체 (${target.cannonWeapon})`, 1800);
  }
  if (target.cannonRounds > base.cannonRounds) {
    pushItem(
      `기관포 탄창 (+${target.cannonRounds - base.cannonRounds}발)`,
      (target.cannonRounds - base.cannonRounds) * 2.5,
    );
  }

  if (!unlocked.has(target.irMissileKind)) {
    pushItem(`열추적 미사일 기종 (${target.irMissileKind})`, 1200);
  }
  if (target.maxIrMissiles > base.maxIrMissiles) {
    pushItem(
      `IR 미사일 파일런 (+${target.maxIrMissiles - base.maxIrMissiles}발)`,
      (target.maxIrMissiles - base.maxIrMissiles) * 850,
    );
  }

  if (target.radarMissileKind && !unlocked.has(`RDR:${target.radarMissileKind}`)) {
    pushItem(`BVR 레이더 미사일 (${target.radarMissileKind})`, 2400);
  }
  if (target.maxRadarMissiles > base.maxRadarMissiles) {
    pushItem(
      `BVR 미사일 탑재 (+${target.maxRadarMissiles - base.maxRadarMissiles}발)`,
      (target.maxRadarMissiles - base.maxRadarMissiles) * 1150,
    );
  }

  if (target.bombKind && !unlocked.has(`BMB:${target.bombKind}`)) {
    pushItem(`공대지/순항 무장 (${target.bombKind})`, 2200);
  }
  if (target.maxBombs > base.maxBombs) {
    pushItem(
      `공대지 폭장량 (+${target.maxBombs - base.maxBombs}발)`,
      (target.maxBombs - base.maxBombs) * 650,
    );
  }

  const cmDiff =
    Math.max(0, target.maxFlares - base.maxFlares) + Math.max(0, target.maxChaff - base.maxChaff);
  if (cmDiff > 0) {
    pushItem(`기만체 증설 (+${cmDiff}발)`, cmDiff * 35);
  }

  const totalCost = items.reduce((acc, item) => acc + item.cost, 0);
  return { totalCost, items };
}

export function purchaseAndSaveMod(target: AircraftModConfig): ModPurchaseResult {
  const { totalCost } = calculateModUpgradeCost(target.unitType, target);
  const currentCredits = getPilotCredits();

  if (totalCost > currentCredits) {
    return {
      ok: false,
      cost: totalCost,
      remainingCredits: currentCredits,
      reason: `전투 자금이 부족합니다. 필요: ${totalCost.toLocaleString()} CR / 보유: ${currentCredits.toLocaleString()} CR`,
    };
  }

  const remainingCredits = setPilotCredits(currentCredits - totalCost);
  const prev = getPaidAircraftState(target.unitType);
  const prevBase = prev.baseline;
  const unlocked = new Set(prev.unlockedWeapons);
  unlocked.add(target.cannonWeapon);
  unlocked.add(target.irMissileKind);
  if (target.radarMissileKind) unlocked.add(`RDR:${target.radarMissileKind}`);
  if (target.bombKind) unlocked.add(`BMB:${target.bombKind}`);

  const nextBaseline: AircraftModConfig = {
    ...prevBase,
    maxHp: Math.max(prevBase.maxHp, target.maxHp),
    cruiseSpeed: Math.max(prevBase.cruiseSpeed, target.cruiseSpeed),
    burnerSpeed: Math.max(prevBase.burnerSpeed, target.burnerSpeed),
    minSpeed: Math.min(prevBase.minSpeed, target.minSpeed),
    maxSpeed: Math.max(prevBase.maxSpeed, target.maxSpeed),
    accelRate: Math.max(prevBase.accelRate, target.accelRate),
    climbRate: Math.max(prevBase.climbRate, target.climbRate),
    maxPosG: Math.max(prevBase.maxPosG, target.maxPosG),
    maxNegG: Math.min(prevBase.maxNegG, target.maxNegG),
    pitchRate: Math.max(prevBase.pitchRate, target.pitchRate),
    rollRate: Math.max(prevBase.rollRate, target.rollRate),
    yawRate: Math.max(prevBase.yawRate, target.yawRate),
    maxFuelKg: Math.max(prevBase.maxFuelKg, target.maxFuelKg),
    milFuelBurnPerSec: prevBase.milFuelBurnPerSec,
    abFuelBurnPerSec: prevBase.abFuelBurnPerSec,
    radarRange: Math.max(prevBase.radarRange, target.radarRange),
    radarFovCos: Math.min(prevBase.radarFovCos, target.radarFovCos),
    rcs: Math.min(prevBase.rcs, target.rcs),
    cannonWeapon: target.cannonWeapon,
    cannonRounds: Math.max(prevBase.cannonRounds, target.cannonRounds),
    irMissileKind: target.irMissileKind,
    maxIrMissiles: Math.max(prevBase.maxIrMissiles, target.maxIrMissiles),
    radarMissileKind: target.radarMissileKind ?? prevBase.radarMissileKind,
    maxRadarMissiles: Math.max(prevBase.maxRadarMissiles, target.maxRadarMissiles),
    bombKind: target.bombKind ?? prevBase.bombKind,
    maxBombs: Math.max(prevBase.maxBombs, target.maxBombs),
    maxFlares: Math.max(prevBase.maxFlares, target.maxFlares),
    maxChaff: Math.max(prevBase.maxChaff, target.maxChaff),
  };

  savePaidAircraftState(target.unitType, {
    baseline: nextBaseline,
    unlockedWeapons: Array.from(unlocked),
  });

  saveCustomMod({ ...target, isCustom: true });

  return {
    ok: true,
    cost: totalCost,
    remainingCredits,
  };
}
