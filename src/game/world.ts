import * as THREE from 'three';
import { ARENA_RADIUS, RUNWAYS, WATER_LEVEL, terrainHeightAt, type RunwayStatusSnapshot } from '../shared/protocol';

export interface WorldHandles {
  group: THREE.Group;
  clouds: THREE.InstancedMesh;
  waterMesh: THREE.Mesh;
  setBaseHealth: (blueRatio: number, redRatio: number) => void;
  setRunwayHealth: (runways: RunwayStatusSnapshot[]) => void;
  update: (elapsed: number, playerPos: THREE.Vector3) => void;
  dispose: () => void;
}

function createProceduralTerrainTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5c6658';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1 + Math.random() * 4;
    const v = 70 + Math.floor(Math.random() * 65);
    ctx.fillStyle = `rgba(${v}, ${v + 6}, ${v - 4}, 0.22)`;
    ctx.fillRect(x, y, r, r);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(96, 96);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createProceduralWaterNormal(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgb(128,128,255)';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 12 + Math.random() * 28;
    const h = 2 + Math.random() * 4;
    const nx = 112 + Math.floor(Math.random() * 32);
    const ny = 112 + Math.floor(Math.random() * 32);
    ctx.fillStyle = `rgba(${nx}, ${ny}, 255, 0.38)`;
    ctx.fillRect(x, y, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(140, 140);
  return tex;
}

function createRunwayTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#252a32';
  ctx.fillRect(0, 0, 256, 1024);

  ctx.fillStyle = '#d4dbe4';
  ctx.fillRect(14, 0, 6, 1024);
  ctx.fillRect(236, 0, 6, 1024);

  for (let y = 40; y < 984; y += 64) {
    ctx.fillRect(124, y, 8, 36);
  }

  for (let x = 28; x < 228; x += 22) {
    ctx.fillRect(x, 16, 12, 48);
    ctx.fillRect(x, 960, 12, 48);
  }

  ctx.fillStyle = '#e5ecf4';
  ctx.font = 'bold 42px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('36', 128, 120);
  ctx.save();
  ctx.translate(128, 905);
  ctx.rotate(Math.PI);
  ctx.fillText('18', 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWorld(scene: THREE.Scene, isSoftwareGl: boolean, maxAnisotropy: number): WorldHandles {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  // Expanded sky dome & lighter atmospheric exponential fog for 33km theater
  const skyColor = new THREE.Color(0x9ec4df);
  scene.background = skyColor;
  scene.fog = new THREE.FogExp2(0xa9cbe2, 0.000042);

  const skyGeo = track(new THREE.SphereGeometry(38000, 32, 20));
  const skyMat = track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x163966) },
        midColor: { value: new THREE.Color(0x6fa6d1) },
        bottomColor: { value: new THREE.Color(0xdbe7f0) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          vec3 col = mix(bottomColor, midColor, smoothstep(-0.04, 0.25, h));
          col = mix(col, topColor, smoothstep(0.22, 0.85, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  // 1. Expanded Procedural Alpine Fjord Terrain Mesh (39km x 39km visual floor)
  const terrainSize = ARENA_RADIUS * 2.38;
  const segs = isSoftwareGl ? 150 : 220;
  const terrainGeo = track(new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs));
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cSand = new THREE.Color(0x9c9278);
  const cForest = new THREE.Color(0x3a543c);
  const cRock = new THREE.Color(0x63686f);
  const cSnow = new THREE.Color(0xeef4fa);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const y = terrainHeightAt(vx, vz);
    posAttr.setY(i, y);

    if (y < 6) {
      tmpColor.copy(cSand);
    } else if (y < 165) {
      tmpColor.copy(cForest).lerp(cRock, Math.max(0, (y - 80) / 95));
    } else if (y < 325) {
      tmpColor.copy(cRock).lerp(cSnow, Math.max(0, (y - 230) / 95));
    } else {
      tmpColor.copy(cSnow);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainTex = track(createProceduralTerrainTexture());
  terrainTex.anisotropy = Math.min(8, maxAnisotropy || 4);

  const terrainMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: terrainTex,
      roughness: 0.9,
      metalness: 0.04,
    }),
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 2. Expanded Fjord Ocean Water Plane
  const waterGeo = track(new THREE.PlaneGeometry(terrainSize, terrainSize, 1, 1));
  waterGeo.rotateX(-Math.PI / 2);
  const waterNorm = track(createProceduralWaterNormal());
  const waterMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x164a6d,
      normalMap: waterNorm,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.16,
      metalness: 0.55,
    }),
  );
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // 3. Multiple Runways (Main Airbases + Forward Airstrips) + Destroyed Crater Overlays
  const runwayTex = track(createRunwayTexture());
  runwayTex.anisotropy = Math.min(8, maxAnisotropy || 4);
  const runwayMat = track(
    new THREE.MeshStandardMaterial({
      map: runwayTex,
      roughness: 0.85,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const craterMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1a1c20,
      roughness: 0.96,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const closedXMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.9,
    }),
  );

  const hangarMat = track(new THREE.MeshStandardMaterial({ color: 0x6b7785, roughness: 0.65, metalness: 0.35 }));
  const hangarGeo = track(new THREE.BoxGeometry(28, 12, 34));
  const siloGeo = track(new THREE.CylinderGeometry(8.5, 8.5, 16, 14));
  const bunkerGeo = track(new THREE.CylinderGeometry(16, 20, 14, 8));
  const towerGlassMat = track(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.8 }));

  const baseGroups: Record<'BLUE' | 'RED', THREE.Group> = {
    BLUE: new THREE.Group(),
    RED: new THREE.Group(),
  };
  const runwayDamageOverlays = new Map<string, THREE.Group>();

  for (const rw of RUNWAYS) {
    const rwGeo = track(new THREE.PlaneGeometry(rw.halfWidth * 1.9, rw.halfLen * 2));
    rwGeo.rotateX(-Math.PI / 2);
    const rwMesh = new THREE.Mesh(rwGeo, runwayMat);
    rwMesh.position.set(rw.x, rw.y + 0.25, rw.z);
    rwMesh.rotation.y = rw.yaw;
    rwMesh.receiveShadow = true;
    group.add(rwMesh);

    // Destroyed Runway Crater + Red X Hazard Overlay (shown when runway HP <= 0)
    const dmgGroup = new THREE.Group();
    dmgGroup.position.set(rw.x, rw.y + 0.42, rw.z);
    dmgGroup.rotation.y = rw.yaw;
    dmgGroup.visible = false;

    for (let c = -2; c <= 2; c++) {
      const crater = new THREE.Mesh(track(new THREE.CircleGeometry(18 + (Math.abs(c) % 2) * 5, 14).rotateX(-Math.PI / 2)), craterMat);
      crater.position.set((c % 2) * 10, 0.05, c * (rw.halfLen * 0.32));
      dmgGroup.add(crater);
    }
    for (const zSign of [-1, 0, 1]) {
      const xBarA = new THREE.Mesh(track(new THREE.BoxGeometry(44, 0.45, 5)), closedXMat);
      xBarA.position.set(0, 0.25, zSign * rw.halfLen * 0.48);
      xBarA.rotation.y = Math.PI / 4;
      const xBarB = new THREE.Mesh(track(new THREE.BoxGeometry(44, 0.45, 5)), closedXMat);
      xBarB.position.set(0, 0.25, zSign * rw.halfLen * 0.48);
      xBarB.rotation.y = -Math.PI / 4;
      dmgGroup.add(xBarA, xBarB);
    }
    group.add(dmgGroup);
    runwayDamageOverlays.set(rw.id, dmgGroup);

    const teamAccent = rw.team === 'BLUE' ? 0x38bdf8 : 0xf43f5e;
    const accentMat = track(
      new THREE.MeshStandardMaterial({
        color: teamAccent,
        emissive: teamAccent,
        emissiveIntensity: 0.45,
        roughness: 0.4,
      }),
    );

    if (rw.isMain) {
      const complex = baseGroups[rw.team];
      complex.position.set(rw.x + 88, rw.y, rw.z);
      group.add(complex);

      for (let i = 0; i < 3; i++) {
        const h = new THREE.Mesh(hangarGeo, hangarMat);
        h.position.set(0, 6, -110 + i * 85);
        h.castShadow = !isSoftwareGl;
        h.receiveShadow = true;
        complex.add(h);
      }

      const bunker = new THREE.Mesh(bunkerGeo, hangarMat);
      bunker.position.set(32, 7, 0);
      bunker.castShadow = !isSoftwareGl;
      const beaconRing = new THREE.Mesh(track(new THREE.TorusGeometry(13, 1.2, 8, 24)), accentMat);
      beaconRing.rotation.x = Math.PI / 2;
      beaconRing.position.set(32, 14.5, 0);

      const fuelMat = track(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.5, metalness: 0.3 }));
      const silo1 = new THREE.Mesh(siloGeo, fuelMat);
      silo1.position.set(28, 8, -46);
      const silo2 = new THREE.Mesh(siloGeo, fuelMat);
      silo2.position.set(28, 8, 46);
      complex.add(bunker, beaconRing, silo1, silo2);
    } else {
      const fwdHangar = new THREE.Mesh(hangarGeo, hangarMat);
      fwdHangar.position.set(rw.x + 70, rw.y + 6, rw.z);
      fwdHangar.castShadow = !isSoftwareGl;
      const fwdPad = new THREE.Mesh(track(new THREE.BoxGeometry(16, 4, 24)), accentMat);
      fwdPad.position.set(rw.x + 70, rw.y + 2, rw.z + 45);
      group.add(fwdHangar, fwdPad);
    }

    const towerStem = new THREE.Mesh(track(new THREE.CylinderGeometry(3.2, 4.4, 34, 8)), hangarMat);
    towerStem.position.set(rw.x - 70, rw.y + 17, rw.z - 40);
    const towerCab = new THREE.Mesh(track(new THREE.CylinderGeometry(7.2, 5.2, 6, 8)), towerGlassMat);
    towerCab.position.set(rw.x - 70, rw.y + 36, rw.z - 40);
    group.add(towerStem, towerCab);
  }

  // 4. Instanced Pine Groves Across Expanded 33km Map
  const treeCount = 380;
  const treeGeo = track(new THREE.ConeGeometry(9, 32, 7));
  treeGeo.translate(0, 16, 0);
  const treeMat = track(new THREE.MeshStandardMaterial({ color: 0x2f4d35, roughness: 0.88, metalness: 0.02 }));
  const trees = new THREE.InstancedMesh(treeGeo, treeMat, treeCount);
  const dummy = new THREE.Object3D();
  const treeColor = new THREE.Color();
  let placed = 0;
  let attempts = 0;
  while (placed < treeCount && attempts < 4000) {
    attempts++;
    const tx = (Math.random() - 0.5) * 28000;
    const tz = (Math.random() - 0.5) * 28000;
    const nearRunway = RUNWAYS.some((rw) => Math.abs(tx - rw.x) < 200 && Math.abs(tz - rw.z) < rw.halfLen + 120);
    if (nearRunway) continue;
    const ty = terrainHeightAt(tx, tz);
    if (ty > 14 && ty < 155) {
      dummy.position.set(tx, ty - 0.5, tz);
      const s = 0.78 + Math.random() * 0.72;
      dummy.scale.set(s, s * (0.85 + Math.random() * 0.4), s);
      dummy.rotation.y = Math.random() * Math.PI * 2;
      dummy.updateMatrix();
      trees.setMatrixAt(placed, dummy.matrix);
      treeColor.setHSL(0.32 + (Math.random() - 0.5) * 0.04, 0.28, 0.22 + Math.random() * 0.08);
      trees.setColorAt(placed, treeColor);
      placed++;
    }
  }
  trees.count = placed;
  trees.instanceMatrix.needsUpdate = true;
  if (trees.instanceColor) trees.instanceColor.needsUpdate = true;
  trees.computeBoundingSphere();
  group.add(trees);

  // 5. High-Altitude Volumetric Cloud Deck (Expanded across 33km theater)
  const cloudCount = 320;
  const cloudGeo = track(new THREE.IcosahedronGeometry(1, 1));
  const cloudMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4f8fc,
      roughness: 0.96,
      metalness: 0.0,
      transparent: true,
      opacity: 0.76,
    }),
  );
  const clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudCount);
  for (let i = 0; i < cloudCount; i++) {
    const cx = (Math.random() - 0.5) * 38000;
    const cz = (Math.random() - 0.5) * 38000;
    const cy = 880 + Math.random() * 1450;
    dummy.position.set(cx, cy, cz);
    dummy.rotation.set(0, Math.random() * Math.PI, 0);
    dummy.scale.set(
      170 + Math.random() * 240,
      36 + Math.random() * 52,
      130 + Math.random() * 200,
    );
    dummy.updateMatrix();
    clouds.setMatrixAt(i, dummy.matrix);
  }
  clouds.instanceMatrix.needsUpdate = true;
  clouds.computeBoundingSphere();
  group.add(clouds);

  scene.add(group);

  return {
    group,
    clouds,
    waterMesh,
    setBaseHealth: (blueRatio: number, redRatio: number) => {
      baseGroups.BLUE.scale.y = Math.max(0.22, blueRatio);
      baseGroups.RED.scale.y = Math.max(0.22, redRatio);
    },
    setRunwayHealth: (runways: RunwayStatusSnapshot[]) => {
      for (const rw of runways) {
        const overlay = runwayDamageOverlays.get(rw.id);
        if (overlay) {
          overlay.visible = rw.hp <= 0;
        }
      }
    },
    update: (elapsed: number, playerPos: THREE.Vector3) => {
      waterNorm.offset.set(elapsed * 0.015, elapsed * 0.01);
      skyDome.position.set(playerPos.x, 0, playerPos.z);
    },
    dispose: () => {
      scene.remove(group);
      for (const d of disposables) d.dispose();
    },
  };
}
