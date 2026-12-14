import * as THREE from 'three';
import type { TeamId } from '../shared/protocol';

export interface AaVehicleRig {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  turretGroup: THREE.Group;
  gunElevationGroup: THREE.Group;
  leftBarrel: THREE.Mesh;
  rightBarrel: THREE.Mesh;
  radarDish: THREE.Group;
  wheels: THREE.Mesh[];
  samPods: THREE.Mesh[];
  muzzleLeftLocal: THREE.Vector3;
  muzzleRightLocal: THREE.Vector3;
  gunnerEyeLocal: THREE.Vector3;
  dispose: () => void;
}

function createArmorTexture(baseHex: string, stripeHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Panel lines & rivet grid
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 2;
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  for (let x = 0; x <= 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  // Subtle grime & weathering speckles
  for (let i = 0; i < 1400; i++) {
    const px = Math.random() * 256;
    const py = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(px, py, 2, 2);
  }

  // Tactical recognition band
  ctx.fillStyle = stripeHex;
  ctx.fillRect(0, 118, 256, 18);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createAaVehicleModel(team: TeamId, isSoftwareGl: boolean): AaVehicleRig {
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const armorTex = track(
    createArmorTexture(
      team === 'BLUE' ? '#4a5d4e' : '#7c6b57',
      team === 'BLUE' ? '#38bdf8' : '#e5484d',
    ),
  );

  const armorMat = track(
    new THREE.MeshStandardMaterial({
      map: armorTex,
      roughness: 0.68,
      metalness: 0.25,
    }),
  );

  const darkSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e242b,
      roughness: 0.34,
      metalness: 0.82,
    }),
  );

  const rubberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x17191c,
      roughness: 0.9,
      metalness: 0.05,
    }),
  );

  const opticsMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0e7490,
      emissiveIntensity: 0.5,
      roughness: 0.12,
      metalness: 0.9,
    }),
  );

  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: team === 'BLUE' ? 0x22a6f2 : 0xe5484d,
      roughness: 0.55,
      metalness: 0.25,
    }),
  );

  // 1. Sloped Armored Hull (bottom-center grounded at y=0)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-4.0, 0.75);
  hullShape.lineTo(3.3, 0.75);
  hullShape.lineTo(4.2, 1.45);
  hullShape.lineTo(3.4, 2.25);
  hullShape.lineTo(-3.8, 2.25);
  hullShape.lineTo(-4.2, 1.5);
  hullShape.closePath();

  const hullGeo = track(
    new THREE.ExtrudeGeometry(hullShape, {
      depth: 3.4,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.1,
      bevelSegments: 2,
    }),
  );
  // Rotate so length is along Z (-Z forward), width along X
  hullGeo.rotateY(Math.PI / 2);
  hullGeo.translate(-1.7, 0, 0);
  const hullMesh = new THREE.Mesh(hullGeo, armorMat);
  hullMesh.castShadow = !isSoftwareGl;
  hullMesh.receiveShadow = true;
  chassisGroup.add(hullMesh);

  // 2. Track Sponsons & Side Skirts
  const skirtGeo = track(new THREE.BoxGeometry(0.85, 0.95, 7.8));
  const leftSkirt = new THREE.Mesh(skirtGeo, armorMat);
  leftSkirt.position.set(-2.05, 1.05, 0);
  const rightSkirt = new THREE.Mesh(skirtGeo, armorMat);
  rightSkirt.position.set(2.05, 1.05, 0);
  chassisGroup.add(leftSkirt, rightSkirt);

  const trackBeltGeo = track(new THREE.BoxGeometry(0.75, 1.15, 7.6));
  const leftTrack = new THREE.Mesh(trackBeltGeo, rubberMat);
  leftTrack.position.set(-2.0, 0.62, 0);
  const rightTrack = new THREE.Mesh(trackBeltGeo, rubberMat);
  rightTrack.position.set(2.0, 0.62, 0);
  chassisGroup.add(leftTrack, rightTrack);

  // 3. 12 Road Wheels (6 per side)
  const wheels: THREE.Mesh[] = [];
  const wheelGeo = track(new THREE.CylinderGeometry(0.46, 0.46, 0.82, 14));
  wheelGeo.rotateZ(Math.PI / 2);
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 6; i++) {
      const w = new THREE.Mesh(wheelGeo, darkSteelMat);
      w.position.set(side * 2.02, 0.5, -2.9 + i * 1.16);
      chassisGroup.add(w);
      wheels.push(w);
    }
  }

  // Front Headlights & Rear Exhaust Louvers
  const headlightMat = track(
    new THREE.MeshBasicMaterial({ color: 0xfef08a }),
  );
  const hlGeo = track(new THREE.BoxGeometry(0.32, 0.16, 0.1));
  const hlL = new THREE.Mesh(hlGeo, headlightMat);
  hlL.position.set(-1.35, 1.55, -4.18);
  const hlR = hlL.clone();
  hlR.position.x = 1.35;
  chassisGroup.add(hlL, hlR);

  // 4. 360° Rotating Armored Turret
  const turretGroup = new THREE.Group();
  turretGroup.position.set(0, 2.32, 0.15);
  chassisGroup.add(turretGroup);

  const turretMain = new THREE.Mesh(track(new THREE.BoxGeometry(2.75, 1.28, 3.2)), armorMat);
  turretMain.position.set(0, 0.64, 0.15);
  turretMain.castShadow = !isSoftwareGl;
  turretGroup.add(turretMain);

  // Turret Bustle & Team Band
  const bustle = new THREE.Mesh(track(new THREE.BoxGeometry(2.3, 0.92, 1.15)), darkSteelMat);
  bustle.position.set(0, 0.72, 2.1);
  const teamBand = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, 0.2, 0.7)), accentMat);
  teamBand.position.set(0, 0.95, 0.8);
  turretGroup.add(bustle, teamBand);

  // 5. Rotating Tracking & Search Radar Dish
  const radarDish = new THREE.Group();
  radarDish.position.set(0, 1.48, 1.45);
  const radarMast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.24, 0.55, 10)), darkSteelMat);
  const radarBar = new THREE.Mesh(track(new THREE.BoxGeometry(1.95, 0.44, 0.22)), armorMat);
  radarBar.position.y = 0.42;
  const radarFace = new THREE.Mesh(track(new THREE.BoxGeometry(1.75, 0.3, 0.08)), accentMat);
  radarFace.position.set(0, 0.42, -0.12);
  radarDish.add(radarMast, radarBar, radarFace);
  turretGroup.add(radarDish);

  // Optical Targeting Periscope Dome
  const opticHousing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.34, 0.45, 12)), darkSteelMat);
  opticHousing.position.set(0, 1.35, -0.75);
  const opticLens = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 12, 10)), opticsMat);
  opticLens.position.set(0, 1.55, -0.82);
  turretGroup.add(opticHousing, opticLens);

  // 6. Elevating Dual 35mm Autocannon Mount
  const gunElevationGroup = new THREE.Group();
  gunElevationGroup.position.set(0, 0.75, -0.95);
  turretGroup.add(gunElevationGroup);

  const gunCradle = new THREE.Mesh(track(new THREE.BoxGeometry(3.45, 0.58, 0.95)), darkSteelMat);
  gunElevationGroup.add(gunCradle);

  const barrelGeo = track(new THREE.CylinderGeometry(0.085, 0.115, 3.6, 12));
  barrelGeo.rotateX(Math.PI / 2);
  barrelGeo.translate(0, 0, -1.8);

  const muzzleGeo = track(new THREE.CylinderGeometry(0.13, 0.11, 0.42, 10));
  muzzleGeo.rotateX(Math.PI / 2);
  muzzleGeo.translate(0, 0, -3.65);

  const leftBarrel = new THREE.Mesh(barrelGeo, darkSteelMat);
  leftBarrel.position.set(-1.55, 0.05, -0.2);
  const leftMuzzle = new THREE.Mesh(muzzleGeo, darkSteelMat);
  leftBarrel.add(leftMuzzle);

  const rightBarrel = new THREE.Mesh(barrelGeo, darkSteelMat);
  rightBarrel.position.set(1.55, 0.05, -0.2);
  const rightMuzzle = new THREE.Mesh(muzzleGeo, darkSteelMat);
  rightBarrel.add(rightMuzzle);

  gunElevationGroup.add(leftBarrel, rightBarrel);

  // 7. Side-Mounted Quad SAM Launcher Pod
  const samPods: THREE.Mesh[] = [];
  const podBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.68, 1.95)), armorMat);
  podBox.position.set(-1.82, 0.65, 0.55);
  gunElevationGroup.add(podBox);
  const tubeGeo = track(new THREE.CylinderGeometry(0.11, 0.11, 2.05, 8));
  tubeGeo.rotateX(Math.PI / 2);
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const tube = new THREE.Mesh(tubeGeo, accentMat);
      tube.position.set(-1.97 + c * 0.3, 0.5 + r * 0.3, 0.55);
      gunElevationGroup.add(tube);
      samPods.push(tube);
    }
  }

  return {
    root,
    chassisGroup,
    turretGroup,
    gunElevationGroup,
    leftBarrel,
    rightBarrel,
    radarDish,
    wheels,
    samPods,
    muzzleLeftLocal: new THREE.Vector3(-1.55, 0.05, -4.1),
    muzzleRightLocal: new THREE.Vector3(1.55, 0.05, -4.1),
    gunnerEyeLocal: new THREE.Vector3(0, 2.25, -0.2),
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function updateAaVehicleRig(
  rig: AaVehicleRig,
  turretYaw: number,
  turretPitch: number,
  wheelSpin: number,
  recoil: number,
  elapsed: number,
  missilesRemaining: number,
): void {
  rig.turretGroup.rotation.y = turretYaw;
  rig.gunElevationGroup.rotation.x = turretPitch;
  rig.radarDish.rotation.y = elapsed * 2.4;

  // Barrel recoil kick
  const kick = recoil * 0.42;
  rig.leftBarrel.position.z = -0.2 + kick;
  rig.rightBarrel.position.z = -0.2 + kick * 0.7;

  for (const w of rig.wheels) {
    w.rotation.x = wheelSpin;
  }

  for (let i = 0; i < rig.samPods.length; i++) {
    rig.samPods[i].visible = i < missilesRemaining;
  }
}
