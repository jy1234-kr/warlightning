import React, { useState } from 'react';
import {
  ALL_BOMB_LIST,
  ALL_CANNON_LIST,
  ALL_MISSILE_LIST,
  getBombStats,
  getCannonStats,
  getMissileStats,
} from '../shared/weaponStats';
import type {
  BombKind,
  CannonWeaponName,
  MissileKind,
} from '../shared/protocol';
import type { AircraftModConfig } from '../shared/aircraftMods';
import { Crosshair, Flame, Shield, Radar } from 'lucide-react';

interface EquippedSummaryProps {
  modConfig: AircraftModConfig;
}

export const EquippedWeaponDamageSummary: React.FC<EquippedSummaryProps> = ({ modConfig }) => {
  const cannon = getCannonStats(modConfig.cannonWeapon);
  const irMissile = getMissileStats(modConfig.irMissileKind);
  const radarMissile = modConfig.radarMissileKind ? getMissileStats(modConfig.radarMissileKind) : null;
  const bomb = modConfig.bombKind ? getBombStats(modConfig.bombKind) : null;

  const cannonDps = Math.round((cannon.playerDamage * cannon.rpm) / 60);

  return (
    <div className="bg-[#081523] border border-cyan-500/40 rounded-lg p-3 space-y-2.5">
      <div className="flex items-center justify-between border-b border-cyan-900/40 pb-1.5">
        <span className="text-cyan-300 font-black text-xs tracking-wide">
          현재 장착 무장 화력 요약 (실전 데미지 기준)
        </span>
        <span className="text-[10px] text-slate-400">전투기 기준HP 100~460</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] tabular-nums">
        {/* Cannon / AA Gun */}
        <div className="bg-slate-950/70 border border-slate-800 rounded p-2">
          <div className="flex items-center justify-between mb-1">
            <span className="text-sky-300 font-bold truncate">{cannon.labelKo}</span>
            <span className="text-[9.5px] px-1 py-0.5 rounded bg-slate-800 text-slate-300">
              {cannon.category === 'AA' ? '대공포' : cannon.category === 'DUAL' ? '다목적' : '항공포'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1 text-[10px]">
            <div>
              <span className="text-slate-500 block">대공</span>
              <span className="text-amber-300 font-bold">{cannon.playerDamage}</span>
            </div>
            <div>
              <span className="text-slate-500 block">대지갑</span>
              <span className="text-emerald-300 font-bold">{cannon.vehicleDamage}</span>
            </div>
            <div>
              <span className="text-slate-500 block">대시설</span>
              <span className="text-rose-300 font-bold">{cannon.facilityDamage}</span>
            </div>
          </div>
          <div className="mt-1 text-[9.5px] text-slate-400">
            탄속 {cannon.muzzleVelocity} m/s · {cannon.rpm.toLocaleString()} RPM · 이론DPS {cannonDps}
            {cannon.blastRadius > 0 ? ` · 폭발 ${cannon.blastRadius}m` : ''}
          </div>
        </div>

        {/* IR / SHORAD SAM */}
        <div className="bg-slate-950/70 border border-slate-800 rounded p-2">
          <div className="flex items-center justify-between mb-1">
            <span className="text-amber-300 font-bold truncate">{irMissile.labelKo}</span>
            <span className="text-[9.5px] text-slate-300 font-bold">×{modConfig.maxIrMissiles}</span>
          </div>
          <div className="grid grid-cols-3 gap-1 text-[10px]">
            <div>
              <span className="text-slate-500 block">데미지</span>
              <span className="text-rose-300 font-bold">{irMissile.damage}</span>
            </div>
            <div>
              <span className="text-slate-500 block">최고속도</span>
              <span className="text-cyan-300 font-bold">{irMissile.maxSpeed}</span>
            </div>
            <div>
              <span className="text-slate-500 block">선회율</span>
              <span className="text-emerald-300 font-bold">{irMissile.maxTurnRate.toFixed(1)}</span>
            </div>
          </div>
          <div className="mt-1 text-[9.5px] text-slate-400">
            사거리 {irMissile.rangeKmLabel} · 근접신관 {irMissile.splashRadius}m · 체공 {irMissile.maxTtl}s
          </div>
        </div>

        {/* Radar BVR */}
        <div className="bg-slate-950/70 border border-slate-800 rounded p-2">
          <div className="flex items-center justify-between mb-1">
            <span className="text-cyan-300 font-bold truncate">
              {radarMissile ? radarMissile.labelKo : '레이더 미사일 미장착'}
            </span>
            <span className="text-[9.5px] text-slate-300 font-bold">
              {radarMissile ? `×${modConfig.maxRadarMissiles}` : '—'}
            </span>
          </div>
          {radarMissile ? (
            <>
              <div className="grid grid-cols-3 gap-1 text-[10px]">
                <div>
                  <span className="text-slate-500 block">데미지</span>
                  <span className="text-rose-300 font-bold">{radarMissile.damage}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">최고속도</span>
                  <span className="text-cyan-300 font-bold">{radarMissile.maxSpeed}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">선회율</span>
                  <span className="text-emerald-300 font-bold">{radarMissile.maxTurnRate.toFixed(1)}</span>
                </div>
              </div>
              <div className="mt-1 text-[9.5px] text-slate-400">
                사거리 {radarMissile.rangeKmLabel} · 근접신관 {radarMissile.splashRadius}m · 체공 {radarMissile.maxTtl}s
              </div>
            </>
          ) : (
            <div className="text-[10px] text-slate-500 py-2">하단에서 BVR 또는 장거리 SAM을 선택하세요.</div>
          )}
        </div>

        {/* Air-to-Ground */}
        <div className="bg-slate-950/70 border border-slate-800 rounded p-2">
          <div className="flex items-center justify-between mb-1">
            <span className="text-emerald-300 font-bold truncate">
              {bomb ? bomb.labelKo : '공대지 무장 미장착'}
            </span>
            <span className="text-[9.5px] text-slate-300 font-bold">
              {bomb ? `×${modConfig.maxBombs}` : '—'}
            </span>
          </div>
          {bomb ? (
            <>
              <div className="grid grid-cols-3 gap-1 text-[10px]">
                <div>
                  <span className="text-slate-500 block">대시설</span>
                  <span className="text-rose-300 font-bold">{bomb.facilityDamage}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">대지갑</span>
                  <span className="text-emerald-300 font-bold">{bomb.vehicleDamage}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">폭발반경</span>
                  <span className="text-amber-300 font-bold">{bomb.blastRadius}m</span>
                </div>
              </div>
              <div className="mt-1 text-[9.5px] text-slate-400">
                {bomb.standoff ? `자체추진 ${bomb.cruiseSpeed} m/s` : '자유낙하/유도'} · 대공폭압 {bomb.airDamage}
              </div>
            </>
          ) : (
            <div className="text-[10px] text-slate-500 py-2">하단에서 폭탄·ATGM·순항미사일을 선택하세요.</div>
          )}
        </div>
      </div>
    </div>
  );
};

