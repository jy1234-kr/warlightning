import React, { useEffect, useRef } from 'react';
import type { HudTelemetry } from '../game/engine';
import { ARENA_RADIUS, getMapRunways } from '../shared/protocol';

interface MinimapProps {
  hud: HudTelemetry;
}

const SIZE = 160;

function mapCoord(wx: number, wz: number): { x: number; y: number } {
  const nx = (wx + ARENA_RADIUS) / (ARENA_RADIUS * 2);
  const nz = (wz + ARENA_RADIUS) / (ARENA_RADIUS * 2);
  return { x: nx * SIZE, y: nz * SIZE };
}

export const Minimap: React.FC<MinimapProps> = ({ hud }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, SIZE, SIZE);

    // Biome-tinted tactical backdrop
    const bg =
      hud.mapId === 'NAVAL'
        ? '#0a1f36'
        : hud.mapId === 'DESERT'
          ? '#241d14'
          : hud.mapId === 'MOUNTAIN'
            ? '#121b22'
            : hud.mapId === 'URBAN'
              ? '#141920'
              : '#0c1824';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Subtle 8 km grid
    ctx.strokeStyle = 'rgba(57, 255, 136, 0.12)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const p = (SIZE / 4) * i;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, SIZE);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(SIZE, p);
      ctx.stroke();
    }

    // Capture Sectors (A/B/C)
    for (const sec of hud.sectors) {
      const sp = mapCoord(sec.x, sec.z);
      const rPx = Math.max(8, (sec.radius / (ARENA_RADIUS * 2)) * SIZE);
      const color =
        sec.owner === 'BLUE'
          ? 'rgba(56, 189, 248, 0.25)'
          : sec.owner === 'RED'
            ? 'rgba(244, 63, 94, 0.25)'
            : 'rgba(148, 163, 184, 0.16)';
      const stroke =
        sec.owner === 'BLUE' ? '#38bdf8' : sec.owner === 'RED' ? '#f43f5e' : '#94a3b8';
      ctx.fillStyle = color;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, rPx, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(sec.label, sp.x, sp.y + 3);
    }

    // Runways & Carriers
    const runways = getMapRunways(hud.mapId);
    for (const rw of runways) {
      const st = hud.runways.find((r) => r.id === rw.id);
      const destroyed = st ? st.hp <= 0 || st.destructionPct >= 100 : false;
      const rp = mapCoord(rw.x, rw.z);
      ctx.fillStyle = destroyed ? '#7f1d1d' : rw.team === 'BLUE' ? '#38bdf8' : '#f43f5e';
      ctx.fillRect(rp.x - 2.5, rp.y - (rw.isCarrier ? 4 : 6), 5, rw.isCarrier ? 8 : 12);
    }

    // Key Strategic Facilities (Command / Carrier / Fleet / Radar)
    for (const f of hud.facilities) {
      if (f.destroyed || f.kind === 'RUNWAY') continue;
      if (
        f.kind !== 'COMMAND' &&
        f.kind !== 'CARRIER' &&
        f.kind !== 'FLEET' &&
        f.kind !== 'RADAR' &&
        f.kind !== 'FUEL_DEPOT'
      ) {
        continue;
      }
      const fp = mapCoord(f.x, f.z);
      ctx.fillStyle = f.team === 'BLUE' ? '#7dd3fc' : '#fbbf24';
      ctx.fillRect(fp.x - 2, fp.y - 2, 4, 4);
    }

    // Friendly AWACS / Tanker coverage rings & other aircraft
    for (const p of hud.players) {
      if (!p.alive || p.id === hud.playerId) continue;
      const isEnemy = p.team !== hud.team;
      if (isEnemy && p.stealthLowAlt && !hud.awacsLinked) {
        const d = Math.hypot(p.pos.x - hud.playerPos.x, p.pos.z - hud.playerPos.z);
        if (d > 1100) continue;
      }

      const pp = mapCoord(p.pos.x, p.pos.z);

      if (!isEnemy && !p.onGround && p.unitType === 'E3') {
        const rPx = (15000 / (ARENA_RADIUS * 2)) * SIZE;
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.beginPath();
        ctx.arc(pp.x, pp.y, rPx, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (!isEnemy && !p.onGround && p.unitType === 'KC135') {
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.5)';
        ctx.beginPath();
        ctx.arc(pp.x, pp.y, 4.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = isEnemy ? '#f43f5e' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, p.unitType === 'B52' || p.unitType === 'E3' ? 3 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Local Player Arrow + Heading Ray
    if (hud.alive) {
      const me = mapCoord(hud.playerPos.x, hud.playerPos.z);
      const rad = (hud.headingDeg * Math.PI) / 180;
      ctx.save();
      ctx.translate(me.x, me.y);
      ctx.rotate(rad);

      // Forward heading cone
      ctx.fillStyle = 'rgba(57, 255, 136, 0.14)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-10, -24);
      ctx.lineTo(10, -24);
      ctx.closePath();
      ctx.fill();

      // Player triangle
      ctx.fillStyle = '#39ff88';
      ctx.beginPath();
      ctx.moveTo(0, -5.5);
      ctx.lineTo(4, 4);
      ctx.lineTo(-4, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }, [hud]);

  return (
    <div className="flex flex-col items-end gap-1 font-mono-hud pointer-events-none">
      <div className="bg-[#09111a]/88 border border-slate-700/80 rounded p-1.5">
        <div className="flex items-center justify-between text-[9px] text-slate-300 px-0.5 pb-1 tabular-nums">
          <span className="text-[#39ff88] font-bold">전구 미니맵</span>
          <span className="text-slate-400">[M] 확대</span>
        </div>
        <canvas
          ref={canvasRef}
          width={SIZE}
          height={SIZE}
          className="w-[152px] h-[152px] rounded border border-slate-800 block"
        />
      </div>
    </div>
  );
};
