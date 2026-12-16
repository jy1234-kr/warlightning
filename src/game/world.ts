import * as THREE from 'three';
import {
  ARENA_RADIUS,
  WATER_LEVEL,
  getMapRunways,
  getMapSpec,
  terrainHeightAt,
  type FacilitySnapshot,
  type MapId,
  type RunwayStatusSnapshot,
  type SectorSnapshot,
} from '../shared/protocol';

export interface WorldHandles {
  mapId: MapId;
  group: THREE.Group;
  clouds: THREE.InstancedMesh;
  waterMesh: THREE.Mesh;
  setBaseHealth: (blueRatio: number, redRatio: number) => void;
  setRunwayHealth: (runways: RunwayStatusSnapshot[]) => void;
  setFacilities: (facilities: FacilitySnapshot[]) => void;
  setSectors: (sectors: SectorSnapshot[]) => void;
  update: (elapsed: number, playerPos: THREE.Vector3) => void;
  dispose: () => void;
}

function createProceduralTerrainTexture(mapId: MapId): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle =
    mapId === 'DESERT' ? '#a68c64' : mapId === 'URBAN' ? '#565d63' : '#5c6658';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1 + Math.random() * 4.5;
    const v = mapId === 'DESERT' ? 140 + Math.floor(Math.random() * 50) : 65 + Math.floor(Math.random() * 70);
    ctx.fillStyle =
      mapId === 'DESERT'
        ? `rgba(${v}, ${Math.round(v * 0.82)}, ${Math.round(v * 0.56)}, 0.25)`
        : `rgba(${v}, ${v + 8}, ${v - 6}, 0.24)`;
    ctx.fillRect(x, y, r, r);
  }

  if (mapId === 'URBAN') {
    ctx.strokeStyle = 'rgba(30, 38, 46, 0.35)';
    ctx.lineWidth = 3;
    for (let g = 0; g < 512; g += 64) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, g);
      ctx.lineTo(512, g);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(110, 110);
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

