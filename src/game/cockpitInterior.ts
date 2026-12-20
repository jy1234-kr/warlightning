import * as THREE from 'three';
import type { AircraftPartHealth, TeamId } from '../shared/protocol';

export interface CockpitMfdBlip {
  dx: number;
  dz: number;
  team: TeamId;
  kind: string;
  isLocked: boolean;
}

export interface CockpitTelemetry {
  pitchInput: number;
  rollInput: number;
  throttle: number;
  afterburner: boolean;
  airbrake: boolean;
  gearDown: boolean;
  flapsLevel: 0 | 1 | 2;
  ecmActive: boolean;
  radarEmitting: boolean;
  stallWarning: boolean;
  hasWarning: boolean;
  speedKnots: number;
  altitudeMeters: number;
  vsiMps: number;
  pitchDeg: number;
  rollDeg: number;
  headingDeg: number;
  fuelPct: number;
  hpPct: number;
  parts: AircraftPartHealth;
  missiles: number;
  radarMissiles: number;
  bombs: number;
  flares: number;
  chaff: number;
  radarMode: string;
  radarRangeMeters: number;
  radarSweepDeg: number;
  ownTeam: TeamId;
  radarBlips: CockpitMfdBlip[];
  time: number;
}

interface MfdSurface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
}

export interface CockpitInteriorRig {
  root: THREE.Group;
  stickPivot: THREE.Group;
  throttlePivot: THREE.Group;
  burnerLampMat: THREE.MeshStandardMaterial;
  masterWarningMat: THREE.MeshStandardMaterial;
  airbrakeLampMat: THREE.MeshStandardMaterial;
  stallLampMat: THREE.MeshStandardMaterial;
  gearLampMat: THREE.MeshStandardMaterial;
  ecmLampMat: THREE.MeshStandardMaterial;
  radarMfd: MfdSurface;
  adiMfd: MfdSurface;
  storesMfd: MfdSurface;
  lastMfdRedrawTime: number;
  dispose: () => void;
}

function createMfdSurface(track: <T extends { dispose: () => void }>(d: T) => T): MfdSurface {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, tex };
}

function partColorHex(val: number): string {
  if (val >= 85) return '#34d399';
  if (val >= 45) return '#fbbf24';
  return '#f43f5e';
}

function drawRadarMfd(surface: MfdSurface, tel: CockpitTelemetry): void {
  const { ctx } = surface;
  ctx.fillStyle = '#040d0a';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#184436';
  ctx.lineWidth = 2;
  ctx.strokeRect(6, 6, 244, 244);

  // Header
  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 13px monospace';
  ctx.fillText(`FCR ${tel.radarMode}`, 14, 24);
  ctx.textAlign = 'right';
  ctx.fillStyle = tel.radarEmitting ? '#38bdf8' : '#fbbf24';
  ctx.fillText(
    tel.radarEmitting ? `${Math.round(tel.radarRangeMeters / 1000)}KM` : 'EMCON',
    242,
    24,
  );
  ctx.textAlign = 'left';

  const cx = 128;
  const cy = 148;
  const radius = 92;

  // Range rings & crosshairs
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.28)';
  ctx.lineWidth = 1.2;
  for (const r of [radius * 0.35, radius * 0.68, radius]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx - radius, cy);
  ctx.lineTo(cx + radius, cy);
  ctx.moveTo(cx, cy - radius);
  ctx.lineTo(cx, cy + radius);
  ctx.stroke();

  // Radar sweep line
  if (tel.radarEmitting) {
    const rad = (tel.radarSweepDeg * Math.PI) / 180;
    ctx.strokeStyle = tel.radarMode === 'STT' ? 'rgba(251, 191, 36, 0.85)' : 'rgba(57, 255, 136, 0.78)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.sin(rad) * radius, cy - Math.cos(rad) * radius);
    ctx.stroke();
  }

  // Ownship chevron
  ctx.fillStyle = '#39ff88';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 6);
  ctx.lineTo(cx + 5, cy + 5);
  ctx.lineTo(cx - 5, cy + 5);
  ctx.closePath();
  ctx.fill();

  // Live Radar Blips
  const maxBlips = Math.min(28, tel.radarBlips.length);
  for (let i = 0; i < maxBlips; i++) {
    const b = tel.radarBlips[i];
    const bx = cx + b.dx * (radius - 6);
    const by = cy + b.dz * (radius - 6);
    const hostile = b.team !== tel.ownTeam;
    ctx.fillStyle = !hostile
      ? '#38bdf8'
      : b.kind === 'AA' || b.kind === 'SAM'
        ? '#fb923c'
        : b.kind === 'FACILITY'
          ? '#facc15'
          : '#f43f5e';
    ctx.fillRect(bx - 3.5, by - 3.5, 7, 7);
    if (b.isLocked) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(bx - 6.5, by - 6.5, 13, 13);
    }
  }

  // Footer
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 11px monospace';
  ctx.fillText(`HDG ${String(Math.round(tel.headingDeg)).padStart(3, '0')}°`, 14, 244);
  ctx.textAlign = 'right';
  ctx.fillStyle = tel.ecmActive ? '#a78bfa' : '#475569';
  ctx.fillText(tel.ecmActive ? 'ECM ON' : 'ECM STBY', 242, 244);
  ctx.textAlign = 'left';

  surface.tex.needsUpdate = true;
}