interface CatalogProps {
  selectedCannon?: CannonWeaponName;
  selectedIr?: MissileKind;
  selectedRadar?: MissileKind | null;
  selectedBomb?: BombKind | null;
}

export const WeaponStatsCatalogPanel: React.FC<CatalogProps> = ({
  selectedCannon,
  selectedIr,
  selectedRadar,
  selectedBomb,
}) => {
  const [cat, setCat] = useState<'CANNON' | 'AA' | 'AAM' | 'AG'>('AAM');

  const airCannons = ALL_CANNON_LIST.filter((c) => c.category !== 'AA');
  const aaGuns = ALL_CANNON_LIST.filter((c) => c.category === 'AA' || c.category === 'DUAL');
  const aamMissiles = ALL_MISSILE_LIST.filter((m) => m.category === 'IR' || m.category === 'BVR');
  const samMissiles = ALL_MISSILE_LIST.filter((m) => m.category === 'SAM_SHORAD' || m.category === 'SAM_LONG');

  const Bar = ({ val, max, color }: { val: number; max: number; color: string }) => (
    <div className="h-1.5 w-full bg-slate-900 rounded overflow-hidden">
      <div
        className={`h-full ${color}`}
        style={{ width: `${Math.min(100, Math.round((val / Math.max(1, max)) * 100))}%` }}
      />
    </div>
  );

  return (
    <div className="space-y-3">
      {/* Sub-category filter */}
      <div className="grid grid-cols-4 gap-1.5 text-[10.5px] font-bold">
        <button
          type="button"
          onClick={() => setCat('CANNON')}
          className={`py-1.5 rounded border flex items-center justify-center gap-1 transition-colors cursor-pointer ${
            cat === 'CANNON'
              ? 'bg-sky-500/20 border-sky-400 text-sky-200'
              : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Crosshair className="w-3 h-3" />
          <span>항공포</span>
        </button>
        <button
          type="button"
          onClick={() => setCat('AAM')}
          className={`py-1.5 rounded border flex items-center justify-center gap-1 transition-colors cursor-pointer ${
            cat === 'AAM'
              ? 'bg-amber-500/20 border-amber-400 text-amber-200'
              : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Flame className="w-3 h-3" />
          <span>공대공</span>
        </button>
        <button
          type="button"
          onClick={() => setCat('AA')}
          className={`py-1.5 rounded border flex items-center justify-center gap-1 transition-colors cursor-pointer ${
            cat === 'AA'
              ? 'bg-rose-500/20 border-rose-400 text-rose-200'
              : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Radar className="w-3 h-3" />
          <span>지대공</span>
        </button>
        <button
          type="button"
          onClick={() => setCat('AG')}
          className={`py-1.5 rounded border flex items-center justify-center gap-1 transition-colors cursor-pointer ${
            cat === 'AG'
              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
              : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Shield className="w-3 h-3" />
          <span>공대지</span>
        </button>
      </div>

      {cat === 'CANNON' && (
        <div className="space-y-2">
          <div className="text-[11px] font-bold text-sky-300">
            항공 기관포 / 건쉽 화포 비교표 ({airCannons.length}종)
          </div>
          {airCannons.map((c) => {
            const isEq = c.id === selectedCannon;
            return (
              <div
                key={c.id}
                className={`p-2 rounded border text-[10.5px] tabular-nums ${
                  isEq ? 'bg-sky-950/50 border-sky-400/70' : 'bg-[#0c1826] border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-bold text-slate-100">
                    {c.labelKo} {isEq && <span className="text-sky-300 text-[9px]">[장착중]</span>}
                  </span>
                  <span className="text-slate-400 text-[9.5px]">{c.caliberLabel}</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[9.5px] mb-1">
                  <div>
                    <div className="flex justify-between text-amber-300">
                      <span>대공</span>
                      <span>{c.playerDamage}</span>
                    </div>
                    <Bar val={c.playerDamage} max={90} color="bg-amber-400" />
                  </div>
                  <div>
                    <div className="flex justify-between text-emerald-300">
                      <span>대지갑</span>
                      <span>{c.vehicleDamage}</span>
                    </div>
                    <Bar val={c.vehicleDamage} max={140} color="bg-emerald-400" />
                  </div>
                  <div>
                    <div className="flex justify-between text-rose-300">
                      <span>대시설</span>
                      <span>{c.facilityDamage}</span>
                    </div>
                    <Bar val={c.facilityDamage} max={110} color="bg-rose-400" />
                  </div>
                </div>
                <div className="text-[9.5px] text-slate-400">
                  탄속 {c.muzzleVelocity} m/s · {c.rpm.toLocaleString()} RPM · 히트반경 {c.hitRadius}m · {c.descKo}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {cat === 'AAM' && (
        <div className="space-y-2">
          <div className="text-[11px] font-bold text-amber-300">
            공대공 미사일 (IR 열추적 · BVR 레이더) 비교표 ({aamMissiles.length}종)
          </div>
          {aamMissiles.map((m) => {
            const isEq = m.id === selectedIr || m.id === selectedRadar;
            return (
              <div
                key={m.id}
                className={`p-2 rounded border text-[10.5px] tabular-nums ${
                  isEq ? 'bg-amber-950/40 border-amber-400/70' : 'bg-[#0c1826] border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-bold text-slate-100">
                    {m.labelKo} {isEq && <span className="text-amber-300 text-[9px]">[장착중]</span>}
                  </span>
                  <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-slate-900 text-cyan-300 font-bold">
                    {m.category} · {m.rangeKmLabel}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[9.5px] mb-1">
                  <div>
                    <div className="flex justify-between text-rose-300">
                      <span>데미지</span>
                      <span>{m.damage}</span>
                    </div>
                    <Bar val={m.damage} max={105} color="bg-rose-400" />
                  </div>
                  <div>
                    <div className="flex justify-between text-cyan-300">
                      <span>속도 m/s</span>
                      <span>{m.maxSpeed}</span>
                    </div>
                    <Bar val={m.maxSpeed} max={820} color="bg-cyan-400" />
                  </div>
                  <div>
                    <div className="flex justify-between text-emerald-300">
                      <span>기동 rad/s</span>
                      <span>{m.maxTurnRate.toFixed(1)}</span>
                    </div>
                    <Bar val={m.maxTurnRate} max={5.5} color="bg-emerald-400" />
                  </div>
                </div>
                <div className="text-[9.5px] text-slate-400">
                  신관반경 {m.splashRadius}m · 부스트 {m.boostTime}s · 체공 {m.maxTtl}s · {m.descKo}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {cat === 'AA' && (
        <div className="space-y-3">
          <div className="space-y-2">
            <div className="text-[11px] font-bold text-rose-300">
              지대공 포 / CIWS / 중고사포 ({aaGuns.length}종)
            </div>
            {aaGuns.map((c) => {
              const isEq = c.id === selectedCannon;
              return (
                <div
                  key={c.id}
                  className={`p-2 rounded border text-[10.5px] tabular-nums ${
                    isEq ? 'bg-rose-950/40 border-rose-400/70' : 'bg-[#0c1826] border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-bold text-slate-100">
                      {c.labelKo} {isEq && <span className="text-rose-300 text-[9px]">[장착중]</span>}
                    </span>
                    <span className="text-[9.5px] text-slate-400">{c.caliberLabel}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[9.5px] mb-1">
                    <div>
                      <div className="flex justify-between text-amber-300">
                        <span>대공 데미지</span>
                        <span>{c.playerDamage}</span>
                      </div>
                      <Bar val={c.playerDamage} max={60} color="bg-amber-400" />
                    </div>
                    <div>
                      <div className="flex justify-between text-cyan-300">
                        <span>탄속 / 신관</span>
                        <span>
                          {c.muzzleVelocity} m/s · {c.hitRadius}m
                        </span>
                      </div>
                      <Bar val={c.muzzleVelocity} max={900} color="bg-cyan-400" />
                    </div>
                  </div>
                  <div className="text-[9.5px] text-slate-400">
                    연사 {c.rpm.toLocaleString()} RPM · 폭발반경 {c.blastRadius}m · {c.descKo}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-bold text-rose-300">
              지대공 미사일 (MANPADS · SHORAD · 장거리 SAM) ({samMissiles.length}종)
            </div>
            {samMissiles.map((m) => {
              const isEq = m.id === selectedIr || m.id === selectedRadar;
              return (
                <div
                  key={m.id}
                  className={`p-2 rounded border text-[10.5px] tabular-nums ${
                    isEq ? 'bg-rose-950/40 border-rose-400/70' : 'bg-[#0c1826] border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-bold text-slate-100">
                      {m.labelKo} {isEq && <span className="text-rose-300 text-[9px]">[장착중]</span>}
                    </span>
                    <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-slate-900 text-rose-300 font-bold">
                      {m.rangeKmLabel}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[9.5px] mb-1">
                    <div>
                      <div className="flex justify-between text-rose-300">
                        <span>데미지</span>
                        <span>{m.damage}</span>
                      </div>
                      <Bar val={m.damage} max={105} color="bg-rose-400" />
                    </div>
                    <div>
                      <div className="flex justify-between text-cyan-300">
                        <span>속도 m/s</span>
                        <span>{m.maxSpeed}</span>
                      </div>
                      <Bar val={m.maxSpeed} max={820} color="bg-cyan-400" />
                    </div>
                    <div>
                      <div className="flex justify-between text-emerald-300">
                        <span>신관 반경</span>
                        <span>{m.splashRadius}m</span>
                      </div>
                      <Bar val={m.splashRadius} max={40} color="bg-emerald-400" />
                    </div>
                  </div>
                  <div className="text-[9.5px] text-slate-400">{m.descKo}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {cat === 'AG' && (
        <div className="space-y-2">
          <div className="text-[11px] font-bold text-emerald-300">
            공대지 폭탄 · ATGM · 로켓 · 순항/대함미사일 비교표 ({ALL_BOMB_LIST.length}종)
          </div>
          {ALL_BOMB_LIST.map((b) => {
            const isEq = b.id === selectedBomb;
            return (
              <div
                key={b.id}
                className={`p-2 rounded border text-[10.5px] tabular-nums ${
                  isEq ? 'bg-emerald-950/40 border-emerald-400/70' : 'bg-[#0c1826] border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-bold text-slate-100">
                    {b.labelKo} {isEq && <span className="text-emerald-300 text-[9px]">[장착중]</span>}
                  </span>
                  <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-slate-900 text-emerald-300 font-bold">
                    {b.category}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[9.5px] mb-1">
                  <div>
                    <div className="flex justify-between text-rose-300">
                      <span>대시설</span>
                      <span>{b.facilityDamage}</span>
                    </div>
                    <Bar val={b.facilityDamage} max={900} color="bg-rose-400" />
                  </div>
                  <div>
                    <div className="flex justify-between text-emerald-300">
                      <span>대지갑</span>
                      <span>{b.vehicleDamage}</span>
                    </div>
                    <Bar val={b.vehicleDamage} max={500} color="bg-emerald-400" />
                  </div>
                  <div>
                    <div className="flex justify-between text-amber-300">
                      <span>폭발반경</span>
                      <span>{b.blastRadius}m</span>
                    </div>
                    <Bar val={b.blastRadius} max={200} color="bg-amber-400" />
                  </div>
                </div>
                <div className="text-[9.5px] text-slate-400">
                  {b.standoff ? `자체추진 ${b.cruiseSpeed} m/s` : '자유낙하/활공'} · 대공폭압 {b.airDamage} · 체공 {b.ttl}s ·{' '}
                  {b.descKo}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
