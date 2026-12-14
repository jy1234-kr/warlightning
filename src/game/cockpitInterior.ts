import * as THREE from 'three';

export interface CockpitInteriorRig {
  root: THREE.Group;
  stickPivot: THREE.Group;
  throttlePivot: THREE.Group;
  burnerLampMat: THREE.MeshStandardMaterial;
  masterWarningMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function createMfdTexture(kind: 'RADAR' | 'ADI' | 'STORES'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#061310';
  ctx.fillRect(0, 0, 256, 256);

  // Outer MFD bezel grid
  ctx.strokeStyle = '#1f4d3f';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, 240, 240);

  if (kind === 'RADAR') {
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.42)';
    ctx.lineWidth = 1.4;
    for (const r of [42, 82, 120]) {
      ctx.beginPath();
      ctx.arc(128, 200, r, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(128, 200);
    ctx.lineTo(38, 60);
    ctx.moveTo(128, 200);
    ctx.lineTo(218, 60);
    ctx.moveTo(128, 200);
    ctx.lineTo(128, 42);
    ctx.stroke();

    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('A/A RDR  33KM', 18, 28);
    ctx.fillText('RWS   NORM', 148, 28);
    ctx.fillStyle = '#f87171';
    ctx.fillRect(102, 108, 9, 9);
    ctx.fillRect(156, 86, 9, 9);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(128, 200, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'ADI') {
    // Artificial Horizon / Attitude Director Indicator
    ctx.save();
    ctx.beginPath();
    ctx.arc(128, 132, 82, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#1e5e8a';
    ctx.fillRect(36, 40, 184, 92);
    ctx.fillStyle = '#68472c';
    ctx.fillRect(36, 132, 184, 92);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(46, 132);
    ctx.lineTo(210, 132);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(128, 132, 83, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(96, 132);
    ctx.lineTo(118, 132);
    ctx.lineTo(128, 141);
    ctx.lineTo(138, 132);
    ctx.lineTo(160, 132);
    ctx.stroke();

    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('ADI / STBY', 84, 28);
  } else {
    // Weapon Stores & Fuel status
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(128, 48);
    ctx.lineTo(148, 108);
    ctx.lineTo(218, 152);
    ctx.lineTo(218, 174);
    ctx.lineTo(146, 170);
    ctx.lineTo(142, 208);
    ctx.lineTo(114, 208);
    ctx.lineTo(110, 170);
    ctx.lineTo(38, 174);
    ctx.lineTo(38, 152);
    ctx.lineTo(108, 108);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('SMS  ARM', 18, 28);
    ctx.fillText('FUEL  OK', 162, 28);
    ctx.fillStyle = '#facc15';
    ctx.fillText('IR / BVR / A-G', 66, 238);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCockpitInterior(): CockpitInteriorRig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const dashMat = track(
    new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.72, metalness: 0.25 }),
  );
  const trimMat = track(
    new THREE.MeshStandardMaterial({ color: 0x262e39, roughness: 0.55, metalness: 0.45 }),
  );
  const canopyFrameMat = track(
    new THREE.MeshStandardMaterial({ color: 0x11151c, roughness: 0.42, metalness: 0.65 }),
  );
  const hudGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x5eead4,
      roughness: 0.05,
      metalness: 0.1,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    }),
  );