function createRunwayTexture(isCarrier = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isCarrier ? '#2b323b' : '#252a32';
  ctx.fillRect(0, 0, 256, 1024);

  ctx.fillStyle = isCarrier ? '#f59e0b' : '#d4dbe4';
  ctx.fillRect(14, 0, 6, 1024);
  ctx.fillRect(236, 0, 6, 1024);

  ctx.fillStyle = '#e5ecf4';
  for (let y = 40; y < 984; y += 64) {
    ctx.fillRect(124, y, 8, 36);
  }

  if (isCarrier) {
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(46, 120, 6, 760);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(20, 960, 216, 18);
  } else {
    for (let x = 28; x < 228; x += 22) {
      ctx.fillRect(x, 16, 12, 48);
      ctx.fillRect(x, 960, 12, 48);
    }
    ctx.font = 'bold 42px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('36', 128, 120);
    ctx.save();
    ctx.translate(128, 905);
    ctx.rotate(Math.PI);
    ctx.fillText('18', 0, 0);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWorld(
  scene: THREE.Scene,
  mapId: MapId,
  isSoftwareGl: boolean,
  maxAnisotropy: number,
): WorldHandles {
  const mapSpec = getMapSpec(mapId);
  const runways = getMapRunways(mapId);
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  scene.background = new THREE.Color(mapSpec.skyColor);
  scene.fog = new THREE.FogExp2(mapSpec.fogColor, mapId === 'DESERT' ? 0.000048 : 0.000038);

  const skyGeo = track(new THREE.SphereGeometry(38000, 32, 20));
  const skyMat = track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(mapId === 'DESERT' ? 0x3b5978 : 0x163966) },
        midColor: { value: new THREE.Color(mapSpec.skyColor) },
        bottomColor: { value: new THREE.Color(mapSpec.fogColor) },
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

  // 1. Biome Terrain Mesh
  const terrainSize = ARENA_RADIUS * 2.38;
  const segs = isSoftwareGl ? 140 : 210;
  const terrainGeo = track(new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs));
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cLow = new THREE.Color(
    mapId === 'DESERT' ? 0xc2a878 : mapId === 'URBAN' ? 0x5c636b : mapId === 'ISLAND' ? 0x9e9a75 : 0x9c9278,
  );
  const cMid = new THREE.Color(
    mapId === 'DESERT'
      ? 0xb5915b
      : mapId === 'URBAN'
        ? 0x4b5563
        : mapId === 'ISLAND'
          ? 0x35613b
          : 0x3a543c,
  );
  const cRock = new THREE.Color(mapId === 'DESERT' ? 0x8a6544 : 0x63686f);
  const cHigh = new THREE.Color(mapId === 'DESERT' ? 0xa37c52 : 0xeef4fa);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const y = terrainHeightAt(vx, vz, mapId);
    posAttr.setY(i, y);

    if (y < 8) {
      tmpColor.copy(cLow);
    } else if (y < 165) {
      tmpColor.copy(cMid).lerp(cRock, Math.max(0, (y - 80) / 95));
    } else if (y < 325) {
      tmpColor.copy(cRock).lerp(cHigh, Math.max(0, (y - 230) / 95));
    } else {
      tmpColor.copy(cHigh);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainTex = track(createProceduralTerrainTexture(mapId));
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

  // 2. Ocean / River Water Plane
  const waterGeo = track(new THREE.PlaneGeometry(terrainSize, terrainSize, 1, 1));
  waterGeo.rotateX(-Math.PI / 2);
  const waterNorm = track(createProceduralWaterNormal());
  const waterMat = track(
    new THREE.MeshStandardMaterial({
      color: mapId === 'ISLAND' ? 0x166580 : 0x164a6d,
      normalMap: waterNorm,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.16,
      metalness: 0.55,
    }),
  );
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = mapSpec.waterLevel;
  waterMesh.visible = mapSpec.hasWater;
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // 3. Runways & Carrier Decks + Crater Overlays
  const runwayTex = track(createRunwayTexture(false));
  const carrierTex = track(createRunwayTexture(true));
  runwayTex.anisotropy = Math.min(8, maxAnisotropy || 4);
  carrierTex.anisotropy = Math.min(8, maxAnisotropy || 4);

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
  const carrierDeckMat = track(
    new THREE.MeshStandardMaterial({
      map: carrierTex,
      roughness: 0.78,
      metalness: 0.25,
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
    new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.9 }),
  );

  const runwayDamageOverlays = new Map<string, THREE.Group>();

  for (const rw of runways) {
    if (!rw.isCarrier) {
      const rwGeo = track(new THREE.PlaneGeometry(rw.halfWidth * 1.9, rw.halfLen * 2));
      rwGeo.rotateX(-Math.PI / 2);
      const rwMesh = new THREE.Mesh(rwGeo, runwayMat);
      rwMesh.position.set(rw.x, rw.y + 0.25, rw.z);
      rwMesh.rotation.y = rw.yaw;
      rwMesh.receiveShadow = true;
      group.add(rwMesh);
    }

    const dmgGroup = new THREE.Group();
    dmgGroup.position.set(rw.x, rw.y + 0.48, rw.z);
    dmgGroup.rotation.y = rw.yaw;
    dmgGroup.visible = false;

    for (let c = -2; c <= 2; c++) {
      const crater = new THREE.Mesh(
        track(new THREE.CircleGeometry(16 + (Math.abs(c) % 2) * 5, 14).rotateX(-Math.PI / 2)),
        craterMat,
      );
      crater.position.set((c % 2) * 8, 0.05, c * (rw.halfLen * 0.3));
      dmgGroup.add(crater);
    }
    for (const zSign of [-1, 0, 1]) {
      const xBarA = new THREE.Mesh(track(new THREE.BoxGeometry(40, 0.45, 5)), closedXMat);
      xBarA.position.set(0, 0.25, zSign * rw.halfLen * 0.46);
      xBarA.rotation.y = Math.PI / 4;
      const xBarB = new THREE.Mesh(track(new THREE.BoxGeometry(40, 0.45, 5)), closedXMat);
      xBarB.position.set(0, 0.25, zSign * rw.halfLen * 0.46);
      xBarB.rotation.y = -Math.PI / 4;
      dmgGroup.add(xBarA, xBarB);
    }
    group.add(dmgGroup);
    runwayDamageOverlays.set(rw.id, dmgGroup);
  }

  // 4. Dynamic Facilities Container (Airbases, Hangars, Towers, Radar, Fuel, AA, Carriers, Fleets)
  const facilityMeshes = new Map<string, THREE.Group>();
  const rotatingRadars: THREE.Object3D[] = [];
  const sectorMeshes = new Map<string, { ring: THREE.Mesh; mat: THREE.MeshBasicMaterial }>();

  const steelMat = track(new THREE.MeshStandardMaterial({ color: 0x6b7785, roughness: 0.6, metalness: 0.4 }));
  const hullDarkMat = track(new THREE.MeshStandardMaterial({ color: 0x3b444f, roughness: 0.55, metalness: 0.5 }));
  const fuelMat = track(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.42, metalness: 0.35 }));
  const glassMat = track(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.8 }));
  const radarDishMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.45 }));

  const buildFacilityMesh = (fac: FacilitySnapshot): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(fac.x, fac.y, fac.z);
    g.rotation.y = fac.yaw;
    const teamColor = fac.team === 'BLUE' ? 0x38bdf8 : 0xf43f5e;
    const teamMat = track(
      new THREE.MeshStandardMaterial({
        color: teamColor,
        emissive: teamColor,
        emissiveIntensity: 0.42,
        roughness: 0.4,
      }),
    );

    if (fac.kind === 'CARRIER') {
      // Full-scale Aircraft Carrier matching runway deck dimensions (520m x 68m)
      const hull = new THREE.Mesh(track(new THREE.BoxGeometry(58, 19, 495)), hullDarkMat);
      hull.position.set(0, 9.5, 0);
      const deck = new THREE.Mesh(track(new THREE.BoxGeometry(68, 2.2, 520)), carrierDeckMat);
      deck.position.set(0, 18.2, 0);
      deck.receiveShadow = true;
      const island = new THREE.Mesh(track(new THREE.BoxGeometry(11, 24, 52)), steelMat);
      island.position.set(27, 30, -30);
      const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(1.2, 2.2, 18, 8)), teamMat);
      mast.position.set(27, 48, -32);
      const radarBar = new THREE.Mesh(track(new THREE.BoxGeometry(12, 1.4, 2)), radarDishMat);
      radarBar.position.set(27, 54, -32);
      rotatingRadars.push(radarBar);
      g.add(hull, deck, island, mast, radarBar);
    } else if (fac.kind === 'FLEET') {
      // Aegis Destroyer / Frigate (150m hull)
      const hull = new THREE.Mesh(track(new THREE.BoxGeometry(20, 9, 148)), hullDarkMat);
      hull.position.set(0, 4.5, 0);
      const bridge = new THREE.Mesh(track(new THREE.BoxGeometry(14, 13, 38)), steelMat);
      bridge.position.set(0, 14, -14);
      const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(1.5, 3.0, 16, 6)), teamMat);
      mast.position.set(0, 26, -12);
      const dish = new THREE.Mesh(track(new THREE.BoxGeometry(9, 1.2, 1.5)), radarDishMat);
      dish.position.set(0, 32, -12);
      rotatingRadars.push(dish);
      g.add(hull, bridge, mast, dish);
    } else if (fac.kind === 'HANGAR') {
      for (let i = -1; i <= 1; i++) {
        const box = new THREE.Mesh(track(new THREE.BoxGeometry(30, 13, 34)), steelMat);
        box.position.set(0, 6.5, i * 44);
        box.castShadow = !isSoftwareGl;
        g.add(box);
      }
      const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(31, 1.5, 120)), teamMat);
      stripe.position.set(0, 13.5, 0);
      g.add(stripe);
    } else if (fac.kind === 'TOWER') {
      const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(3.6, 5.0, 38, 8)), steelMat);
      stem.position.y = 19;
      const cab = new THREE.Mesh(track(new THREE.CylinderGeometry(8.2, 5.8, 7, 8)), glassMat);
      cab.position.y = 40;
      const beacon = new THREE.Mesh(track(new THREE.SphereGeometry(2.2, 8, 8)), teamMat);
      beacon.position.y = 46;
      g.add(stem, cab, beacon);
    } else if (fac.kind === 'RADAR') {
      const base = new THREE.Mesh(track(new THREE.CylinderGeometry(10, 13, 12, 8)), steelMat);
      base.position.y = 6;
      const dish = new THREE.Mesh(track(new THREE.BoxGeometry(18, 9, 2.4)), radarDishMat);
      dish.position.y = 19;
      rotatingRadars.push(dish);
      const ring = new THREE.Mesh(track(new THREE.TorusGeometry(11, 1.0, 6, 18)), teamMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 12.2;
      g.add(base, dish, ring);
    } else if (fac.kind === 'FUEL_DEPOT') {
      for (let x = -1; x <= 1; x += 2) {
        for (let z = -1; z <= 1; z += 2) {
          const tank = new THREE.Mesh(track(new THREE.CylinderGeometry(9.5, 9.5, 16, 14)), fuelMat);
          tank.position.set(x * 16, 8, z * 16);
          g.add(tank);
        }
      }
      const trim = new THREE.Mesh(track(new THREE.BoxGeometry(46, 2, 46)), teamMat);
      trim.position.y = 1.2;
      g.add(trim);
    } else if (fac.kind === 'AA_SITE') {
      const pad = new THREE.Mesh(track(new THREE.CylinderGeometry(14, 16, 3.5, 8)), hullDarkMat);
      pad.position.y = 1.8;
      const launcher = new THREE.Mesh(track(new THREE.BoxGeometry(7, 6, 11)), teamMat);
      launcher.position.y = 6.5;
      launcher.rotation.x = 0.45;
      g.add(pad, launcher);
    } else if (fac.kind === 'COMMAND' || fac.kind === 'AIRBASE' || fac.kind === 'GROUND_BASE') {
      const bunker = new THREE.Mesh(track(new THREE.CylinderGeometry(20, 25, 15, 8)), steelMat);
      bunker.position.y = 7.5;
      const ring = new THREE.Mesh(track(new THREE.TorusGeometry(16, 1.6, 8, 24)), teamMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 15.5;
      g.add(bunker, ring);
    }

    return g;
  };

  // 5. Biome Landmarks (Urban Skyscrapers, Trees, Desert Rocks, Machinery, Infantry)
  const dummy = new THREE.Object3D();
  if (mapId === 'URBAN') {
    const bldgCount = 280;
    const bldgGeo = track(new THREE.BoxGeometry(1, 1, 1));
    bldgGeo.translate(0, 0.5, 0);
    const bldgMat = track(
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.4 }),
    );
    const bldgs = new THREE.InstancedMesh(bldgGeo, bldgMat, bldgCount);
    const bColor = new THREE.Color();
    let placed = 0;
    let attempts = 0;
    while (placed < bldgCount && attempts < 2800) {
      attempts++;
      const bx = (Math.random() - 0.5) * 14000;
      const bz = (Math.random() - 0.5) * 12000;
      const nearRw = runways.some((rw) => Math.abs(bx - rw.x) < 420 && Math.abs(bz - rw.z) < rw.halfLen + 260);
      if (nearRw) continue;
      const by = terrainHeightAt(bx, bz, mapId);
      if (by < 6) continue;
      dummy.position.set(bx, by - 1, bz);
      const w = 36 + Math.random() * 58;
      const h = 45 + Math.random() * 195;
      dummy.scale.set(w, h, w);
      dummy.rotation.y = (Math.floor(Math.random() * 4) * Math.PI) / 2;
      dummy.updateMatrix();
      bldgs.setMatrixAt(placed, dummy.matrix);
      bColor.setHSL(0.58, 0.14, 0.3 + Math.random() * 0.25);
      bldgs.setColorAt(placed, bColor);
      placed++;
    }
    bldgs.count = placed;
    bldgs.instanceMatrix.needsUpdate = true;
    if (bldgs.instanceColor) bldgs.instanceColor.needsUpdate = true;
    group.add(bldgs);
  } else if (mapId !== 'NAVAL') {
    const treeCount = mapId === 'DESERT' ? 160 : 380;
    const treeGeo =
      mapId === 'DESERT'
        ? track(new THREE.DodecahedronGeometry(14, 0))
        : track(new THREE.ConeGeometry(9, 32, 7).translate(0, 16, 0));
    const treeMat = track(
      new THREE.MeshStandardMaterial({
        color: mapId === 'DESERT' ? 0x8f6b47 : 0x2f4d35,
        roughness: 0.9,
        metalness: 0.02,
      }),
    );
    const trees = new THREE.InstancedMesh(treeGeo, treeMat, treeCount);
    const treeColor = new THREE.Color();
    let placed = 0;
    let attempts = 0;
    while (placed < treeCount && attempts < 4000) {
      attempts++;
      const tx = (Math.random() - 0.5) * 26000;
      const tz = (Math.random() - 0.5) * 26000;
      const nearRw = runways.some((rw) => Math.abs(tx - rw.x) < 250 && Math.abs(tz - rw.z) < rw.halfLen + 160);
      if (nearRw) continue;
      const ty = terrainHeightAt(tx, tz, mapId);
      if (ty > 10 && ty < 220) {
        dummy.position.set(tx, ty - 0.5, tz);
        const s = 0.8 + Math.random() * 0.9;
        dummy.scale.set(s, s * (0.85 + Math.random() * 0.4), s);
        dummy.rotation.y = Math.random() * Math.PI * 2;
        dummy.updateMatrix();
        trees.setMatrixAt(placed, dummy.matrix);
        treeColor.setHSL(mapId === 'DESERT' ? 0.08 : 0.32, 0.28, 0.24 + Math.random() * 0.1);
        trees.setColorAt(placed, treeColor);
        placed++;
      }
    }
    trees.count = placed;
    trees.instanceMatrix.needsUpdate = true;
    if (trees.instanceColor) trees.instanceColor.needsUpdate = true;
    group.add(trees);
  }

  // Instanced Machinery & Infantry around ground bases
  const landRunways = runways.filter((r) => !r.isCarrier);
  if (landRunways.length > 0) {
    const crateMesh = new THREE.InstancedMesh(
      track(new THREE.BoxGeometry(3.8, 3.2, 4.6)),
      track(new THREE.MeshStandardMaterial({ color: 0x4a5568, roughness: 0.72, metalness: 0.45 })),
      100,
    );
    let cPlaced = 0;
    for (const rw of landRunways) {
      for (let i = 0; i < 25 && cPlaced < 100; i++) {
        const ox = rw.x + (Math.random() - 0.5) * 200 + 75;
        const oz = rw.z + (Math.random() - 0.5) * 320;
        dummy.position.set(ox, terrainHeightAt(ox, oz, mapId) + 1.6, oz);
        dummy.rotation.y = Math.random() * Math.PI;
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        crateMesh.setMatrixAt(cPlaced++, dummy.matrix);
      }
    }
    crateMesh.count = cPlaced;
    crateMesh.instanceMatrix.needsUpdate = true;
    group.add(crateMesh);
  }

  // 6. Volumetric Cloud Deck
  const cloudCount = 300;
  const cloudGeo = track(new THREE.IcosahedronGeometry(1, 1));
  const cloudMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4f8fc,
      roughness: 0.96,
      metalness: 0.0,
      transparent: true,
      opacity: 0.74,
    }),
  );
  const clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudCount);
  for (let i = 0; i < cloudCount; i++) {
    dummy.position.set((Math.random() - 0.5) * 38000, 920 + Math.random() * 1450, (Math.random() - 0.5) * 38000);
    dummy.rotation.set(0, Math.random() * Math.PI, 0);
    dummy.scale.set(170 + Math.random() * 240, 36 + Math.random() * 52, 130 + Math.random() * 200);
    dummy.updateMatrix();
    clouds.setMatrixAt(i, dummy.matrix);
  }
  clouds.instanceMatrix.needsUpdate = true;
  clouds.computeBoundingSphere();
  group.add(clouds);

  scene.add(group);

  return {
    mapId,
    group,
    clouds,
    waterMesh,
    setBaseHealth: (_blueRatio: number, _redRatio: number) => {},
    setRunwayHealth: (runwaysSnap: RunwayStatusSnapshot[]) => {
      for (const rw of runwaysSnap) {
        const overlay = runwayDamageOverlays.get(rw.id);
        if (overlay) overlay.visible = rw.hp <= 0;
      }
    },
    setFacilities: (facilities: FacilitySnapshot[]) => {
      for (const fac of facilities) {
        if (fac.kind === 'RUNWAY') continue;
        let meshGroup = facilityMeshes.get(fac.id);
        if (!meshGroup) {
          meshGroup = buildFacilityMesh(fac);
          facilityMeshes.set(fac.id, meshGroup);
          group.add(meshGroup);
        }
        if (fac.destroyed) {
          meshGroup.scale.y = 0.18;
          meshGroup.position.y = fac.y - (fac.kind === 'CARRIER' ? 14 : 2);
        } else {
          meshGroup.scale.y = 1.0;
          meshGroup.position.y = fac.y;
        }
      }
    },
    setSectors: (sectors: SectorSnapshot[]) => {
      for (const sec of sectors) {
        let entry = sectorMeshes.get(sec.id);
        if (!entry) {
          const mat = track(
            new THREE.MeshBasicMaterial({
              color: 0xfbbf24,
              transparent: true,
              opacity: 0.22,
              side: THREE.DoubleSide,
              depthWrite: false,
            }),
          );
          const geo = track(new THREE.CylinderGeometry(sec.radius, sec.radius, 1800, 32, 1, true));
          const ring = new THREE.Mesh(geo, mat);
          ring.position.set(sec.x, sec.y, sec.z);
          group.add(ring);
          entry = { ring, mat };
          sectorMeshes.set(sec.id, entry);
        }
        if (sec.owner === 'BLUE') {
          entry.mat.color.setHex(0x38bdf8);
          entry.mat.opacity = 0.25;
        } else if (sec.owner === 'RED') {
          entry.mat.color.setHex(0xf43f5e);
          entry.mat.opacity = 0.25;
        } else {
          entry.mat.color.setHex(0xfbbf24);
          entry.mat.opacity = 0.16;
        }
      }
    },
    update: (elapsed: number, playerPos: THREE.Vector3) => {
      waterNorm.offset.set(elapsed * 0.015, elapsed * 0.01);
      skyDome.position.set(playerPos.x, 0, playerPos.z);
      for (const r of rotatingRadars) {
        r.rotation.y = elapsed * 1.4;
      }
    },
    dispose: () => {
      scene.remove(group);
      for (const d of disposables) d.dispose();
    },
  };
}