function drawAdiMfd(surface: MfdSurface, tel: CockpitTelemetry): void {
  const { ctx } = surface;
  ctx.fillStyle = '#050b12';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#1e3a4c';
  ctx.lineWidth = 2;
  ctx.strokeRect(6, 6, 244, 244);

  const cx = 128;
  const cy = 122;
  const r = 74;

  // Clip circular Artificial Horizon
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  ctx.translate(cx, cy);
  ctx.rotate((-tel.rollDeg * Math.PI) / 180);
  const pitchOffset = Math.max(-70, Math.min(70, tel.pitchDeg * 2.1));

  // Sky / Earth split
  ctx.fillStyle = '#125a8f';
  ctx.fillRect(-140, -180 + pitchOffset, 280, 180);
  ctx.fillStyle = '#634124';
  ctx.fillRect(-140, pitchOffset, 280, 180);

  // Horizon line & pitch bars
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-120, pitchOffset);
  ctx.lineTo(120, pitchOffset);
  ctx.stroke();

  ctx.lineWidth = 1.4;
  for (const deg of [-30, -15, 15, 30]) {
    const py = pitchOffset - deg * 2.1;
    ctx.beginPath();
    ctx.moveTo(-26, py);
    ctx.lineTo(26, py);
    ctx.stroke();
  }
  ctx.restore();

  // Outer ADI ring
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Fixed miniature aircraft datum
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 28, cy);
  ctx.lineTo(cx - 9, cy);
  ctx.lineTo(cx, cy + 8);
  ctx.lineTo(cx + 9, cy);
  ctx.lineTo(cx + 28, cy);
  ctx.stroke();

  // Digital Airspeed & Altitude side boxes
  ctx.fillStyle = 'rgba(4, 12, 20, 0.88)';
  ctx.fillRect(10, 108, 46, 26);
  ctx.fillRect(200, 108, 46, 26);
  ctx.strokeStyle = '#39ff88';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(10, 108, 46, 26);
  ctx.strokeRect(200, 108, 46, 26);

  ctx.fillStyle = '#39ff88';
  ctx.font = 'bold 13px monospace';
  ctx.fillText(`${Math.round(tel.speedKnots)}`, 14, 125);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(tel.altitudeMeters)}`, 242, 125);
  ctx.textAlign = 'left';

  // Header & Throttle / Configuration bottom strip
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('PFD / ADI', 14, 22);
  ctx.textAlign = 'right';
  ctx.fillStyle = tel.vsiMps >= 0 ? '#34d399' : '#fbbf24';
  ctx.fillText(`VSI ${tel.vsiMps >= 0 ? `+${tel.vsiMps}` : tel.vsiMps}`, 242, 22);
  ctx.textAlign = 'left';

  // Throttle bar
  const thrW = Math.round(tel.throttle * 110);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(14, 212, 110, 10);
  ctx.fillStyle = tel.afterburner ? '#f43f5e' : '#39ff88';
  ctx.fillRect(14, 212, thrW, 10);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 11px monospace';
  ctx.fillText(tel.afterburner ? 'THR AB' : `THR ${Math.round(tel.throttle * 100)}%`, 14, 240);

  // Config flags (BRK / FLP / GEAR)
  ctx.textAlign = 'right';
  ctx.fillStyle = tel.airbrake ? '#fbbf24' : '#475569';
  ctx.fillText(tel.airbrake ? 'BRK:ON' : 'BRK', 175, 240);
  ctx.fillStyle = tel.flapsLevel > 0 ? '#38bdf8' : '#475569';
  ctx.fillText(`FL:${tel.flapsLevel}`, 210, 240);
  ctx.fillStyle = tel.gearDown ? '#34d399' : '#475569';
  ctx.fillText(tel.gearDown ? 'GR' : 'UP', 242, 240);
  ctx.textAlign = 'left';

  surface.tex.needsUpdate = true;
}

function drawStoresMfd(surface: MfdSurface, tel: CockpitTelemetry): void {
  const { ctx } = surface;
  ctx.fillStyle = '#050d0b';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#184436';
  ctx.lineWidth = 2;
  ctx.strokeRect(6, 6, 244, 244);

  // Header
  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('SYS / SMS', 14, 24);
  ctx.textAlign = 'right';
  ctx.fillStyle = tel.hasWarning ? '#f43f5e' : '#34d399';
  ctx.fillText(tel.hasWarning ? 'WARN' : `HP ${Math.round(tel.hpPct)}%`, 242, 24);
  ctx.textAlign = 'left';

  const wCol = partColorHex(tel.parts.wing ?? 100);
  const tCol = partColorHex(tel.parts.tail ?? 100);
  const eCol = partColorHex(tel.parts.engine ?? 100);
  const cCol = partColorHex(tel.parts.controls ?? 100);
  const fCol = partColorHex(tel.parts.fuelTank ?? 100);

  // Fighter structural damage wireframe
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = fCol;
  ctx.beginPath();
  ctx.moveTo(128, 44);
  ctx.lineTo(142, 92);
  ctx.lineTo(142, 162);
  ctx.lineTo(128, 176);
  ctx.lineTo(114, 162);
  ctx.lineTo(114, 92);
  ctx.closePath();
  ctx.stroke();

  // Wings
  ctx.strokeStyle = wCol;
  ctx.beginPath();
  ctx.moveTo(114, 98);
  ctx.lineTo(44, 136);
  ctx.lineTo(46, 150);
  ctx.lineTo(114, 138);
  ctx.moveTo(142, 98);
  ctx.lineTo(212, 136);
  ctx.lineTo(210, 150);
  ctx.lineTo(142, 138);
  ctx.stroke();

  // Ailerons (controls)
  ctx.strokeStyle = cCol;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(52, 152);
  ctx.lineTo(110, 141);
  ctx.moveTo(204, 152);
  ctx.lineTo(146, 141);
  ctx.stroke();

  // Engines
  ctx.strokeStyle = eCol;
  ctx.lineWidth = 2;
  ctx.strokeRect(117, 142, 9, 28);
  ctx.strokeRect(130, 142, 9, 28);

  // Tail
  ctx.strokeStyle = tCol;
  ctx.beginPath();
  ctx.moveTo(114, 156);
  ctx.lineTo(78, 184);
  ctx.lineTo(116, 174);
  ctx.moveTo(142, 156);
  ctx.lineTo(178, 184);
  ctx.lineTo(140, 174);
  ctx.stroke();

  // Ordnance & Fuel readouts
  ctx.font = 'bold 12px monospace';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(`IR:${tel.missiles}  BVR:${tel.radarMissiles}  AG:${tel.bombs}`, 14, 214);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText(`FLR:${tel.flares}  CHF:${tel.chaff}`, 14, 236);
  ctx.textAlign = 'right';
  ctx.fillStyle = tel.fuelPct <= 25 ? '#f43f5e' : '#38bdf8';
  ctx.fillText(`FUEL ${Math.round(tel.fuelPct)}%`, 242, 236);
  ctx.textAlign = 'left';

  surface.tex.needsUpdate = true;
}

export function createCockpitInterior(): CockpitInteriorRig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const dashMat = track(
    new THREE.MeshStandardMaterial({ color: 0x151a22, roughness: 0.74, metalness: 0.28 }),
  );
  const trimMat = track(
    new THREE.MeshStandardMaterial({ color: 0x262f3b, roughness: 0.52, metalness: 0.48 }),
  );
  const canopyFrameMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0f141b, roughness: 0.38, metalness: 0.7 }),
  );
  const rubberMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0d1014, roughness: 0.9, metalness: 0.08 }),
  );
  const yellowAccentMat = track(
    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.42, metalness: 0.25 }),
  );
  const mirrorMat = track(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.08, metalness: 0.96 }),
  );
  const hudGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x5eead4,
      roughness: 0.04,
      metalness: 0.12,
      transparent: true,
      opacity: 0.15,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const canopyGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x93c5fd,
      roughness: 0.06,
      metalness: 0.08,
      transparent: true,
      opacity: 0.075,
      depthWrite: false,
      side: THREE.BackSide,
    }),
  );

  // Pilot's eye is at (0, 0, 0). Forward cockpit sits cleanly below the gunsight!
  const glareShield = new THREE.Mesh(track(new THREE.BoxGeometry(0.84, 0.14, 0.46)), dashMat);
  glareShield.position.set(0, -0.27, -0.62);
  glareShield.rotation.x = 0.16;
  root.add(glareShield);

  // Sculpted glare-shield coaming lip
  const coamingLip = new THREE.Mesh(track(new THREE.BoxGeometry(0.88, 0.03, 0.12)), trimMat);
  coamingLip.position.set(0, -0.22, -0.45);
  root.add(coamingLip);

  // Main angled instrument panel below glare shield
  const mainPanel = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.36, 0.14)), trimMat);
  mainPanel.position.set(0, -0.45, -0.65);
  mainPanel.rotation.x = -0.24;
  root.add(mainPanel);

  // Three live-updating MFD displays (Left Radar, Center ADI/PFD, Right Stores/Damage)
  const radarMfd = createMfdSurface(track);
  const adiMfd = createMfdSurface(track);
  const storesMfd = createMfdSurface(track);

  const makeMfd = (surf: MfdSurface, x: number, y: number, w: number, h: number, tiltY = 0) => {
    const grp = new THREE.Group();
    grp.position.set(x, y, -0.585);
    grp.rotation.set(-0.24, tiltY, 0);

    const bezel = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.028, h + 0.028, 0.024)), canopyFrameMat);
    const screen = new THREE.Mesh(
      track(new THREE.PlaneGeometry(w, h)),
      track(new THREE.MeshBasicMaterial({ map: surf.tex })),
    );
    screen.position.z = 0.013;

    // Corner MFD OSB pushbuttons
    const btnGeo = track(new THREE.BoxGeometry(0.011, 0.008, 0.006));
    for (let b = -2; b <= 2; b++) {
      const topBtn = new THREE.Mesh(btnGeo, trimMat);
      topBtn.position.set(b * 0.028, h * 0.5 + 0.009, 0.013);
      const botBtn = new THREE.Mesh(btnGeo, trimMat);
      botBtn.position.set(b * 0.028, -h * 0.5 - 0.009, 0.013);
      grp.add(topBtn, botBtn);
    }

    grp.add(bezel, screen);
    root.add(grp);
  };

  makeMfd(radarMfd, -0.245, -0.43, 0.175, 0.175, 0.08);
  makeMfd(adiMfd, 0, -0.42, 0.185, 0.185, 0);
  makeMfd(storesMfd, 0.245, -0.43, 0.175, 0.175, -0.08);

  // Up-Front Controller (UFC) Keypad + Collimator Optical Projector under HUD
  const ufcBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.11, 0.09)), canopyFrameMat);
  ufcBox.position.set(0, -0.255, -0.53);
  ufcBox.rotation.x = -0.18;
  const ufcLedMat = track(
    new THREE.MeshBasicMaterial({ color: 0x10b981 }),
  );
  const ufcScreen = new THREE.Mesh(track(new THREE.PlaneGeometry(0.11, 0.026)), ufcLedMat);
  ufcScreen.position.set(0, -0.23, -0.483);
  ufcScreen.rotation.x = -0.18;
  const hudLensMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x064e3b,
      emissive: 0x34d399,
      emissiveIntensity: 0.9,
      roughness: 0.1,
      metalness: 0.4,
    }),
  );
  const hudLens = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.062, 0.018, 16)), hudLensMat);
  hudLens.position.set(0, -0.19, -0.55);
  root.add(ufcBox, ufcScreen, hudLens);

  // Dual-Pane HUD Combiner Glass & Slim Angled Struts
  const hudFrameLeft = new THREE.Mesh(track(new THREE.BoxGeometry(0.014, 0.23, 0.022)), canopyFrameMat);
  hudFrameLeft.position.set(-0.15, -0.045, -0.545);
  hudFrameLeft.rotation.x = 0.44;
  const hudFrameRight = hudFrameLeft.clone();
  hudFrameRight.position.x = 0.15;
  const hudFrameBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.31, 0.022, 0.12)), canopyFrameMat);
  hudFrameBase.position.set(0, -0.175, -0.585);
  const hudGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(0.28, 0.21)), hudGlassMat);
  hudGlass.position.set(0, -0.045, -0.545);
  hudGlass.rotation.x = 0.44;
  const hudGlassRear = new THREE.Mesh(track(new THREE.PlaneGeometry(0.27, 0.14)), hudGlassMat);
  hudGlassRear.position.set(0, -0.085, -0.515);
  hudGlassRear.rotation.x = 0.54;
  root.add(hudFrameLeft, hudFrameRight, hudFrameBase, hudGlass, hudGlassRear);

  // Master Caution, Afterburner, Airbrake, Stall, Gear & ECM Eyebrow/Panel Lamps
  const makeLampMat = (color: number, emissive: number) =>
    track(
      new THREE.MeshStandardMaterial({
        color,
        emissive,
        emissiveIntensity: 0.12,
        roughness: 0.28,
      }),
    );

  const masterWarningMat = makeLampMat(0x7f1d1d, 0xef4444);
  const burnerLampMat = makeLampMat(0x78350f, 0xf59e0b);
  const airbrakeLampMat = makeLampMat(0x78350f, 0xfbbf24);
  const stallLampMat = makeLampMat(0x7f1d1d, 0xf43f5e);
  const gearLampMat = makeLampMat(0x064e3b, 0x34d399);
  const ecmLampMat = makeLampMat(0x312e81, 0x818cf8);

  const addLamp = (mat: THREE.MeshStandardMaterial, x: number, y: number, z: number, w = 0.046) => {
    const bezel = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.01, 0.024, 0.018)), canopyFrameMat);
    bezel.position.set(x, y, z - 0.004);
    const lens = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.016, 0.014)), mat);
    lens.position.set(x, y, z);
    root.add(bezel, lens);
  };

  addLamp(masterWarningMat, -0.22, -0.205, -0.54);
  addLamp(stallLampMat, -0.285, -0.205, -0.53);
  addLamp(burnerLampMat, 0.22, -0.205, -0.54);
  addLamp(airbrakeLampMat, 0.285, -0.205, -0.53);
  addLamp(gearLampMat, -0.245, -0.305, -0.56, 0.04);
  addLamp(ecmLampMat, 0.245, -0.305, -0.56, 0.04);

  // Side Cockpit Consoles, Auxiliary Switch Banks & Canopy Sill Rails
  for (const s of [-1, 1]) {
    const sideConsole = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.2, 1.02)), dashMat);
    sideConsole.position.set(s * 0.38, -0.46, -0.2);
    const consoleTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.02, 0.88)), trimMat);
    consoleTop.position.set(s * 0.37, -0.355, -0.2);
    const sillRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.045, 0.055, 1.18)), canopyFrameMat);
    sillRail.position.set(s * 0.44, -0.22, -0.18);

    // Subtle console backlit buttons
    const switchStrip = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.04, 0.012, 0.32)),
      track(new THREE.MeshBasicMaterial({ color: s < 0 ? 0x0ea5e9 : 0x10b981 })),
    );
    switchStrip.position.set(s * 0.36, -0.343, -0.15);

    // Diagonal canopy windscreen side struts
    const sideStrut = new THREE.Mesh(track(new THREE.BoxGeometry(0.026, 0.028, 0.56)), canopyFrameMat);
    sideStrut.position.set(s * 0.36, 0.04, -0.46);
    sideStrut.rotation.set(0.62, s * 0.28, 0);

    root.add(sideConsole, consoleTop, sillRail, switchStrip, sideStrut);
  }

  // Yellow/Black Canopy Jettison & Ejection Handle
  const ejHandle = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, 0.036, 0.09)), yellowAccentMat);
  ejHandle.position.set(-0.405, -0.22, -0.34);
  const centerEjLoop = new THREE.Mesh(track(new THREE.TorusGeometry(0.028, 0.008, 6, 12)), yellowAccentMat);
  centerEjLoop.position.set(0, -0.58, -0.18);
  centerEjLoop.rotation.x = Math.PI * 0.5;
  root.add(ejHandle, centerEjLoop);

  // Upper Forward Canopy Arch Bow + Twin Angled Rear-View Mirrors
  const archGeo = track(new THREE.TorusGeometry(0.46, 0.024, 10, 26, Math.PI));
  const frontArch = new THREE.Mesh(archGeo, canopyFrameMat);
  frontArch.position.set(0, -0.21, -0.44);
  frontArch.rotation.x = 0.24;
  root.add(frontArch);

  // Overhead canopy bow further aft (visible in peripheral wide/up views)
  const midArch = new THREE.Mesh(track(new THREE.TorusGeometry(0.47, 0.022, 8, 22, Math.PI)), canopyFrameMat);
  midArch.position.set(0, -0.16, 0.08);
  midArch.rotation.x = -0.18;
  root.add(midArch);

  // Twin fighter rear-view mirrors on upper canopy arch
  for (const s of [-1, 1]) {
    const mirrorHousing = new THREE.Mesh(track(new THREE.BoxGeometry(0.072, 0.034, 0.026)), canopyFrameMat);
    mirrorHousing.position.set(s * 0.21, 0.195, -0.37);
    mirrorHousing.rotation.set(0.18, s * -0.28, s * -0.18);
    const mirrorFace = new THREE.Mesh(track(new THREE.PlaneGeometry(0.06, 0.024)), mirrorMat);
    mirrorFace.position.z = 0.014;
    mirrorHousing.add(mirrorFace);
    root.add(mirrorHousing);
  }

  // Subtle curved bubble canopy dome glass enclosing the cockpit
  const canopyDome = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.56, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62)),
    canopyGlassMat,
  );
  canopyDome.scale.set(0.88, 0.86, 1.55);
  canopyDome.position.set(0, -0.14, -0.16);
  root.add(canopyDome);

  // Animated HOTAS Center Control Stick with Boot, Grip & Hat Switch
  const stickPivot = new THREE.Group();
  stickPivot.position.set(0, -0.56, -0.34);
  const stickBoot = new THREE.Mesh(track(new THREE.ConeGeometry(0.045, 0.08, 10)), rubberMat);
  stickBoot.position.y = 0.03;
  const stickShaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.017, 0.022, 0.24, 10)), trimMat);
  stickShaft.position.y = 0.13;
  const stickGrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.044, 0.095, 0.056)), canopyFrameMat);
  stickGrip.position.set(0, 0.25, 0.008);
  stickGrip.rotation.x = 0.12;
  const stickHat = new THREE.Mesh(track(new THREE.CylinderGeometry(0.011, 0.011, 0.014, 8)), yellowAccentMat);
  stickHat.position.set(0.008, 0.295, 0.018);
  stickHat.rotation.x = Math.PI * 0.35;
  stickPivot.add(stickBoot, stickShaft, stickGrip, stickHat);
  root.add(stickPivot);

  // Animated Left Split-Throttle Quadrant with Track Rail
  const throttleRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.025, 0.26)), canopyFrameMat);
  throttleRail.position.set(-0.33, -0.35, -0.33);
  root.add(throttleRail);

  const throttlePivot = new THREE.Group();
  throttlePivot.position.set(-0.33, -0.36, -0.36);
  const throttleArm = new THREE.Mesh(track(new THREE.BoxGeometry(0.024, 0.1, 0.03)), trimMat);
  throttleArm.position.y = 0.05;
  const throttleHandle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 0.085, 10)), canopyFrameMat);
  throttleHandle.rotation.z = Math.PI * 0.5;
  throttleHandle.position.set(0.02, 0.105, 0);
  const throttleThumb = new THREE.Mesh(track(new THREE.BoxGeometry(0.02, 0.018, 0.022)), yellowAccentMat);
  throttleThumb.position.set(0.05, 0.115, -0.015);
  throttlePivot.add(throttleArm, throttleHandle, throttleThumb);
  root.add(throttlePivot);

  return {
    root,
    stickPivot,
    throttlePivot,
    burnerLampMat,
    masterWarningMat,
    airbrakeLampMat,
    stallLampMat,
    gearLampMat,
    ecmLampMat,
    radarMfd,
    adiMfd,
    storesMfd,
    lastMfdRedrawTime: -1,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function updateCockpitInterior(
  rig: CockpitInteriorRig,
  tel: CockpitTelemetry,
): void {
  rig.stickPivot.rotation.x = -tel.pitchInput * 0.24;
  rig.stickPivot.rotation.z = -tel.rollInput * 0.26;

  rig.throttlePivot.position.z = -0.25 - tel.throttle * 0.15;
  rig.throttlePivot.rotation.x = -0.14 - tel.throttle * 0.36;

  rig.burnerLampMat.emissiveIntensity = tel.afterburner ? 2.2 : 0.12;
  rig.airbrakeLampMat.emissiveIntensity = tel.airbrake ? 2.0 : 0.1;
  rig.stallLampMat.emissiveIntensity = tel.stallWarning ? 1.8 + Math.sin(tel.time * 22) * 1.1 : 0.1;
  rig.gearLampMat.emissiveIntensity = tel.gearDown ? 1.6 : 0.1;
  rig.ecmLampMat.emissiveIntensity = tel.ecmActive ? 1.7 : 0.1;
  rig.masterWarningMat.emissiveIntensity =
    tel.hasWarning ? 1.4 + Math.sin(tel.time * 18) * 1.1 : 0.12;

  // Throttle MFD canvas redraw to ~14Hz for crisp live instruments without frame overhead
  if (tel.time - rig.lastMfdRedrawTime >= 0.072 || rig.lastMfdRedrawTime < 0) {
    rig.lastMfdRedrawTime = tel.time;
    drawRadarMfd(rig.radarMfd, tel);
    drawAdiMfd(rig.adiMfd, tel);
    drawStoresMfd(rig.storesMfd, tel);
  }
}