  // Pilot's eye is at (0, 0, 0). Forward cockpit console sits cleanly below line-of-sight!
  const glareShield = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.14, 0.42)), dashMat);
  glareShield.position.set(0, -0.26, -0.62);
  glareShield.rotation.x = 0.18;
  root.add(glareShield);

  // Main angled instrument panel below glare shield
  const mainPanel = new THREE.Mesh(track(new THREE.BoxGeometry(0.84, 0.34, 0.12)), trimMat);
  mainPanel.position.set(0, -0.44, -0.66);
  mainPanel.rotation.x = -0.24;
  root.add(mainPanel);

  // Three MFD screens (Left Radar, Center ADI, Right Stores)
  const radarTex = track(createMfdTexture('RADAR'));
  const adiTex = track(createMfdTexture('ADI'));
  const storesTex = track(createMfdTexture('STORES'));

  const makeMfd = (tex: THREE.CanvasTexture, x: number, y: number, w: number, h: number) => {
    const bezel = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.025, h + 0.025, 0.02)), canopyFrameMat);
    bezel.position.set(x, y, -0.59);
    bezel.rotation.x = -0.24;
    const screen = new THREE.Mesh(
      track(new THREE.PlaneGeometry(w, h)),
      track(new THREE.MeshBasicMaterial({ map: tex })),
    );
    screen.position.set(x, y, -0.578);
    screen.rotation.x = -0.24;
    root.add(bezel, screen);
  };

  makeMfd(radarTex, -0.24, -0.43, 0.17, 0.17);
  makeMfd(adiTex, 0, -0.42, 0.18, 0.18);
  makeMfd(storesTex, 0.24, -0.43, 0.17, 0.17);

  // HUD Combiner Glass & Slim Side Brackets (positioned so center reticle remains crystal clear)
  const hudFrameLeft = new THREE.Mesh(track(new THREE.BoxGeometry(0.016, 0.22, 0.02)), canopyFrameMat);
  hudFrameLeft.position.set(-0.145, -0.05, -0.56);
  hudFrameLeft.rotation.x = 0.42;
  const hudFrameRight = hudFrameLeft.clone();
  hudFrameRight.position.x = 0.145;
  const hudFrameBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.3, 0.024, 0.12)), canopyFrameMat);
  hudFrameBase.position.set(0, -0.17, -0.60);
  const hudGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(0.27, 0.2)), hudGlassMat);
  hudGlass.position.set(0, -0.05, -0.56);
  hudGlass.rotation.x = 0.42;
  root.add(hudFrameLeft, hudFrameRight, hudFrameBase, hudGlass);

  // Master Caution & Afterburner Indicator Lamps on glare shield eyebrow
  const masterWarningMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xef4444,
      emissiveIntensity: 0.15,
      roughness: 0.3,
    }),
  );
  const burnerLampMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x78350f,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.15,
      roughness: 0.3,
    }),
  );
  const warnLamp = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.02, 0.02)), masterWarningMat);
  warnLamp.position.set(-0.22, -0.22, -0.56);
  const abLamp = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.02, 0.02)), burnerLampMat);
  abLamp.position.set(0.22, -0.22, -0.56);
  root.add(warnLamp, abLamp);

  // Side cockpit consoles & canopy sill rails
  for (const s of [-1, 1]) {
    const sideConsole = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.18, 0.92)), dashMat);
    sideConsole.position.set(s * 0.36, -0.45, -0.22);
    const sillRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.05, 1.05)), canopyFrameMat);
    sillRail.position.set(s * 0.42, -0.24, -0.22);
    root.add(sideConsole, sillRail);
  }

  // Forward Canopy Arch Bow (high & wide peripheral framing)
  const archGeo = track(new THREE.TorusGeometry(0.45, 0.022, 8, 22, Math.PI));
  const frontArch = new THREE.Mesh(archGeo, canopyFrameMat);
  frontArch.position.set(0, -0.22, -0.48);
  frontArch.rotation.x = 0.22;
  root.add(frontArch);

  // Animated Center Control Stick
  const stickPivot = new THREE.Group();
  stickPivot.position.set(0, -0.54, -0.34);
  const stickShaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.022, 0.24, 8)), trimMat);
  stickShaft.position.y = 0.12;
  const stickGrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.042, 0.08, 0.052)), canopyFrameMat);
  stickGrip.position.set(0, 0.24, 0.01);
  stickPivot.add(stickShaft, stickGrip);
  root.add(stickPivot);

  // Animated Left Throttle Quadrant
  const throttlePivot = new THREE.Group();
  throttlePivot.position.set(-0.33, -0.37, -0.36);
  const throttleArm = new THREE.Mesh(track(new THREE.BoxGeometry(0.025, 0.1, 0.03)), trimMat);
  throttleArm.position.y = 0.05;
  const throttleHandle = new THREE.Mesh(track(new THREE.BoxGeometry(0.075, 0.036, 0.055)), canopyFrameMat);
  throttleHandle.position.set(0.02, 0.1, 0);
  throttlePivot.add(throttleArm, throttleHandle);
  root.add(throttlePivot);

  return {
    root,
    stickPivot,
    throttlePivot,
    burnerLampMat,
    masterWarningMat,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function updateCockpitInterior(
  rig: CockpitInteriorRig,
  pitchInput: number,
  rollInput: number,
  throttle: number,
  afterburner: boolean,
  hasWarning: boolean,
  time: number,
): void {
  rig.stickPivot.rotation.x = -pitchInput * 0.22;
  rig.stickPivot.rotation.z = -rollInput * 0.24;

  rig.throttlePivot.position.z = -0.26 - throttle * 0.14;
  rig.throttlePivot.rotation.x = -0.15 - throttle * 0.35;

  rig.burnerLampMat.emissiveIntensity = afterburner ? 2.2 : 0.12;
  rig.masterWarningMat.emissiveIntensity =
    hasWarning ? 1.4 + Math.sin(time * 18) * 1.1 : 0.12;
}
