import * as THREE from 'three';
import {
  ARENA_RADIUS,
  getMapRunways,
  getMapSpec,
  terrainHeightAt,
  type FacilitySnapshot,
  type MapId,
  type RunwayStatusSnapshot,
  type SectorSnapshot,
  type TimeOfDay,
  type WeatherMode,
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
  setEnvironment: (weather: WeatherMode, timeOfDay: TimeOfDay) => void;
  update: (elapsed: number, playerPos: THREE.Vector3) => void;
  dispose: () => void;
}

function createProceduralTerrainTexture(mapId: MapId): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle =
    mapId === 'DESERT' ? '#ab8e62' : mapId === 'URBAN' ? '#515860' : '#586452';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 8500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1 + Math.random() * 4.2;
    const v =
      mapId === 'DESERT'
        ? 142 + Math.floor(Math.random() * 54)
        : 60 + Math.floor(Math.random() * 72);
    ctx.fillStyle =
      mapId === 'DESERT'
        ? `rgba(${v}, ${Math.round(v * 0.81)}, ${Math.round(v * 0.55)}, 0.28)`
        : `rgba(${v}, ${v + 10}, ${v - 6}, 0.25)`;
    ctx.fillRect(x, y, r, r);
  }

  if (mapId === 'DESERT') {
    ctx.strokeStyle = 'rgba(130, 96, 56, 0.22)';
    ctx.lineWidth = 2;
    for (let y = 16; y < 512; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(170, y + 12, 340, y - 12, 512, y);
      ctx.stroke();
    }
  } else if (mapId === 'URBAN') {
    ctx.fillStyle = 'rgba(34, 42, 50, 0.35)';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 4;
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
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.16)';
    ctx.lineWidth = 1.2;
    for (let g = 32; g < 512; g += 64) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, 512);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(130, 130);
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

  for (let i = 0; i < 1100; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 10 + Math.random() * 32;
    const h = 2 + Math.random() * 4.5;
    const nx = 108 + Math.floor(Math.random() * 40);
    const ny = 108 + Math.floor(Math.random() * 40);
    ctx.fillStyle = `rgba(${nx}, ${ny}, 255, 0.42)`;
    ctx.fillRect(x, y, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(160, 160);
  return tex;
}

function createRunwayTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Weathered asphalt gradient
  ctx.fillStyle = '#262b33';
  ctx.fillRect(0, 0, 512, 1024);

  for (let i = 0; i < 2400; i++) {
    const v = 32 + Math.floor(Math.random() * 18);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.35)`;
    ctx.fillRect(Math.random() * 512, Math.random() * 1024, 3, 5);
  }

  // Rubber tire skid marks at both touchdown zones
  ctx.fillStyle = 'rgba(10, 12, 16, 0.52)';
  ctx.fillRect(156, 130, 68, 175);
  ctx.fillRect(288, 130, 68, 175);
  ctx.fillRect(156, 720, 68, 175);
  ctx.fillRect(288, 720, 68, 175);

  // Edge stripes
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(22, 0, 10, 1024);
  ctx.fillRect(480, 0, 10, 1024);

  // Centerline dashes
  for (let y = 165; y < 860; y += 64) {
    ctx.fillRect(250, y, 12, 36);
  }

  // Threshold piano keys & Aiming Point bars
  for (let x = 48; x < 464; x += 36) {
    if (Math.abs(x - 246) < 28) continue;
    ctx.fillRect(x, 18, 18, 58);
    ctx.fillRect(x, 948, 18, 58);
  }
  ctx.fillRect(138, 196, 36, 48);
  ctx.fillRect(338, 196, 36, 48);
  ctx.fillRect(138, 780, 36, 48);
  ctx.fillRect(338, 780, 36, 48);

  // Runway numbers
  ctx.font = 'bold 54px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('36L', 256, 132);
  ctx.save();
  ctx.translate(256, 892);
  ctx.rotate(Math.PI);
  ctx.fillText('18R', 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCarrierDeckTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Non-skid naval flight deck steel gray
  ctx.fillStyle = '#2b323c';
  ctx.fillRect(0, 0, 512, 1024);

  for (let i = 0; i < 2600; i++) {
    const v = 35 + Math.floor(Math.random() * 20);
    ctx.fillStyle = `rgba(${v},${v + 3},${v + 7},0.34)`;
    ctx.fillRect(Math.random() * 512, Math.random() * 1024, 4, 6);
  }

  // Deck edge yellow/white safety markings
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(24, 24, 8, 976);
  ctx.fillRect(480, 24, 8, 976);

  // Angled landing runway corridor (tilted ~9 deg to port aft->fwd)
  ctx.save();
  ctx.translate(220, 560);
  ctx.rotate(-0.145);
  ctx.fillStyle = 'rgba(20, 24, 30, 0.55)';
  ctx.fillRect(-108, -420, 216, 840);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(-104, -415, 7, 830);
  ctx.fillRect(97, -415, 7, 830);
  ctx.fillStyle = '#fbbf24';
  for (let y = -380; y < 390; y += 54) {
    ctx.fillRect(-4, y, 8, 30);
  }
  // Touchdown foul line & red stern ramp warning bar
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(-100, 395, 200, 18);
  ctx.restore();

  // Dual Bow Catapult tracks
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(184, 34, 6, 340);
  ctx.fillRect(306, 34, 6, 340);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(174, 34, 4, 340);
  ctx.fillRect(318, 34, 4, 340);

  // Bow Hull Number '76'
  ctx.fillStyle = 'rgba(248, 250, 252, 0.82)';
  ctx.font = 'bold 64px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('76', 250, 145);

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
  scene.fog = new THREE.FogExp2(mapSpec.fogColor, mapId === 'DESERT' ? 0.000032 : 0.000024);

  const skyGeo = track(new THREE.SphereGeometry(ARENA_RADIUS * 1.68, 32, 20));
  const skyMat = track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(mapId === 'DESERT' ? 0x3b5978 : 0x143662) },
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

  // 1. High-Resolution Biome Terrain Mesh
  const terrainSize = ARENA_RADIUS * 2.38;
  const segs = isSoftwareGl ? 170 : 256;
  const terrainGeo = track(new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs));
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cLow = new THREE.Color(
    mapId === 'DESERT' ? 0xc6ac7c : mapId === 'URBAN' ? 0x5c636b : mapId === 'ISLAND' ? 0xa39e79 : 0x9f9478,
  );
  const cMid = new THREE.Color(
    mapId === 'DESERT'
      ? 0xb5915b
      : mapId === 'URBAN'
        ? 0x4b5563
        : mapId === 'ISLAND'
          ? 0x35643b
          : 0x3a573d,
  );
  const cRock = new THREE.Color(mapId === 'DESERT' ? 0x8a6544 : 0x626871);
  const cHigh = new THREE.Color(mapId === 'DESERT' ? 0xa67e54 : 0xf1f6fb);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const y = terrainHeightAt(vx, vz, mapId);
    posAttr.setY(i, y);

    if (y < 7) {
      tmpColor.copy(cLow);
    } else if (y < 165) {
      tmpColor.copy(cMid).lerp(cRock, Math.max(0, (y - 78) / 96));
    } else if (y < 325) {
      tmpColor.copy(cRock).lerp(cHigh, Math.max(0, (y - 225) / 100));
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
      color: mapId === 'ISLAND' ? 0x166985 : 0x154b70,
      normalMap: waterNorm,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.14,
      metalness: 0.58,
    }),
  );
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = mapSpec.waterLevel;
  waterMesh.visible = mapSpec.hasWater;
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // 3. Elevated Concrete Runways + Parallel Taxiways + Lighting + Crater Overlays
  const runwayTex = track(createRunwayTexture());
  const carrierTex = track(createCarrierDeckTexture());
  runwayTex.anisotropy = Math.min(8, maxAnisotropy || 4);
  carrierTex.anisotropy = Math.min(8, maxAnisotropy || 4);

  const concretePadMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x47505c,
      roughness: 0.88,
      metalness: 0.08,
    }),
  );
  const taxiwayMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x333a44,
      roughness: 0.86,
      metalness: 0.06,
    }),
  );
  const runwayMat = track(
    new THREE.MeshStandardMaterial({
      map: runwayTex,
      roughness: 0.84,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const carrierDeckMat = track(
    new THREE.MeshStandardMaterial({
      map: carrierTex,
      roughness: 0.72,
      metalness: 0.28,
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

  const edgeLightMat = track(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  const threshLightMat = track(new THREE.MeshBasicMaterial({ color: 0x34d399 }));
  const endLightMat = track(new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
  const approachStrobes: THREE.Mesh[] = [];
  const strobeMat = track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const runwayDamageOverlays = new Map<string, THREE.Group>();

  for (const rw of runways) {
    if (!rw.isCarrier) {
      const rwGroup = new THREE.Group();
      rwGroup.position.set(rw.x, rw.y, rw.z);
      rwGroup.rotation.y = rw.yaw;

      // Thick raised concrete apron foundation (top = rw.y + 0.30, bottom = rw.y - 6.0)
      const plinth = new THREE.Mesh(
        track(new THREE.BoxGeometry(rw.halfWidth * 2.5, 6.3, rw.halfLen * 2 + 120)),
        concretePadMat,
      );
      plinth.position.set(0, -2.85, 0);
      plinth.receiveShadow = true;
      rwGroup.add(plinth);

      // Main runway asphalt slab (y = +0.36 above rw.y)
      const rwGeo = track(new THREE.PlaneGeometry(rw.halfWidth * 1.9, rw.halfLen * 2));
      rwGeo.rotateX(-Math.PI / 2);
      const rwMesh = new THREE.Mesh(rwGeo, runwayMat);
      rwMesh.position.set(0, 0.36, 0);
      rwMesh.receiveShadow = true;
      rwGroup.add(rwMesh);

      // Parallel taxiway + hangar apron connection for main airbases
      const side = rw.team === 'BLUE' ? 1 : -1;
      if (rw.isMain) {
        const apron = new THREE.Mesh(
          track(new THREE.BoxGeometry(165, 6.1, rw.halfLen * 1.35)),
          taxiwayMat,
        );
        apron.position.set(side * (rw.halfWidth + 78), -2.82, 0);
        apron.receiveShadow = true;
        rwGroup.add(apron);
      }

      // Runway edge lights + threshold lights + approach rabbit strobes
      const bulbGeo = track(new THREE.SphereGeometry(0.85, 6, 6));
      for (let z = -rw.halfLen + 35; z <= rw.halfLen - 35; z += 72) {
        for (const ex of [-rw.halfWidth * 0.96, rw.halfWidth * 0.96]) {
          const bulb = new THREE.Mesh(bulbGeo, edgeLightMat);
          bulb.position.set(ex, 0.72, z);
          rwGroup.add(bulb);
        }
      }
      for (let x = -rw.halfWidth * 0.85; x <= rw.halfWidth * 0.85; x += 14) {
        const tStart = new THREE.Mesh(bulbGeo, threshLightMat);
        tStart.position.set(x, 0.75, rw.halfLen + 4);
        const tEnd = new THREE.Mesh(bulbGeo, endLightMat);
        tEnd.position.set(x, 0.75, -rw.halfLen - 4);
        rwGroup.add(tStart, tEnd);
      }
      for (let s = 1; s <= 5; s++) {
        const strobe = new THREE.Mesh(bulbGeo, strobeMat);
        strobe.position.set(0, 1.2, rw.halfLen + 32 + s * 36);
        rwGroup.add(strobe);
        approachStrobes.push(strobe);
      }

      group.add(rwGroup);
    }

    const dmgGroup = new THREE.Group();
    dmgGroup.position.set(rw.x, rw.y + 0.52, rw.z);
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

  // 4. Dynamic Facilities Container (Supercarrier, Aegis Fleet, Revetment AA, Hangars, Towers, Radar)
  const facilityMeshes = new Map<string, THREE.Group>();
  const rotatingRadars: THREE.Object3D[] = [];
  const sectorMeshes = new Map<string, { ring: THREE.Mesh; mat: THREE.MeshBasicMaterial }>();

  const steelMat = track(new THREE.MeshStandardMaterial({ color: 0x6b7785, roughness: 0.55, metalness: 0.45 }));
  const hullDarkMat = track(new THREE.MeshStandardMaterial({ color: 0x37414c, roughness: 0.5, metalness: 0.55 }));
  const waterlineRedMat = track(new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.68, metalness: 0.2 }));
  const sandbagMat = track(new THREE.MeshStandardMaterial({ color: 0x9c8969, roughness: 0.92, metalness: 0.02 }));
  const fuelMat = track(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.42, metalness: 0.35 }));
  const glassMat = track(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.14, metalness: 0.85 }));
  const radarDishMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.32, metalness: 0.48 }));
  const craneMat = track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45, metalness: 0.35 }));
  const wakeMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );

  const buildFacilityMesh = (fac: FacilitySnapshot): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(fac.x, fac.y, fac.z);
    g.rotation.y = fac.yaw;
    const teamColor = fac.team === 'BLUE' ? 0x38bdf8 : 0xf43f5e;
    const teamMat = track(
      new THREE.MeshStandardMaterial({
        color: teamColor,
        emissive: teamColor,
        emissiveIntensity: 0.45,
        roughness: 0.38,
      }),
    );

    if (fac.kind === 'CARRIER') {
      // Nimitz / Ford Class Supercarrier (520m x 72m flight deck)
      const hullBase = new THREE.Mesh(track(new THREE.BoxGeometry(52, 16, 440)), hullDarkMat);
      hullBase.position.set(0, 8, 5);
      const waterlineBand = new THREE.Mesh(track(new THREE.BoxGeometry(53, 3.2, 445)), waterlineRedMat);
      waterlineBand.position.set(0, 1.4, 5);
      const flaredBow = new THREE.Mesh(
        track(new THREE.CylinderGeometry(8, 26, 75, 4).rotateY(Math.PI / 4).rotateX(-Math.PI / 2)),
        hullDarkMat,
      );
      flaredBow.scale.set(1.0, 0.34, 1.0);
      flaredBow.position.set(0, 11, -238);

      // Main + Angled Port Flight Deck
      const deck = new THREE.Mesh(track(new THREE.BoxGeometry(68, 2.2, 520)), carrierDeckMat);
      deck.position.set(0, 18.2, 0);
      deck.receiveShadow = true;
      const angledSponsor = new THREE.Mesh(track(new THREE.BoxGeometry(26, 2.0, 290)), hullDarkMat);
      angledSponsor.position.set(-28, 17.8, 30);
      angledSponsor.rotation.y = 0.145;

      // 4 Arresting Wires across Landing Zone
      const wireGeo = track(new THREE.CylinderGeometry(0.18, 0.18, 42, 6).rotateZ(Math.PI / 2));
      for (let w = 0; w < 4; w++) {
        const wire = new THREE.Mesh(wireGeo, radarDishMat);
        wire.position.set(-12, 19.42, 125 + w * 22);
        wire.rotation.y = 0.145;
        g.add(wire);
      }

      // Jet Blast Deflectors (JBDs) & Deck-Edge Elevators
      const jbdGeo = track(new THREE.BoxGeometry(11, 2.4, 1.6));
      for (const jx of [-9, 8]) {
        const jbd = new THREE.Mesh(jbdGeo, craneMat);
        jbd.position.set(jx, 19.8, -58);
        jbd.rotation.x = 0.55;
        g.add(jbd);
      }
      for (const ez of [-125, 115]) {
        const elev = new THREE.Mesh(track(new THREE.BoxGeometry(16, 1.6, 36)), steelMat);
        elev.position.set(36, 17.5, ez);
        g.add(elev);
      }

      // Starboard Tiered Island Superstructure + AN/SPY Phased Arrays + Lattice Mast + Crane
      const island = new THREE.Mesh(track(new THREE.BoxGeometry(12, 23, 56)), steelMat);
      island.position.set(27.5, 29.5, -24);
      island.castShadow = !isSoftwareGl;
      const bridgeGlass = new THREE.Mesh(track(new THREE.BoxGeometry(12.6, 3.6, 18)), glassMat);
      bridgeGlass.position.set(27.5, 37.5, -36);
      const priFly = new THREE.Mesh(track(new THREE.BoxGeometry(13.2, 3.2, 14)), glassMat);
      priFly.position.set(27.5, 39.5, -14);
      const spyPanel = new THREE.Mesh(track(new THREE.CylinderGeometry(3.2, 3.2, 0.8, 8).rotateZ(Math.PI / 2)), radarDishMat);
      spyPanel.position.set(21.4, 33, -24);
      const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(1.1, 2.4, 20, 8)), teamMat);
      mast.position.set(27.5, 49, -26);
      const radarBar = new THREE.Mesh(track(new THREE.BoxGeometry(14, 1.6, 2.4)), radarDishMat);
      radarBar.position.set(27.5, 56, -26);
      rotatingRadars.push(radarBar);

      const craneBoom = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 2.2, 30)), craneMat);
      craneBoom.position.set(25, 27, 26);
      craneBoom.rotation.x = -0.38;

      // IFLOLS Optical Landing "Meatball" Light Box
      const iflols = new THREE.Mesh(track(new THREE.BoxGeometry(3.5, 4.2, 1.8)), craneMat);
      iflols.position.set(-34, 21.5, 85);

      // Parked Carrier Jets on Bow / Starboard Apron
      const jetBodyGeo = track(new THREE.ConeGeometry(2.2, 14, 4).rotateX(-Math.PI / 2));
      for (const [jx, jz, jyRot] of [
        [24, -155, -0.35],
        [24, -125, -0.35],
        [24, -95, -0.35],
        [-22, -165, 0.35],
        [22, 140, -0.5],
        [22, 175, -0.5],
      ]) {
        const parked = new THREE.Mesh(jetBodyGeo, steelMat);
        parked.scale.set(2.2, 0.38, 1.0);
        parked.position.set(jx, 19.9, jz);
        parked.rotation.y = jyRot;
        g.add(parked);
      }

      // Kelvin White Wake V-Plume Astern
      const wakeLeft = new THREE.Mesh(track(new THREE.PlaneGeometry(18, 280).rotateX(-Math.PI / 2)), wakeMat);
      wakeLeft.position.set(-28, 0.25, 340);
      wakeLeft.rotation.y = -0.14;
      const wakeRight = wakeLeft.clone();
      wakeRight.position.x = 28;
      wakeRight.rotation.y = 0.14;
      const sternWash = new THREE.Mesh(track(new THREE.PlaneGeometry(42, 190).rotateX(-Math.PI / 2)), wakeMat);
      sternWash.position.set(0, 0.26, 330);

      g.add(
        hullBase,
        waterlineBand,
        flaredBow,
        deck,
        angledSponsor,
        island,
        bridgeGlass,
        priFly,
        spyPanel,
        mast,
        radarBar,
        craneBoom,
        iflols,
        wakeLeft,
        wakeRight,
        sternWash,
      );
    } else if (fac.kind === 'FLEET') {
      // Aegis Guided-Missile Destroyer (155m hull)
      const hull = new THREE.Mesh(track(new THREE.BoxGeometry(20, 9.5, 145)), hullDarkMat);
      hull.position.set(0, 4.75, 0);
      const redHull = new THREE.Mesh(track(new THREE.BoxGeometry(20.6, 2.2, 146)), waterlineRedMat);
      redHull.position.set(0, 1.1, 0);
      const bow = new THREE.Mesh(
        track(new THREE.ConeGeometry(10, 32, 4).rotateY(Math.PI / 4).rotateX(-Math.PI / 2)),
        hullDarkMat,
      );
      bow.scale.set(1.0, 0.45, 1.0);
      bow.position.set(0, 5.2, -84);
      const bridge = new THREE.Mesh(track(new THREE.BoxGeometry(15, 13, 42)), steelMat);
      bridge.position.set(0, 14.5, -14);
      const bridgeWin = new THREE.Mesh(track(new THREE.BoxGeometry(15.4, 2.6, 12)), glassMat);
      bridgeWin.position.set(0, 18.8, -26);
      const gunTurret = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 3.2, 5.4)), radarDishMat);
      gunTurret.position.set(0, 11.2, -52);
      const barrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.25, 0.3, 8, 8).rotateX(Math.PI / 2)), hullDarkMat);
      barrel.position.set(0, 11.8, -58);
      barrel.rotation.x = 0.25;
      const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(1.4, 3.0, 17, 6)), teamMat);
      mast.position.set(0, 27, -14);
      const dish = new THREE.Mesh(track(new THREE.BoxGeometry(10, 1.4, 1.8)), radarDishMat);
      dish.position.set(0, 34, -14);
      rotatingRadars.push(dish);
      const wake = new THREE.Mesh(track(new THREE.PlaneGeometry(16, 110).rotateX(-Math.PI / 2)), wakeMat);
      wake.position.set(0, 0.25, 125);
      g.add(hull, redHull, bow, bridge, bridgeWin, gunTurret, barrel, mast, dish, wake);
    } else if (fac.kind === 'HANGAR') {
      for (let i = -1; i <= 1; i++) {
        const body = new THREE.Mesh(track(new THREE.BoxGeometry(32, 12, 34)), steelMat);
        body.position.set(0, 6, i * 44);
        body.castShadow = !isSoftwareGl;
        const arch = new THREE.Mesh(
          track(new THREE.CylinderGeometry(16, 16, 34, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2)),
          hullDarkMat,
        );
        arch.scale.set(1, 0.42, 1);
        arch.position.set(0, 12, i * 44);
        const door = new THREE.Mesh(track(new THREE.BoxGeometry(22, 9.5, 34.6)), glassMat);
        door.position.set(0, 4.8, i * 44);
        g.add(body, arch, door);
      }
      const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(33, 1.6, 122)), teamMat);
      stripe.position.set(0, 14.5, 0);
      g.add(stripe);
    } else if (fac.kind === 'TOWER') {
      const base = new THREE.Mesh(track(new THREE.BoxGeometry(14, 12, 14)), steelMat);
      base.position.y = 6;
      const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(3.8, 5.2, 32, 8)), steelMat);
      stem.position.y = 26;
      const cab = new THREE.Mesh(track(new THREE.CylinderGeometry(9.2, 6.4, 7.5, 8)), glassMat);
      cab.position.y = 44;
      const roof = new THREE.Mesh(track(new THREE.CylinderGeometry(9.8, 9.8, 1.8, 8)), hullDarkMat);
      roof.position.y = 48.5;
      const beacon = new THREE.Mesh(track(new THREE.SphereGeometry(2.4, 8, 8)), teamMat);
      beacon.position.y = 52;
      g.add(base, stem, cab, roof, beacon);
    } else if (fac.kind === 'RADAR') {
      const base = new THREE.Mesh(track(new THREE.CylinderGeometry(11, 14, 12, 8)), steelMat);
      base.position.y = 6;
      const dish = new THREE.Mesh(track(new THREE.BoxGeometry(20, 9.5, 2.6)), radarDishMat);
      dish.position.y = 20;
      rotatingRadars.push(dish);
      const ring = new THREE.Mesh(track(new THREE.TorusGeometry(11.5, 1.0, 6, 18)), teamMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 12.2;
      g.add(base, dish, ring);
    } else if (fac.kind === 'FUEL_DEPOT') {
      const berm = new THREE.Mesh(track(new THREE.BoxGeometry(52, 2.4, 52)), sandbagMat);
      berm.position.y = 1.2;
      g.add(berm);
      for (let x = -1; x <= 1; x += 2) {
        for (let z = -1; z <= 1; z += 2) {
          const tank = new THREE.Mesh(track(new THREE.CylinderGeometry(9.8, 9.8, 16, 16)), fuelMat);
          tank.position.set(x * 15, 8, z * 15);
          const cap = new THREE.Mesh(track(new THREE.CylinderGeometry(10.2, 10.2, 1.2, 16)), radarDishMat);
          cap.position.set(x * 15, 16.2, z * 15);
          g.add(tank, cap);
        }
      }
      const trim = new THREE.Mesh(track(new THREE.BoxGeometry(53, 1.4, 53)), teamMat);
      trim.position.y = 2.6;
      g.add(trim);
    } else if (fac.kind === 'AA_SITE') {
      // Fortified Octagonal Sandbag Revetment + Quad SAM TELAR + Spinning Radar + Twin AAA Turret
      const revetment = new THREE.Mesh(
        track(new THREE.CylinderGeometry(20, 23, 4.5, 8, 1, true)),
        sandbagMat,
      );
      revetment.position.y = 2.25;
      const pad = new THREE.Mesh(track(new THREE.CylinderGeometry(19, 20, 1.2, 8)), hullDarkMat);
      pad.position.y = 0.6;
      const chassis = new THREE.Mesh(track(new THREE.BoxGeometry(8, 3.2, 14)), steelMat);
      chassis.position.set(0, 2.8, 0);

      // Quad SAM Canisters angled skyward
      const tubeGeo = track(new THREE.CylinderGeometry(0.95, 0.95, 11, 8).rotateX(Math.PI / 2));
      for (const tx of [-2.4, -0.8, 0.8, 2.4]) {
        const tube = new THREE.Mesh(tubeGeo, teamMat);
        tube.position.set(tx, 7.2, 0.5);
        tube.rotation.x = 0.52;
        g.add(tube);
      }

      // Flanking Search Radar Dish + Twin AAA Gun Bunker
      const rStem = new THREE.Mesh(track(new THREE.CylinderGeometry(1.1, 1.6, 8, 8)), steelMat);
      rStem.position.set(-9, 5, -6);
      const rDish = new THREE.Mesh(track(new THREE.BoxGeometry(8.5, 4.2, 1.2)), radarDishMat);
      rDish.position.set(-9, 10.5, -6);
      rotatingRadars.push(rDish);

      const aaaBase = new THREE.Mesh(track(new THREE.CylinderGeometry(3.2, 4.0, 4, 8)), hullDarkMat);
      aaaBase.position.set(9, 3, 6);
      const b1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.34, 7.5, 6).rotateX(Math.PI / 2)), steelMat);
      b1.position.set(8.2, 5.5, 4);
      b1.rotation.x = 0.45;
      const b2 = b1.clone();
      b2.position.x = 9.8;

      g.add(revetment, pad, chassis, rStem, rDish, aaaBase, b1, b2);
    } else if (fac.kind === 'COMMAND' || fac.kind === 'AIRBASE' || fac.kind === 'GROUND_BASE') {
      const bunker = new THREE.Mesh(track(new THREE.CylinderGeometry(20, 26, 15, 8)), steelMat);
      bunker.position.y = 7.5;
      const commsMast = new THREE.Mesh(track(new THREE.CylinderGeometry(1.2, 2.2, 16, 6)), hullDarkMat);
      commsMast.position.y = 22;
      const ring = new THREE.Mesh(track(new THREE.TorusGeometry(16, 1.6, 8, 24)), teamMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 15.5;
      g.add(bunker, commsMast, ring);
    }

    return g;
  };

  // 5. Biome Landmarks (Urban Skyscrapers, Trees, Desert Rocks, Tactical Machinery & Infantry)
  const dummy = new THREE.Object3D();
  if (mapId === 'URBAN') {
    const bldgCount = 460;
    const bldgGeo = track(new THREE.BoxGeometry(1, 1, 1));
    bldgGeo.translate(0, 0.5, 0);
    const bldgMat = track(
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.42, metalness: 0.44 }),
    );
    const bldgs = new THREE.InstancedMesh(bldgGeo, bldgMat, bldgCount);
    const bColor = new THREE.Color();
    let placed = 0;
    let attempts = 0;
    while (placed < bldgCount && attempts < 4800) {
      attempts++;
      const bx = (Math.random() - 0.5) * 24000;
      const bz = (Math.random() - 0.5) * 20000;
      const nearRw = runways.some((rw) => Math.abs(bx - rw.x) < 480 && Math.abs(bz - rw.z) < rw.halfLen + 320);
      if (nearRw) continue;
      const by = terrainHeightAt(bx, bz, mapId);
      if (by < 6) continue;
      dummy.position.set(bx, by - 1, bz);
      const w = 36 + Math.random() * 62;
      const h = 48 + Math.random() * 230;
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
    const treeCount = mapId === 'DESERT' ? 240 : 620;
    const treeGeo =
      mapId === 'DESERT'
        ? track(new THREE.DodecahedronGeometry(14, 0))
        : track(new THREE.ConeGeometry(9.5, 34, 7).translate(0, 17, 0));
    const treeMat = track(
      new THREE.MeshStandardMaterial({
        color: mapId === 'DESERT' ? 0x8f6b47 : 0x2d4c33,
        roughness: 0.9,
        metalness: 0.02,
      }),
    );
    const trees = new THREE.InstancedMesh(treeGeo, treeMat, treeCount);
    const treeColor = new THREE.Color();
    let placed = 0;
    let attempts = 0;
    while (placed < treeCount && attempts < 6200) {
      attempts++;
      const tx = (Math.random() - 0.5) * (ARENA_RADIUS * 1.35);
      const tz = (Math.random() - 0.5) * (ARENA_RADIUS * 1.35);
      const nearRw = runways.some((rw) => Math.abs(tx - rw.x) < 380 && Math.abs(tz - rw.z) < rw.halfLen + 280);
      if (nearRw) continue;
      const ty = terrainHeightAt(tx, tz, mapId);
      if (ty > 10 && ty < 220) {
        dummy.position.set(tx, ty - 0.5, tz);
        const s = 0.8 + Math.random() * 0.95;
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

  // Instanced Support Machinery (Fuel Trucks / Munitions Trailers) & Ground Crew / Infantry around Land Bases
  const landRunways = runways.filter((r) => !r.isCarrier);
  if (landRunways.length > 0) {
    const truckMesh = new THREE.InstancedMesh(
      track(new THREE.BoxGeometry(3.2, 2.8, 7.2)),
      track(new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.65, metalness: 0.4 })),
      90,
    );
    const infMesh = new THREE.InstancedMesh(
      track(new THREE.CapsuleGeometry(0.45, 1.3, 4, 6)),
      track(new THREE.MeshStandardMaterial({ color: 0x3f4e3c, roughness: 0.85 })),
      140,
    );
    let tPlaced = 0;
    let iPlaced = 0;
    for (const rw of landRunways) {
      const side = rw.team === 'BLUE' ? 1 : -1;
      for (let i = 0; i < 20 && tPlaced < 90; i++) {
        const ox = rw.x + side * (82 + Math.random() * 85);
        const oz = rw.z + (Math.random() - 0.5) * (rw.halfLen * 1.1);
        dummy.position.set(ox, rw.y + 1.5, oz);
        dummy.rotation.y = Math.random() * Math.PI;
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        truckMesh.setMatrixAt(tPlaced++, dummy.matrix);
      }
      for (let i = 0; i < 32 && iPlaced < 140; i++) {
        const ix = rw.x + side * (72 + Math.random() * 115);
        const iz = rw.z + (Math.random() - 0.5) * (rw.halfLen * 1.1);
        dummy.position.set(ix, rw.y + 1.1, iz);
        dummy.rotation.y = Math.random() * Math.PI * 2;
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        infMesh.setMatrixAt(iPlaced++, dummy.matrix);
      }
    }
    truckMesh.count = tPlaced;
    truckMesh.instanceMatrix.needsUpdate = true;
    infMesh.count = iPlaced;
    infMesh.instanceMatrix.needsUpdate = true;
    group.add(truckMesh, infMesh);
  }

  // 5b. War Thunder-style Hardened Aircraft Shelters (HAS), Frontline Bunkers, Wrecked Armor, Crossing Bridges & Smoke Columns
  if (landRunways.length > 0) {
    const shelterGeo = track(new THREE.CylinderGeometry(13, 15, 32, 10, 1, false, 0, Math.PI));
    shelterGeo.rotateZ(Math.PI / 2);
    shelterGeo.rotateY(Math.PI / 2);
    const shelterMat = track(new THREE.MeshStandardMaterial({ color: 0x565e68, roughness: 0.88, metalness: 0.14 }));
    const shelters = new THREE.InstancedMesh(shelterGeo, shelterMat, 36);
    let sIdx = 0;
    for (const rw of landRunways) {
      const side = rw.team === 'BLUE' ? -1 : 1;
      for (let i = 0; i < 6 && sIdx < 36; i++) {
        const sx = rw.x + side * 125;
        const sz = rw.z - rw.halfLen * 0.65 + i * (rw.halfLen * 0.26);
        dummy.position.set(sx, rw.y - 0.2, sz);
        dummy.rotation.set(0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        shelters.setMatrixAt(sIdx++, dummy.matrix);
      }
    }
    shelters.count = sIdx;
    shelters.instanceMatrix.needsUpdate = true;
    group.add(shelters);
  }

  // Frontline Battlefield Props (bunkers, dragon's teeth tank traps, artillery craters/wrecks)
  const frontSmokePuffs: Array<{ x: number; baseY: number; z: number; phase: number; scale: number }> = [];
  if (mapId !== 'NAVAL') {
    const bunkerGeo = track(new THREE.BoxGeometry(18, 7.5, 14));
    const bunkerMat = track(new THREE.MeshStandardMaterial({ color: 0x4b5158, roughness: 0.92, metalness: 0.08 }));
    const bunkerInst = new THREE.InstancedMesh(bunkerGeo, bunkerMat, 48);

    const trapGeo = track(new THREE.ConeGeometry(2.6, 5.2, 4));
    const trapMat = track(new THREE.MeshStandardMaterial({ color: 0x626970, roughness: 0.95 }));
    const trapInst = new THREE.InstancedMesh(trapGeo, trapMat, 160);

    const wreckGeo = track(new THREE.BoxGeometry(4.5, 2.8, 8.2));
    const wreckMat = track(new THREE.MeshStandardMaterial({ color: 0x262423, roughness: 0.96, metalness: 0.35 }));
    const wreckInst = new THREE.InstancedMesh(wreckGeo, wreckMat, 52);

    let bPlaced = 0;
    let trPlaced = 0;
    let wPlaced = 0;
    for (let i = 0; i < 48; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const fx = -7200 + (i / 47) * 14400 + (Math.random() - 0.5) * 420;
      const fz = side * (420 + Math.random() * 1150);
      const fy = terrainHeightAt(fx, fz, mapId);
      if (fy < 3) continue;
      dummy.position.set(fx, fy + 2.8, fz);
      dummy.rotation.set(0, Math.random() * Math.PI, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bunkerInst.setMatrixAt(bPlaced++, dummy.matrix);

      // Dragon's teeth line flanking bunkers
      for (let t = 0; t < 3 && trPlaced < 160; t++) {
        const tx = fx + (t - 1) * 18;
        const tz = fz - side * 26;
        const ty = terrainHeightAt(tx, tz, mapId);
        if (ty < 2) continue;
        dummy.position.set(tx, ty + 2.2, tz);
        dummy.rotation.set(0, Math.PI / 4, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        trapInst.setMatrixAt(trPlaced++, dummy.matrix);
      }

      if (wPlaced < 52 && Math.random() < 0.8) {
        const wx = fx + (Math.random() - 0.5) * 280;
        const wz = fz - side * (160 + Math.random() * 340);
        const wy = terrainHeightAt(wx, wz, mapId);
        if (wy >= 2) {
          dummy.position.set(wx, wy + 1.1, wz);
          dummy.rotation.set(0, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.2);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          wreckInst.setMatrixAt(wPlaced++, dummy.matrix);
          if (frontSmokePuffs.length < 18 && wPlaced % 2 === 0) {
            frontSmokePuffs.push({ x: wx, baseY: wy + 8, z: wz, phase: Math.random() * 10, scale: 14 + Math.random() * 14 });
          }
        }
      }
    }
    bunkerInst.count = bPlaced;
    bunkerInst.instanceMatrix.needsUpdate = true;
    trapInst.count = trPlaced;
    trapInst.instanceMatrix.needsUpdate = true;
    wreckInst.count = wPlaced;
    wreckInst.instanceMatrix.needsUpdate = true;
    group.add(bunkerInst, trapInst, wreckInst);
  }

  // Channel Crossing Bridges (COASTAL fjord & URBAN river)
  if (mapId === 'URBAN' || mapId === 'COASTAL') {
    const bridgeDeckMat = track(new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.78, metalness: 0.35 }));
    const bridgeArchMat = track(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5, metalness: 0.6 }));
    const bridgeZs = mapId === 'URBAN' ? [-2600, 0, 2600] : [-3800, 3800];
    for (const bz of bridgeZs) {
      const centerShift = mapId === 'URBAN' ? Math.sin(bz * 0.00035) * 900 : -Math.sin(bz * 0.00055) * 1150;
      const spanLen = mapId === 'URBAN' ? 1150 : 2100;
      const bGroup = new THREE.Group();
      bGroup.position.set(centerShift, mapSpec.waterLevel + 24, bz);
      const deck = new THREE.Mesh(track(new THREE.BoxGeometry(spanLen, 4.5, 38)), bridgeDeckMat);
      bGroup.add(deck);
      for (let p = -2; p <= 2; p++) {
        const px = p * (spanLen * 0.2);
        const pier = new THREE.Mesh(track(new THREE.BoxGeometry(16, 48, 34)), bridgeDeckMat);
        pier.position.set(px, -24, 0);
        const pylon = new THREE.Mesh(track(new THREE.BoxGeometry(10, 68, 42)), bridgeArchMat);
        if (Math.abs(p) === 1) {
          pylon.position.set(px, 34, 0);
          bGroup.add(pylon);
        }
        bGroup.add(pier);
      }
      group.add(bGroup);
    }
  }

  // Animated Distant Frontline Smoke Plumes (InstancedMesh, zero per-frame allocations)
  const smokePlumeCount = frontSmokePuffs.length * 4;
  const smokePlumeGeo = track(new THREE.IcosahedronGeometry(1, 0));
  const smokePlumeMat = track(
    new THREE.MeshBasicMaterial({ color: 0x1f2429, transparent: true, opacity: 0.42, depthWrite: false }),
  );
  const frontSmokeMesh = smokePlumeCount > 0 ? new THREE.InstancedMesh(smokePlumeGeo, smokePlumeMat, smokePlumeCount) : null;
  if (frontSmokeMesh) {
    frontSmokeMesh.frustumCulled = false;
    group.add(frontSmokeMesh);
  }

  // 6. Volumetric Cloud Deck (expanded to cover 72km x 72km theater)
  const cloudCount = 460;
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
    dummy.position.set(
      (Math.random() - 0.5) * (ARENA_RADIUS * 1.75),
      920 + Math.random() * 1950,
      (Math.random() - 0.5) * (ARENA_RADIUS * 1.75),
    );
    dummy.rotation.set(0, Math.random() * Math.PI, 0);
    dummy.scale.set(190 + Math.random() * 280, 42 + Math.random() * 58, 150 + Math.random() * 220);
    dummy.updateMatrix();
    clouds.setMatrixAt(i, dummy.matrix);
  }
  clouds.instanceMatrix.needsUpdate = true;
  clouds.computeBoundingSphere();
  group.add(clouds);

  // 7. Pooled Storm Rain Streaks (zero per-frame allocations)
  const rainCount = 260;
  const rainOffsets = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainOffsets[i * 3] = (Math.random() - 0.5) * 140;
    rainOffsets[i * 3 + 1] = (Math.random() - 0.5) * 90;
    rainOffsets[i * 3 + 2] = (Math.random() - 0.5) * 140;
  }
  const rainPositions = new Float32Array(rainCount * 6);
  const rainGeo = track(new THREE.BufferGeometry());
  const rainPosAttr = new THREE.BufferAttribute(rainPositions, 3);
  rainPosAttr.setUsage(THREE.DynamicDrawUsage);
  rainGeo.setAttribute('position', rainPosAttr);
  const rainMat = track(
    new THREE.LineBasicMaterial({
      color: 0xbfe0ff,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    }),
  );
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  rainLines.visible = false;
  group.add(rainLines);

  let activeWeather: WeatherMode = 'CLEAR';
  let activeTimeOfDay: TimeOfDay = 'DAY';

  const applyEnvironment = (weather: WeatherMode, timeOfDay: TimeOfDay) => {
    activeWeather = weather;
    activeTimeOfDay = timeOfDay;

    let topHex = mapId === 'DESERT' ? 0x3b5978 : 0x143662;
    let midHex = mapSpec.skyColor;
    let botHex = mapSpec.fogColor;
    let fogDensity = mapId === 'DESERT' ? 0.000032 : 0.000024;
    let cloudHex = 0xf4f8fc;
    let cloudOpacity = 0.74;
    let waterHex = mapId === 'ISLAND' ? 0x166985 : 0x154b70;

    if (timeOfDay === 'DAWN') {
      topHex = 0x1e293b;
      midHex = 0x9a5b4a;
      botHex = 0xc97b58;
      cloudHex = 0xf0c2a8;
      waterHex = 0x1e3f58;
    } else if (timeOfDay === 'NIGHT') {
      topHex = 0x040710;
      midHex = 0x0b1526;
      botHex = 0x132036;
      cloudHex = 0x334155;
      cloudOpacity = 0.56;
      waterHex = 0x091a2e;
      fogDensity *= 1.15;
    }

    if (weather === 'OVERCAST') {
      midHex = timeOfDay === 'NIGHT' ? 0x101827 : timeOfDay === 'DAWN' ? 0x6b5658 : 0x748596;
      botHex = timeOfDay === 'NIGHT' ? 0x172133 : timeOfDay === 'DAWN' ? 0x826c6b : 0x8fa0b2;
      cloudHex = timeOfDay === 'NIGHT' ? 0x2a3547 : 0xb8c4d1;
      cloudOpacity = 0.88;
      fogDensity = 0.000085;
    } else if (weather === 'STORM') {
      topHex = timeOfDay === 'NIGHT' ? 0x03050a : 0x1b2636;
      midHex = timeOfDay === 'NIGHT' ? 0x0a111c : 0x3a4859;
      botHex = timeOfDay === 'NIGHT' ? 0x111a28 : 0x4b5a6b;
      cloudHex = timeOfDay === 'NIGHT' ? 0x1e293b : 0x566475;
      cloudOpacity = 0.94;
      fogDensity = 0.000135;
      waterHex = timeOfDay === 'NIGHT' ? 0x071321 : 0x10334a;
    }

    (skyMat.uniforms.topColor.value as THREE.Color).setHex(topHex);
    (skyMat.uniforms.midColor.value as THREE.Color).setHex(midHex);
    (skyMat.uniforms.bottomColor.value as THREE.Color).setHex(botHex);
    (scene.background as THREE.Color).setHex(midHex);
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.setHex(botHex);
      scene.fog.density = fogDensity;
    }
    cloudMat.color.setHex(cloudHex);
    cloudMat.opacity = cloudOpacity;
    waterMat.color.setHex(waterHex);
    rainLines.visible = weather === 'STORM';
  };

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
    setEnvironment: (weather: WeatherMode, timeOfDay: TimeOfDay) => {
      if (weather === activeWeather && timeOfDay === activeTimeOfDay) return;
      applyEnvironment(weather, timeOfDay);
    },
    update: (elapsed: number, playerPos: THREE.Vector3) => {
      waterNorm.offset.set(elapsed * 0.015, elapsed * 0.01);
      skyDome.position.set(playerPos.x, 0, playerPos.z);
      if (rainLines.visible) {
        const fallOffset = (elapsed * 68) % 90;
        for (let i = 0; i < rainCount; i++) {
          const rx = playerPos.x + rainOffsets[i * 3];
          let ry = rainOffsets[i * 3 + 1] - fallOffset;
          if (ry < -45) ry += 90;
          const wy = playerPos.y + ry;
          const rz = playerPos.z + rainOffsets[i * 3 + 2];
          const base = i * 6;
          rainPositions[base] = rx;
          rainPositions[base + 1] = wy;
          rainPositions[base + 2] = rz;
          rainPositions[base + 3] = rx - 0.7;
          rainPositions[base + 4] = wy - 4.5;
          rainPositions[base + 5] = rz - 0.4;
        }
        rainPosAttr.needsUpdate = true;
      }
      if (frontSmokeMesh) {
        let sIdx = 0;
        for (let i = 0; i < frontSmokePuffs.length; i++) {
          const sp = frontSmokePuffs[i];
          for (let j = 0; j < 4; j++) {
            const life = ((elapsed * 0.14 + sp.phase + j * 0.25) % 1);
            dummy.position.set(sp.x + life * 48, sp.baseY + life * 240, sp.z + life * 16);
            dummy.rotation.set(0, elapsed * 0.2 + j, 0);
            const r = sp.scale * (0.65 + life * 2.2);
            dummy.scale.set(r, r * 0.9, r);
            dummy.updateMatrix();
            frontSmokeMesh.setMatrixAt(sIdx++, dummy.matrix);
          }
        }
        frontSmokeMesh.instanceMatrix.needsUpdate = true;
      }
      for (const r of rotatingRadars) {
        r.rotation.y = elapsed * 1.4;
      }
      if (approachStrobes.length > 0) {
        const activeStep = Math.floor(elapsed * 8) % 5;
        for (let i = 0; i < approachStrobes.length; i++) {
          approachStrobes[i].visible = (i % 5) === activeStep;
        }
      }
    },
    dispose: () => {
      scene.remove(group);
      for (const d of disposables) d.dispose();
    },
  };
}
