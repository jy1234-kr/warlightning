import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Map as MapIcon, X } from 'lucide-react';
import type { HudTelemetry } from '../game/engine';
import {
  ARENA_RADIUS,
  WATER_LEVEL,
  getAircraftFlightSpecs,
  getGameModeMeta,
  getMapRunways,
  getMapSpec,
  getUnitNameKo,
  terrainHeightAt,
  type MapId,
} from '../shared/protocol';

interface TacticalMapModalProps {
  hud: HudTelemetry;
  onClose: () => void;
}

const MAP_SIZE = 640;
const TERRAIN_SAMPLE_RES = 160;

function worldToCanvas(wx: number, wz: number, size: number): { x: number; y: number } {
  const nx = (wx + ARENA_RADIUS) / (ARENA_RADIUS * 2);
  const nz = (wz + ARENA_RADIUS) / (ARENA_RADIUS * 2);
  return { x: nx * size, y: nz * size };
}

function createTerrainBackdrop(mapId: MapId): HTMLCanvasElement {
  const offscreen = document.createElement('canvas');
  offscreen.width = TERRAIN_SAMPLE_RES;
  offscreen.height = TERRAIN_SAMPLE_RES;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return offscreen;

  const img = ctx.createImageData(TERRAIN_SAMPLE_RES, TERRAIN_SAMPLE_RES);
  const data = img.data;
  const spec = getMapSpec(mapId);

  for (let py = 0; py < TERRAIN_SAMPLE_RES; py++) {
    const wz = ((py + 0.5) / TERRAIN_SAMPLE_RES) * ARENA_RADIUS * 2 - ARENA_RADIUS;
    for (let px = 0; px < TERRAIN_SAMPLE_RES; px++) {
      const wx = ((px + 0.5) / TERRAIN_SAMPLE_RES) * ARENA_RADIUS * 2 - ARENA_RADIUS;
      const h = terrainHeightAt(wx, wz, mapId);
      const idx = (py * TERRAIN_SAMPLE_RES + px) * 4;

      if (spec.hasWater && h <= WATER_LEVEL) {
        const depth = Math.min(1, Math.abs(h - WATER_LEVEL) / 48);
        data[idx] = Math.round(12 - depth * 5);
        data[idx + 1] = Math.round(44 - depth * 18);
        data[idx + 2] = Math.round(82 - depth * 24);
        data[idx + 3] = 255;
      } else if (mapId === 'DESERT') {
        const t = Math.min(1, Math.max(0, (h + 20) / 360));
        data[idx] = Math.round(92 + t * 58);
        data[idx + 1] = Math.round(74 + t * 44);
        data[idx + 2] = Math.round(46 + t * 24);
        data[idx + 3] = 255;
      } else if (mapId === 'URBAN') {
        const t = Math.min(1, Math.max(0, h / 220));
        data[idx] = Math.round(36 + t * 38);
        data[idx + 1] = Math.round(42 + t * 40);
        data[idx + 2] = Math.round(48 + t * 42);
        data[idx + 3] = 255;
      } else if (h < 130) {
        const t = Math.max(0, h / 130);
        data[idx] = Math.round(24 + t * 20);
        data[idx + 1] = Math.round(56 + t * 22);
        data[idx + 2] = Math.round(40 + t * 14);
        data[idx + 3] = 255;
      } else if (h < 340) {
        const t = (h - 130) / 210;
        data[idx] = Math.round(44 + t * 34);
        data[idx + 1] = Math.round(78 - t * 6);
        data[idx + 2] = Math.round(54 + t * 14);
        data[idx + 3] = 255;
      } else {
        const t = Math.min(1, (h - 340) / 520);
        data[idx] = Math.round(78 + t * 84);
        data[idx + 1] = Math.round(72 + t * 88);
        data[idx + 2] = Math.round(68 + t * 96);
        data[idx + 3] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return offscreen;
}

function getForwardXzFromQuat(qx: number, qy: number, qz: number, qw: number): { fx: number; fz: number } {
  const x = qx;
  const y = qy;
  const z = qz;
  const w = qw;
  const fx = -(2 * (x * z + w * y));
  const fz = -(1 - 2 * (x * x + y * y));
  const len = Math.hypot(fx, fz) || 1;
  return { fx: fx / len, fz: fz / len };
}

export const TacticalMapModal: React.FC<TacticalMapModalProps> = ({ hud, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const terrainCanvas = useMemo(() => createTerrainBackdrop(hud.mapId), [hud.mapId]);
  const [cursorCoords, setCursorCoords] = useState<{ x: number; z: number; elev: number } | null>(null);

  const mapSpec = getMapSpec(hud.mapId);
  const mapRunways = useMemo(() => getMapRunways(hud.mapId), [hud.mapId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = MAP_SIZE;
    ctx.clearRect(0, 0, size, size);

    // 1. Topographic terrain backdrop
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(terrainCanvas, 0, 0, size, size);

    ctx.fillStyle = 'rgba(7, 13, 21, 0.25)';
    ctx.fillRect(0, 0, size, size);

    // 2. 10 km Tactical Grid
    ctx.strokeStyle = 'rgba(57, 255, 136, 0.14)';
    ctx.lineWidth = 1;
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';

    for (let m = -30000; m <= 30000; m += 10000) {
      const p = worldToCanvas(m, m, size);
      ctx.beginPath();
      ctx.moveTo(p.x, 0);
      ctx.lineTo(p.x, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, p.y);
      ctx.lineTo(size, p.y);
      ctx.stroke();

      if (m !== 0) {
        const kmLabel = `${m > 0 ? '+' : ''}${m / 1000}km`;
        ctx.fillText(kmLabel, p.x + 3, 12);
        ctx.fillText(kmLabel, 4, p.y - 3);
      }
    }

    // Operational boundary ring
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.42)';
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, (size / 2) * 0.96, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 3. Airspace Capture Sectors
    for (const sec of hud.sectors) {
      const sp = worldToCanvas(sec.x, sec.z, size);
      const rPx = (sec.radius / (ARENA_RADIUS * 2)) * size;
      const stroke =
        sec.owner === 'BLUE' ? '#38bdf8' : sec.owner === 'RED' ? '#f43f5e' : '#94a3b8';
      const fill =
        sec.owner === 'BLUE'
          ? 'rgba(56, 189, 248, 0.14)'
          : sec.owner === 'RED'
            ? 'rgba(244, 63, 94, 0.14)'
            : 'rgba(148, 163, 184, 0.08)';
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, rPx, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = 'bold 11px "JetBrains Mono", monospace';
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.fillText(`${sec.labelKo} (${sec.owner ?? '중립'})`, sp.x, sp.y + 4);
      ctx.textAlign = 'left';
    }

    // 4. Player radar coverage ring
    const playerMapPos = worldToCanvas(hud.playerPos.x, hud.playerPos.z, size);
    const radarRange =
      getAircraftFlightSpecs(hud.unitType).radarRange * (hud.awacsLinked ? 1.25 : 1.0);
    const radarRadiusPx = (radarRange / (ARENA_RADIUS * 2)) * size;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.05)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(playerMapPos.x, playerMapPos.y, radarRadiusPx, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 5. Runways & Carriers
    for (const rw of mapRunways) {
      const status = hud.runways.find((r) => r.id === rw.id);
      const destroyed = status ? status.hp <= 0 || status.destructionPct >= 100 : false;
      const pct = status?.destructionPct ?? 0;
      const rp = worldToCanvas(rw.x, rw.z, size);
      const rwW = rw.isCarrier ? 10 : 8;
      const rwH = rw.isCarrier ? 16 : rw.isMain ? 24 : 20;
      const teamColor = rw.team === 'BLUE' ? '#38bdf8' : '#fb7185';

      ctx.save();
      ctx.translate(rp.x, rp.y);
      ctx.fillStyle = destroyed ? 'rgba(127, 29, 29, 0.9)' : 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = destroyed ? '#f43f5e' : teamColor;
      ctx.lineWidth = 1.5;
      ctx.fillRect(-rwW / 2, -rwH / 2, rwW, rwH);
      ctx.strokeRect(-rwW / 2, -rwH / 2, rwW, rwH);

      if (destroyed) {
        ctx.strokeStyle = '#ff4d4f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-7, -7);
        ctx.lineTo(7, 7);
        ctx.moveTo(7, -7);
        ctx.lineTo(-7, 7);
        ctx.stroke();
      }
      ctx.restore();

      ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = destroyed ? '#fda4af' : teamColor;
      ctx.fillText(
        `${rw.labelKo}${destroyed ? ' [파괴]' : pct > 0 ? ` (${100 - pct}%)` : ''}`,
        rp.x + 9,
        rp.y + 3,
      );
    }

    // 6. Strategic Facilities (Command, Radar, Fuel, Hangar, Tower, AA Site, Fleet)
    for (const fac of hud.facilities) {
      if (fac.kind === 'RUNWAY') continue;
      const fp = worldToCanvas(fac.x, fac.z, size);
      const destroyed = fac.destroyed;
      const teamColor = fac.team === 'BLUE' ? '#38bdf8' : '#fbbf24';

      ctx.save();
      ctx.translate(fp.x, fp.y);
      ctx.fillStyle = destroyed ? 'rgba(69,10,10,0.85)' : 'rgba(15,23,42,0.92)';
      ctx.strokeStyle = destroyed ? '#ef4444' : teamColor;
      ctx.lineWidth = 1.4;

      if (fac.kind === 'COMMAND' || fac.kind === 'AIRBASE') {
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.lineTo(7, 0);
        ctx.lineTo(0, 7);
        ctx.lineTo(-7, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (fac.kind === 'CARRIER' || fac.kind === 'FLEET') {
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(4, 5);
        ctx.lineTo(-4, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillRect(-4, -4, 8, 8);
        ctx.strokeRect(-4, -4, 8, 8);
      }
      ctx.restore();

      if (fac.kind === 'COMMAND' || fac.kind === 'CARRIER' || fac.kind === 'FLEET' || fac.kind === 'RADAR') {
        const hpPct = Math.max(0, Math.round((fac.hp / Math.max(1, fac.maxHp)) * 100));
        ctx.font = '9px "JetBrains Mono", monospace';
        ctx.fillStyle = destroyed ? '#fda4af' : teamColor;
        ctx.fillText(
          `${fac.labelKo} ${destroyed ? '파괴' : `${hpPct}%`}`,
          fp.x + 8,
          fp.y + 11,
        );
      }
    }

    // 7. Ground Forces (TANK, APC, SPAAG)
    for (const v of hud.vehicles) {
      if (!v.alive) continue;
      const vp = worldToCanvas(v.pos.x, v.pos.z, size);
      const isFriendly = v.team === hud.team;
      const kind = v.unitKind || 'SPAAG';
      ctx.save();
      ctx.translate(vp.x, vp.y);
      ctx.rotate(-v.heading);
      ctx.fillStyle = isFriendly ? '#38bdf8' : kind === 'TANK' ? '#f97316' : kind === 'APC' ? '#eab308' : '#fb923c';
      ctx.strokeStyle = '#09111a';
      ctx.lineWidth = 1;
      if (kind === 'TANK') {
        ctx.fillRect(-4.5, -3.5, 9, 7);
        ctx.strokeRect(-4.5, -3.5, 9, 7);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -7);
        ctx.strokeStyle = isFriendly ? '#bae6fd' : '#fed7aa';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else if (kind === 'APC') {
        ctx.beginPath();
        ctx.moveTo(0, -4.5);
        ctx.lineTo(4, 0);
        ctx.lineTo(0, 4.5);
        ctx.lineTo(-4, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillRect(-3.5, -3.5, 7, 7);
        ctx.strokeRect(-3.5, -3.5, 7, 7);
      }
      ctx.restore();
    }

    // 8. Active Missiles
    for (const m of hud.missilesList) {
      const mp = worldToCanvas(m.pos.x, m.pos.z, size);
      ctx.fillStyle = m.team === hud.team ? '#7dd3fc' : '#fbbf24';
      ctx.beginPath();
      ctx.arc(mp.x, mp.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 9. Aircraft & Support Bubbles (AWACS 15km & KC-135 Tanker aura)
    const friendlies = hud.players.filter((p) => p.alive && p.team === hud.team);
    for (const p of hud.players) {
      if (!p.alive || p.id === hud.playerId) continue;
      const isEnemy = p.team !== hud.team;

      if (isEnemy && p.stealthLowAlt && !hud.awacsLinked) {
        const spottedClose =
          Math.hypot(p.pos.x - hud.playerPos.x, p.pos.z - hud.playerPos.z) < 950 ||
          friendlies.some((f) => Math.hypot(p.pos.x - f.pos.x, p.pos.z - f.pos.z) < 950);
        if (!spottedClose) continue;
      }

      if (isEnemy && !hud.awacsLinked) {
        const inPlayerRadar =
          Math.hypot(p.pos.x - hud.playerPos.x, p.pos.z - hud.playerPos.z) <= radarRange * 1.15;
        const inFriendlyRadar = friendlies.some(
          (f) =>
            Math.hypot(p.pos.x - f.pos.x, p.pos.z - f.pos.z) <=
            getAircraftFlightSpecs(f.unitType).radarRange * 0.9,
        );
        if (!inPlayerRadar && !inFriendlyRadar && p.unitType !== 'B52' && p.unitType !== 'E3') continue;
      }

      const pp = worldToCanvas(p.pos.x, p.pos.z, size);

      if (!isEnemy && !p.onGround && p.unitType === 'E3') {
        const awacsPx = (15000 / (ARENA_RADIUS * 2)) * size;
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(pp.x, pp.y, awacsPx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (!isEnemy && !p.onGround && p.unitType === 'KC135') {
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.7)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(pp.x, pp.y, 12, 0, Math.PI * 2);
        ctx.stroke();
      }

      const fwd =
        p.unitType === 'AA_VEHICLE'
          ? { fx: Math.sin(p.heading), fz: Math.cos(p.heading) }
          : getForwardXzFromQuat(p.quat.x, p.quat.y, p.quat.z, p.quat.w);
      const angle = Math.atan2(fwd.fx, -fwd.fz);
      const color = isEnemy ? '#f43f5e' : '#38bdf8';

      ctx.save();
      ctx.translate(pp.x, pp.y);
      ctx.rotate(angle);
      ctx.fillStyle = color;
      ctx.strokeStyle = '#09111a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(5, 5);
      ctx.lineTo(0, 2.5);
      ctx.lineTo(-5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.font = '9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = isEnemy ? '#fecdd3' : '#bae6fd';
      ctx.fillText(`${p.callsign} ${Math.round(p.pos.y)}m`, pp.x + 7, pp.y - 4);
    }

    // 10. Local Player Marker
    if (hud.alive) {
      const hdgRad = (hud.headingDeg * Math.PI) / 180;
      ctx.save();
      ctx.translate(playerMapPos.x, playerMapPos.y);
      ctx.rotate(hdgRad);
      ctx.fillStyle = '#39ff88';
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(6.5, 6);
      ctx.lineTo(0, 3);
      ctx.lineTo(-6.5, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(57, 255, 136, 0.72)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(0, -34);
      ctx.stroke();
      ctx.restore();

      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.fillStyle = '#39ff88';
      ctx.fillText(`${hud.callsign} (${hud.altitudeMeters}m)`, playerMapPos.x + 10, playerMapPos.y + 4);
    }

    // 11. Scale bar (5 km)
    const scalePx = (5000 / (ARENA_RADIUS * 2)) * size;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(16, size - 18);
    ctx.lineTo(16 + scalePx, size - 18);
    ctx.moveTo(16, size - 22);
    ctx.lineTo(16, size - 14);
    ctx.moveTo(16 + scalePx, size - 22);
    ctx.lineTo(16 + scalePx, size - 14);
    ctx.stroke();
    ctx.font = 'bold 10px "JetBrains Mono", monospace';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('5 KM', 16 + scalePx + 6, size - 14);
  }, [hud, terrainCanvas, mapRunways]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const nz = (e.clientY - rect.top) / rect.height;
    const wx = Math.round(nx * ARENA_RADIUS * 2 - ARENA_RADIUS);
    const wz = Math.round(nz * ARENA_RADIUS * 2 - ARENA_RADIUS);
    const elev = Math.round(terrainHeightAt(wx, wz, hud.mapId));
    setCursorCoords({ x: wx, z: wz, elev });
  };

  const keyFacilities = hud.facilities.filter(
    (f) => f.kind === 'COMMAND' || f.kind === 'CARRIER' || f.kind === 'RADAR' || f.kind === 'FUEL_DEPOT' || f.kind === 'TOWER',
  );

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#09111a]/88 p-2 sm:p-4 safe-area-p pointer-events-auto">
      <div className="w-full max-w-5xl bg-[#0d1722] border border-slate-700 rounded p-2.5 sm:p-4 font-mono-hud text-slate-200 flex flex-col gap-2.5 sm:gap-3 max-h-[94dvh] overflow-y-auto scroll-touch">
        <div className="flex items-center justify-between border-b border-slate-700/80 pb-2.5">
          <div className="flex items-center gap-2">
            <MapIcon className="w-4 h-4 text-[#39ff88]" />
            <span className="font-bold text-sm tracking-wider text-slate-100">
              전구 전술 지도 · {mapSpec.nameKo} · {getGameModeMeta(hud.gameMode).shortKo} ({hud.roomId})
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="text-slate-400">
              내 기체: <span className="text-[#39ff88] font-bold">{getUnitNameKo(hud.unitType)}</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 cursor-pointer whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span>닫기 [M]</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          <div className="md:col-span-8 flex flex-col gap-1.5">
            <canvas
              ref={canvasRef}
              width={MAP_SIZE}
              height={MAP_SIZE}
              onMouseMove={handleMouseMove}
              onMouseLeave={() => setCursorCoords(null)}
              className="w-full max-w-[640px] aspect-square rounded border border-slate-700 bg-[#09111a] cursor-crosshair"
            />
            <div className="flex items-center justify-between text-[10.5px] text-slate-400 tabular-nums">
              <span>
                {cursorCoords
                  ? `커서 좌표: X ${cursorCoords.x}m / Z ${cursorCoords.z}m · 지형 고도 ${cursorCoords.elev}m`
                  : '지도 위 커서를 움직여 좌표 및 지형 고도 확인'}
              </span>
              <span>내 위치: X {Math.round(hud.playerPos.x)}m / Z {Math.round(hud.playerPos.z)}m</span>
            </div>
          </div>

          <div className="md:col-span-4 flex flex-col gap-2.5 text-xs tabular-nums">
            <div className="bg-slate-900/80 border border-slate-800 rounded p-2.5 flex flex-col gap-1.5">
              <div className="text-[11px] font-bold text-slate-300 border-b border-slate-800 pb-1">
                전쟁 진행도 ({hud.warStatus.blueWarPoints} vs {hud.warStatus.redWarPoints})
              </div>
              <div className="h-2 bg-rose-900/60 rounded overflow-hidden">
                <div
                  className="h-full bg-sky-400"
                  style={{
                    width: `${Math.round(((hud.warStatus.warProgress + 100) / 200) * 100)}%`,
                  }}
                />
              </div>
              {hud.sectors.length > 0 && (
                <div className="grid grid-cols-3 gap-1 pt-1">
                  {hud.sectors.map((s) => (
                    <div
                      key={s.id}
                      className={`text-center py-1 rounded border text-[10px] ${
                        s.owner === 'BLUE'
                          ? 'bg-sky-950/70 border-sky-500 text-sky-200'
                          : s.owner === 'RED'
                            ? 'bg-rose-950/70 border-rose-500 text-rose-200'
                            : 'bg-slate-950 border-slate-700 text-slate-400'
                      }`}
                    >
                      {s.label} ({s.owner ?? '중립'})
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-slate-900/80 border border-slate-800 rounded p-2.5 flex flex-col gap-1.5">
              <div className="text-[11px] font-bold text-slate-300 border-b border-slate-800 pb-1">
                활주로 · 항공모함 가동 상태
              </div>
              {mapRunways.map((rw) => {
                const st = hud.runways.find((r) => r.id === rw.id);
                const pct = st?.destructionPct ?? 0;
                const destroyed = st ? st.hp <= 0 || pct >= 100 : false;
                return (
                  <div key={rw.id} className="flex flex-col gap-0.5">
                    <div className="flex items-center justify-between text-[10.5px]">
                      <span className={rw.team === 'BLUE' ? 'text-sky-300' : 'text-rose-300'}>
                        {rw.labelKo}
                      </span>
                      <span className={destroyed ? 'text-rose-400 font-bold' : 'text-emerald-300'}>
                        {destroyed ? '이륙 불가' : `내구 ${100 - pct}%`}
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-800 rounded overflow-hidden">
                      <div
                        className={destroyed ? 'h-full bg-rose-500' : pct >= 40 ? 'h-full bg-amber-400' : 'h-full bg-emerald-400'}
                        style={{ width: `${Math.max(0, 100 - pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {keyFacilities.length > 0 && (
              <div className="bg-slate-900/80 border border-slate-800 rounded p-2.5 flex flex-col gap-1 max-h-40 overflow-y-auto">
                <div className="text-[11px] font-bold text-amber-300 border-b border-slate-800 pb-1">
                  전략 시설 현황
                </div>
                {keyFacilities.map((f) => {
                  const pct = Math.max(0, Math.round((f.hp / Math.max(1, f.maxHp)) * 100));
                  return (
                    <div key={f.id} className="flex justify-between text-[10.5px]">
                      <span className={f.team === 'BLUE' ? 'text-sky-300' : 'text-rose-300'}>
                        {f.labelKo}
                      </span>
                      <span className={f.destroyed ? 'text-rose-400 font-bold' : 'text-slate-300'}>
                        {f.destroyed ? '파괴됨' : `${pct}%`}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="bg-slate-900/80 border border-slate-800 rounded p-2.5 flex flex-col gap-1 text-[10.5px]">
              <div className="font-bold text-slate-300 border-b border-slate-800 pb-1">전장 환경 · 전자전 · 편대</div>
              <div className="flex justify-between">
                <span className="text-slate-400">기상 / 시간대</span>
                <span className="text-cyan-300 font-bold">
                  {hud.weather === 'STORM' ? '폭풍' : hud.weather === 'OVERCAST' ? '흐림' : '맑음'} ·{' '}
                  {hud.timeOfDay === 'NIGHT' ? '야간' : hud.timeOfDay === 'DAWN' ? '여명' : '주간'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">AI 난이도</span>
                <span className="text-amber-300 font-bold">
                  {hud.aiDifficulty === 'ACE' ? '에이스' : hud.aiDifficulty === 'RECRUIT' ? '신병' : '베테랑'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">전자전 / 레이더</span>
                <span className="text-emerald-300 font-bold">
                  {hud.ecmActive ? 'ECM 재밍' : 'ECM 대기'} · {hud.radarEmitting ? '방사 활성' : 'EMCON 침묵'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">아군 편대 ({hud.wingmanCount}기)</span>
                <span className="text-sky-300 font-bold">
                  {hud.wingmanOrder === 'ATTACK_TARGET'
                    ? '표적 공격'
                    : hud.wingmanOrder === 'GROUND_STRIKE'
                      ? '지상 타격'
                      : hud.wingmanOrder === 'COVER_ME'
                        ? '아군 엄호'
                        : hud.wingmanOrder === 'RTB'
                          ? '기지 귀환'
                          : '편대 추종'}
                </span>
              </div>
            </div>

            <div className="bg-slate-900/80 border border-slate-800 rounded p-2.5 flex flex-col gap-1 text-[10.5px]">
              <div className="font-bold text-slate-300 border-b border-slate-800 pb-1">전술 범례</div>
              <div className="flex items-center gap-2">
                <span className="inline-block w-2.5 h-2.5 bg-[#39ff88] rotate-45" />
                <span>내 기체 · 레이더 {(getAircraftFlightSpecs(hud.unitType).radarRange / 1000).toFixed(1)}km</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-block w-2.5 h-2.5 bg-sky-400 rotate-45" />
                <span>아군 편대 · E-3 조기경보 · KC-135 급유기</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-block w-2.5 h-2.5 bg-rose-500 rotate-45" />
                <span>적기 (65m 이하 저고도 은폐)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-block w-2.5 h-2.5 bg-orange-500" />
                <span>지상 기갑 · 전차(TANK) · 장갑차(APC) · 대공(SPAAG)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-block w-2.5 h-2.5 bg-amber-400 rotate-45" />
                <span>적 지휘소 · 항모 · 구축함 · 레이더</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
